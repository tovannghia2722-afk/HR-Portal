begin;
-- 09_approval_hardening.sql
-- SAFETY-STATUS: BLOCKED — DO NOT APPLY.
-- This draft replaces existing policies/triggers and overwrites function definitions.
-- It is retained for review only; it violates the strict additive-only requirement.
-- Do not apply in production or test environments until redesigned or explicitly approved.

-- Replace approval policies with safe JSON handling and HR-only direct UPDATE.
drop policy if exists appr_flows_read on public.appr_flows;
drop policy if exists appr_flows_insert on public.appr_flows;
drop policy if exists appr_flows_update on public.appr_flows;
drop policy if exists appr_flows_update_guard on public.appr_flows;

create policy appr_flows_read on public.appr_flows for select to authenticated using (
  public.hx_is_hr() or requester = auth.uid()
  or case
       when jsonb_typeof(steps) = 'array'
       then exists (
         select 1
         from pg_catalog.jsonb_array_elements(steps) as s(value)
         where s.value->>'user' = auth.uid()::text
       )
       else false
     end
);
create policy appr_flows_insert on public.appr_flows for insert to authenticated
  with check (requester = auth.uid() or public.hx_is_hr());
create policy appr_flows_update on public.appr_flows
  for update to authenticated
  using (public.hx_is_hr())
  with check (public.hx_is_hr());
create policy appr_flows_update_guard on public.appr_flows
  as restrictive
  for update to authenticated
  using (public.hx_is_hr())
  with check (public.hx_is_hr());

create or replace function public.hx_guard_appr_flow_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_step jsonb;
  v_user uuid;
  v_seen uuid[] := array[]::uuid[];
  v_expected_managers uuid[] := array[]::uuid[];
  v_current uuid;
  v_next uuid;
  v_depth integer;
  v_step_index integer := 0;
  v_hr_needed boolean := false;
  v_is_hr boolean := false;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select exists (
    select 1 from public.profiles as p
     where p.id = v_uid and p.role = 'hr'
  ) into v_is_hr;
  if v_is_hr then
    return new;
  end if;

  if v_uid is null or new.requester is distinct from v_uid then
    raise exception 'Invalid approval requester' using errcode = '42501';
  end if;
  if new.status is distinct from 'pending'
     or new.step_idx is distinct from 0
     or new.closed_at is not null then
    raise exception 'A new approval must start as pending at step zero' using errcode = '22023';
  end if;
  if jsonb_typeof(new.steps) is distinct from 'array' then
    raise exception 'Approval steps must be a JSON array' using errcode = '22023';
  end if;
  if pg_catalog.jsonb_array_length(new.steps) = 0 then
    raise exception 'Approval steps must not be empty' using errcode = '22023';
  end if;

  -- Rebuild the expected manager chain from profiles instead of trusting
  -- approver UUIDs supplied by the browser. SECURITY DEFINER is needed here
  -- so profile RLS cannot hide a manager from this validation.
  v_current := v_uid;
  for v_depth in 1..2 loop
    select p.manager_id
      into v_next
      from public.profiles as p
     where p.id = v_current;

    if v_next is null
       or v_next = v_uid
       or v_next = any(v_expected_managers)
       or not exists (select 1 from public.profiles as p where p.id = v_next) then
      exit;
    end if;

    v_expected_managers := pg_catalog.array_append(v_expected_managers, v_next);
    v_current := v_next;
  end loop;

  select exists (
    select 1
      from public.profiles as p
     where p.role = 'hr'
       and p.id <> v_uid
       and not (p.id = any(v_expected_managers))
  ) into v_hr_needed;

  if pg_catalog.jsonb_array_length(new.steps)
       <> pg_catalog.cardinality(v_expected_managers) + case when v_hr_needed then 1 else 0 end then
    raise exception 'Approval chain does not match the configured manager hierarchy' using errcode = '42501';
  end if;

  for v_step in
    select e.value from pg_catalog.jsonb_array_elements(new.steps) as e(value)
  loop
    if jsonb_typeof(v_step) is distinct from 'object' then
      raise exception 'Each approval step must be an object' using errcode = '22023';
    end if;

    begin
      v_user := (v_step->>'user')::uuid;
    exception when invalid_text_representation then
      raise exception 'Each approval step must contain a valid user UUID' using errcode = '22023';
    end;

    if v_user is null then
      raise exception 'Each approval step must contain a valid user UUID' using errcode = '22023';
    end if;
    if v_user = v_uid then
      raise exception 'A requester cannot approve their own request' using errcode = '42501';
    end if;
    if v_user = any(v_seen) then
      raise exception 'An approver may only appear once in the approval chain' using errcode = '22023';
    end if;
    v_seen := pg_catalog.array_append(v_seen, v_user);

    if v_step_index < pg_catalog.cardinality(v_expected_managers) then
      if v_user is distinct from v_expected_managers[v_step_index + 1] then
        raise exception 'Approval steps must follow the configured manager hierarchy' using errcode = '42501';
      end if;
    else
      if not exists (
        select 1 from public.profiles as p
         where p.id = v_user and p.role = 'hr'
      ) then
        raise exception 'The final approval step must be an HR profile' using errcode = '42501';
      end if;
    end if;
    v_step_index := v_step_index + 1;

    if coalesce(v_step->>'st', 'pending') <> 'pending'
       or v_step ? 'note'
       or v_step ? 'at'
       or v_step ? 'actor' then
      raise exception 'New approval steps must be pending and have no decision metadata' using errcode = '22023';
    end if;
  end loop;

  return new;
