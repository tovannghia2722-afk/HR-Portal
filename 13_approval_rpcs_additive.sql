-- Additive approval RPC and direct-table write guard.
-- Live catalog audit (2026-12-22) confirmed the frontend RPC signatures are absent.
-- This migration is a draft and has NOT been applied to Supabase.
--
-- RPCs are SECURITY DEFINER because the table owner is postgres and bypasses RLS.
-- Each RPC still validates auth.uid() and the current user's authorization.
-- Direct INSERT/UPDATE remains HR-only; ordinary approvers must use the RPCs.
begin;

create function public.hx_approval_submit(
  p_kind text,
  p_title text,
  p_amount numeric default null,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $fn$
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
  if pg_catalog.length(v_kind) > 80 then
    raise exception 'Approval kind is too long' using errcode = '22023';
  end if;
  if v_note is not null and pg_catalog.length(v_note) > 4000 then
    raise exception 'Approval note is too long' using errcode = '22023';
  end if;
  if p_amount is not null and (p_amount::text in ('NaN', 'Infinity', '-Infinity') or p_amount < 0) then
    raise exception 'Approval amount must be a non-negative finite number' using errcode = '22023';
  end if;

  -- Rebuild the two-level manager chain from trusted profile records.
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

  -- Match the frontend's first active HR approver, excluding requester/managers.
  select p.id, p.name
    into v_hr_id, v_hr_name
    from public.profiles as p
   where lower(coalesce(p.role, '')) = 'hr'
     and lower(coalesce(p.status, '')) not in ('đã nghỉ', 'nghỉ việc')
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
$fn$;

create function public.hx_approval_decide(
  p_id bigint,
  p_approve boolean,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $fn$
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
  if v_note is not null and pg_catalog.length(v_note) > 4000 then
    raise exception 'Approval note is too long' using errcode = '22023';
  end if;
  if p_approve = false and v_note is null then
    raise exception 'A rejection reason is required' using errcode = '22023';
  end if;

  select exists (
    select 1 from public.profiles as p
     where p.id = v_uid and lower(coalesce(p.role, '')) = 'hr'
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
$fn$;

revoke all on function public.hx_approval_submit(text, text, numeric, text) from public, anon;
grant execute on function public.hx_approval_submit(text, text, numeric, text) to authenticated;
revoke all on function public.hx_approval_decide(bigint, boolean, text) from public, anon;
grant execute on function public.hx_approval_decide(bigint, boolean, text) to authenticated;

-- Ordinary approvers may not mutate the JSON approval chain directly.
-- The SECURITY DEFINER RPCs above perform the validated submit/decision writes.
create policy appr_flows_submit_hr_guard_20261222
on public.appr_flows
as restrictive
for insert
to authenticated
with check (public.hx_is_hr());

create policy appr_flows_update_hr_guard_20261222
on public.appr_flows
as restrictive
for update
to authenticated
using (public.hx_is_hr())
with check (public.hx_is_hr());

commit;