end;
$$;

revoke all on function public.hx_guard_appr_flow_insert() from public;
revoke all on function public.hx_guard_appr_flow_insert() from anon;
revoke all on function public.hx_guard_appr_flow_insert() from authenticated;

drop trigger if exists hx_guard_appr_flow_insert on public.appr_flows;
create trigger hx_guard_appr_flow_insert
  before insert on public.appr_flows
  for each row execute function public.hx_guard_appr_flow_insert();


-- Build approval steps on the server. This avoids relying on the caller's
-- profile SELECT scope to discover managers or HR approvers.
create or replace function public.hx_approval_submit(
  p_kind text,
  p_title text,
  p_amount numeric default null,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_current uuid;
  v_next uuid;
  v_manager_name text;
  v_hr_id uuid;
  v_hr_name text;
  v_depth integer;
  v_seen uuid[] := array[]::uuid[];
  v_steps jsonb := '[]'::jsonb;
  v_row public.appr_flows%rowtype;
  v_kind text := coalesce(nullif(pg_catalog.btrim(coalesce(p_kind, '')), ''), 'other');
  v_title text := nullif(pg_catalog.btrim(coalesce(p_title, '')), '');
  v_note text := nullif(pg_catalog.btrim(coalesce(p_note, '')), '');
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles as p where p.id = v_uid) then
    raise exception 'Employee profile is missing' using errcode = '42501';
  end if;
  if v_title is null then
    raise exception 'Approval title is required' using errcode = '22023';
  end if;
  if pg_catalog.length(v_title) > 300 then
    raise exception 'Approval title is too long' using errcode = '22023';
  end if;
  if v_note is not null and pg_catalog.length(v_note) > 4000 then
    raise exception 'Approval note is too long' using errcode = '22023';
  end if;
  if p_amount is not null and (p_amount::text in ('NaN', 'Infinity', '-Infinity') or p_amount < 0) then
    raise exception 'Approval amount must be a non-negative finite number' using errcode = '22023';
  end if;

  -- Match the portal's existing two-level manager chain.
  v_current := v_uid;
  v_seen := pg_catalog.array_append(v_seen, v_uid);
  for v_depth in 1..2 loop
    select p.manager_id
      into v_next
      from public.profiles as p
     where p.id = v_current;

    if not found or v_next is null or v_next = any(v_seen) then
      exit;
    end if;

    select p.name
      into v_manager_name
      from public.profiles as p
     where p.id = v_next;

    if not found then
      exit;
    end if;

    v_steps := v_steps || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'user', v_next,
        'name', coalesce(v_manager_name, ''),
        'role', case when v_depth = 1 then 'Quản lý trực tiếp' else 'Quản lý cấp trên' end,
        'st', 'pending'
      )
    );
    v_seen := pg_catalog.array_append(v_seen, v_next);
    v_current := v_next;
  end loop;

  -- Add one HR approver when an HR profile is not already in the manager chain.
  select p.id, p.name
    into v_hr_id, v_hr_name
    from public.profiles as p
   where p.role = 'hr'
     and p.id <> v_uid
     and not (p.id = any(v_seen))
   order by p.name nulls last, p.id
   limit 1;

  if found then
    v_steps := v_steps || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'user', v_hr_id,
        'name', coalesce(v_hr_name, ''),
        'role', 'Nhân sự',
        'st', 'pending'
      )
    );
  end if;

  if pg_catalog.jsonb_array_length(v_steps) = 0 then
    raise exception 'No approver is configured for this employee' using errcode = '22023';
  end if;

  insert into public.appr_flows
    (kind, title, amount, requester, steps, step_idx, status, data)
  values
    (v_kind, v_title, p_amount, v_uid, v_steps, 0, 'pending',
     pg_catalog.jsonb_build_object('note', coalesce(v_note, '')))
  returning * into v_row;

  return pg_catalog.to_jsonb(v_row);
end;
$$;

revoke all on function public.hx_approval_submit(text, text, numeric, text) from public;
revoke all on function public.hx_approval_submit(text, text, numeric, text) from anon;
grant execute on function public.hx_approval_submit(text, text, numeric, text) to authenticated;

create or replace function public.hx_approval_decide(
  p_id bigint,
  p_approve boolean,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_is_hr boolean := false;
  v_row public.appr_flows%rowtype;
  v_step jsonb;
  v_steps jsonb;
  v_idx integer;
  v_next_idx integer;
  v_status text;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_note text := nullif(pg_catalog.btrim(coalesce(p_note, '')), '');
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_id is null or p_approve is null then
    raise exception 'Approval id and decision are required' using errcode = '22023';
  end if;
  if p_approve = false and v_note is null then
    raise exception 'A rejection reason is required' using errcode = '22023';
  end if;

  select exists (
    select 1 from public.profiles as p
     where p.id = v_uid and p.role = 'hr'
  ) into v_is_hr;

  select *
    into v_row
    from public.appr_flows
   where id = p_id
   for update;

  if not found then
    raise exception 'Approval request not found or unavailable' using errcode = 'P0002';
  end if;
  if v_row.status is distinct from 'pending' then
    raise exception 'This approval request is no longer pending' using errcode = '22023';
  end if;
  if v_row.requester = v_uid then
    raise exception 'A requester cannot approve their own request' using errcode = '42501';
  end if;
  if jsonb_typeof(v_row.steps) is distinct from 'array' then
    raise exception 'Approval chain is invalid; ask HR to review it' using errcode = '22023';
  end if;

  v_idx := coalesce(v_row.step_idx, 0);
  if v_idx < 0 or v_idx >= pg_catalog.jsonb_array_length(v_row.steps) then
    raise exception 'Current approval step is invalid; ask HR to review it' using errcode = '22023';
  end if;

  v_step := v_row.steps -> v_idx;
  if jsonb_typeof(v_step) is distinct from 'object'
     or coalesce(v_step->>'st', 'pending') <> 'pending' then
    raise exception 'The current approval step has already been processed' using errcode = '22023';
  end if;
  if not v_is_hr and v_step->>'user' is distinct from v_uid::text then
    raise exception 'You are not the approver for the current step' using errcode = '42501';
  end if;

  v_steps := pg_catalog.jsonb_set(
    v_row.steps,
    array[v_idx::text],
    v_step || pg_catalog.jsonb_build_object(
      'st', case when p_approve then 'approved' else 'rejected' end,
      'note', v_note,
      'at', v_now,
      'actor', v_uid::text
    ),
    false
  );

  v_next_idx := v_idx;
  if not p_approve then
    v_status := 'rejected';
  elsif v_idx + 1 < pg_catalog.jsonb_array_length(v_steps) then
    v_next_idx := v_idx + 1;
    v_status := 'pending';
  else
    v_status := 'approved';
  end if;

  update public.appr_flows
     set steps = v_steps,
         step_idx = v_next_idx,
         status = v_status,
         closed_at = case when v_status = 'pending' then null else v_now end
   where id = p_id
   returning * into v_row;

  return pg_catalog.to_jsonb(v_row);
end;
$$;

revoke all on function public.hx_approval_decide(bigint, boolean, text) from public;
revoke all on function public.hx_approval_decide(bigint, boolean, text) from anon;
grant execute on function public.hx_approval_decide(bigint, boolean, text) to authenticated;

commit;
