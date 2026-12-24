-- 22 · Durable HR workflow reminder runtime, least-privilege task reads and daily scheduler.
-- Additive only: creates isolated workflow configuration/history; existing HR rows are never rewritten.
begin;

create extension if not exists pg_cron with schema pg_catalog;

create table if not exists public.hr_workflow_definitions (
  workflow_key text primary key check (workflow_key in (
    'work_items_due','contracts_expiry','approvals_stale','leaves_pending',
    'documents_attention','onboarding_due','offboarding_due'
  )),
  title text not null check (length(btrim(title)) between 1 and 120),
  active boolean not null default false,
  reminder_days smallint[] not null default array[3,1,0]::smallint[],
  sla_hours integer not null default 48 check (sla_hours between 1 and 8760),
  sla_reference text,
  sla_is_official boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint hr_workflow_reminder_days_count check (cardinality(reminder_days) between 1 and 10),
  constraint hr_workflow_reminder_days_range check (0 <= all(reminder_days) and 365 >= all(reminder_days)),
  constraint hr_workflow_official_sla_reference check (
    not sla_is_official or length(btrim(coalesce(sla_reference,''))) between 1 and 300
  )
);

insert into public.hr_workflow_definitions
  (workflow_key,title,active,reminder_days,sla_hours,sla_reference,sla_is_official)
values
  ('work_items_due','Nhắc công việc được giao',false,array[3,1,0]::smallint[],72,null,false),
  ('contracts_expiry','Nhắc hợp đồng đến hạn',false,array[30,7,1]::smallint[],168,null,false),
  ('approvals_stale','Theo dõi phê duyệt quá SLA',false,array[2]::smallint[],48,null,false),
  ('leaves_pending','Theo dõi yêu cầu nghỉ phép',false,array[1]::smallint[],48,null,false),
  ('documents_attention','Nhắc hồ sơ cần bổ sung / hết hạn',false,array[30,7,1]::smallint[],72,null,false),
  ('onboarding_due','Nhắc checklist tiếp nhận',false,array[3,1,0]::smallint[],72,null,false),
  ('offboarding_due','Nhắc checklist nghỉ việc',false,array[3,1,0]::smallint[],72,null,false)
on conflict (workflow_key) do nothing;

alter table public.hr_workflow_definitions enable row level security;
revoke all on table public.hr_workflow_definitions from anon;
revoke all on table public.hr_workflow_definitions from authenticated;
grant select on table public.hr_workflow_definitions to authenticated;
grant update (active,reminder_days,sla_hours,sla_reference,sla_is_official,updated_by,updated_at)
  on table public.hr_workflow_definitions to authenticated;
create policy hr_workflow_definitions_hr_read
  on public.hr_workflow_definitions for select to authenticated
  using (public.hr_is_staff());
create policy hr_workflow_definitions_hr_update
  on public.hr_workflow_definitions for update to authenticated
  using (public.hr_is_staff()) with check (public.hr_is_staff());

create table if not exists public.hr_workflow_drafts (
  id text primary key check (length(btrim(id)) between 1 and 120),
  title text not null check (length(btrim(title)) between 1 and 100),
  trigger text not null check (trigger in (
    'Khi phát sinh yêu cầu','Hàng ngày','Hàng tuần','Hàng tháng','Trước kỳ chốt lương'
  )),
  owner text not null check (owner in ('HR','Manager','IT','Finance')),
  sla integer not null check (sla between 1 and 365),
  steps jsonb not null check (
    jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) between 1 and 50
  ),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists hr_workflow_drafts_updated_idx
  on public.hr_workflow_drafts(updated_at desc);

alter table public.hr_workflow_drafts enable row level security;
revoke all on table public.hr_workflow_drafts from anon;
revoke all on table public.hr_workflow_drafts from authenticated;
grant select,insert,update,delete on table public.hr_workflow_drafts to authenticated;
create policy hr_workflow_drafts_hr_manage
  on public.hr_workflow_drafts for all to authenticated
  using (public.hr_is_staff()) with check (public.hr_is_staff());

create table if not exists public.hr_workflow_runs (
  id bigint generated always as identity primary key,
  workflow_key text not null references public.hr_workflow_definitions(workflow_key) on delete restrict,
  event_key text not null,
  source_table text not null check (source_table in (
    'work_items','contracts','appr_flows','leaves','employee_documents',
    'onboarding_tasks','offboarding_tasks'
  )),
  source_record_id text not null,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  due_on date,
  idempotency_key text not null unique,
  status text not null default 'queued' check (status in ('queued','notified','failed')),
  attempt_count integer not null default 0 check (attempt_count between 0 and 10),
  error_code text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists hr_workflow_runs_recent_idx
  on public.hr_workflow_runs(created_at desc);
create index if not exists hr_workflow_runs_queue_idx
  on public.hr_workflow_runs(status,created_at)
  where status in ('queued','failed');

alter table public.hr_workflow_runs enable row level security;
revoke all on table public.hr_workflow_runs from anon,authenticated;
grant select on table public.hr_workflow_runs to authenticated;
create policy hr_workflow_runs_hr_read
  on public.hr_workflow_runs for select to authenticated
  using (public.hr_is_staff());

-- Restrictive SELECT policy narrows the existing broad permissive policies without
-- changing the existing write policy: HR/admin, the assignee, the creator, or that
-- assignee's reporting-line manager can read a work item.
create policy work_items_select_reporting_scope_20261224
  on public.work_items as restrictive for select to authenticated
  using (
    public.hr_is_staff()
    or assignee = (select auth.uid())
    or created_by = (select auth.uid())
    or (assignee is not null and public.hr_is_manager_of_v2(assignee))
  );

create function public.hr_task_automation_tick(
  p_today date default ((now() at time zone 'Asia/Ho_Chi_Minh')::date)
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
set row_security = off
as $function$
declare
  v_run record;
  v_rows integer := 0;
  v_total_queued integer := 0;
  v_total_sent integer := 0;
begin
  -- Re-queue transient failures, but cap automatic attempts to three.
  update public.hr_workflow_runs r
     set status='queued', error_code=null
   where r.status='failed' and r.attempt_count < 3
     and exists (
       select 1 from public.hr_workflow_definitions d
       where d.workflow_key=r.workflow_key and d.active
     );

  -- Assigned work: scheduled reminders and one idempotent overdue alert.
  insert into public.hr_workflow_runs
    (workflow_key,event_key,source_table,source_record_id,recipient_id,due_on,idempotency_key)
  select d.workflow_key,
         case when due.is_overdue then 'overdue' else 'due_'||due.offset_days::text end,
         'work_items',w.id::text,recipient.recipient_id,w.end_date,
         concat_ws('|',d.workflow_key,'work_items',w.id::text,recipient.recipient_id::text,
           case when due.is_overdue then 'overdue' else 'due_'||due.offset_days::text end,w.end_date::text)
    from public.hr_workflow_definitions d
    join public.work_items w on w.status in ('todo','doing','review','paused') and w.end_date is not null
    cross join lateral (
      select false as is_overdue, x.day as offset_days
        from unnest(d.reminder_days) as x(day)
       where w.end_date = p_today + x.day
      union all
      select true, null::smallint where w.end_date < p_today
    ) due
    cross join lateral (
      select w.assignee as recipient_id where w.assignee is not null
      union all
      select p.id
        from public.profiles p
       where w.assignee is null
         and lower(coalesce(p.role,'')) in ('hr','admin')
         and lower(coalesce(p.status,'active'))='active'
    ) recipient
   where d.workflow_key='work_items_due' and d.active
  on conflict (idempotency_key) do nothing;
  get diagnostics v_rows = row_count;
  v_total_queued := v_total_queued + v_rows;

  -- Contract dates are routed to active HR staff; no employee or contract content is copied.
  insert into public.hr_workflow_runs
    (workflow_key,event_key,source_table,source_record_id,recipient_id,due_on,idempotency_key)
  select d.workflow_key,
         case when due.is_overdue then 'overdue' else 'due_'||due.offset_days::text end,
         'contracts',c.id::text,hr.id,c.end_date,
         concat_ws('|',d.workflow_key,'contracts',c.id::text,hr.id::text,
           case when due.is_overdue then 'overdue' else 'due_'||due.offset_days::text end,c.end_date::text)
    from public.hr_workflow_definitions d
    join public.contracts c on c.end_date is not null and lower(coalesce(c.status,''))='active'
    cross join lateral (
      select false as is_overdue, x.day as offset_days
        from unnest(d.reminder_days) as x(day)
       where c.end_date = p_today + x.day
      union all
      select true, null::smallint where c.end_date < p_today
    ) due
    join public.profiles hr
      on lower(coalesce(hr.role,'')) in ('hr','admin')
     and lower(coalesce(hr.status,'active'))='active'
   where d.workflow_key='contracts_expiry' and d.active
  on conflict (idempotency_key) do nothing;
  get diagnostics v_rows = row_count;
  v_total_queued := v_total_queued + v_rows;

  -- A pending approval alerts the current JSON step when it is a valid UUID;
  -- malformed/missing step data falls back to active HR staff.
  insert into public.hr_workflow_runs
    (workflow_key,event_key,source_table,source_record_id,recipient_id,due_on,idempotency_key)
  select d.workflow_key,'sla_'||d.sla_hours::text,'appr_flows',a.id::text,recipient.recipient_id,
         ((a.created_at + make_interval(hours => d.sla_hours)) at time zone 'Asia/Ho_Chi_Minh')::date,
         concat_ws('|',d.workflow_key,'appr_flows',a.id::text,recipient.recipient_id::text,'sla_'||d.sla_hours::text)
    from public.hr_workflow_definitions d
    join public.appr_flows a on a.status='pending'
    cross join lateral (
      select case
        when jsonb_typeof(a.steps)='array' then
          case
            when coalesce(a.step_idx,0) >= 0
             and coalesce(a.step_idx,0) < jsonb_array_length(a.steps)
             and jsonb_typeof(a.steps -> coalesce(a.step_idx,0))='object'
             and coalesce(a.steps -> coalesce(a.step_idx,0) ->> 'user','')
                 ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
            then (a.steps -> coalesce(a.step_idx,0) ->> 'user')::uuid
            else null
          end
        else null
      end as approver_id
    ) current_step
    cross join lateral (
      select p.id as recipient_id
        from public.profiles p
       where p.id=current_step.approver_id
         and lower(coalesce(p.status,'active'))='active'
      union all
      select hr.id
        from public.profiles hr
       where current_step.approver_id is null
         and lower(coalesce(hr.role,'')) in ('hr','admin')
         and lower(coalesce(hr.status,'active'))='active'
    ) recipient
   where d.workflow_key='approvals_stale' and d.active
     and a.created_at <= now() - make_interval(hours => d.sla_hours)
  on conflict (idempotency_key) do nothing;
  get diagnostics v_rows = row_count;
  v_total_queued := v_total_queued + v_rows;

  -- Pending leave requests are escalated to HR after the configured operational target.
  insert into public.hr_workflow_runs
    (workflow_key,event_key,source_table,source_record_id,recipient_id,due_on,idempotency_key)
  select d.workflow_key,'pending_sla_'||d.sla_hours::text,'leaves',l.id::text,hr.id,
         (l.created_at + make_interval(hours => d.sla_hours))::date,
         concat_ws('|',d.workflow_key,'leaves',l.id::text,hr.id::text,'pending_sla_'||d.sla_hours::text)
    from public.hr_workflow_definitions d
    join public.leaves l on l.status='Cho'
    join public.profiles hr
      on lower(coalesce(hr.role,'')) in ('hr','admin')
     and lower(coalesce(hr.status,'active'))='active'
   where d.workflow_key='leaves_pending' and d.active
     and l.created_at <= now() - make_interval(hours => d.sla_hours)
  on conflict (idempotency_key) do nothing;
  get diagnostics v_rows = row_count;
  v_total_queued := v_total_queued + v_rows;

  -- Missing/expired records and due dates create generic in-app reminders only.
  insert into public.hr_workflow_runs
    (workflow_key,event_key,source_table,source_record_id,recipient_id,due_on,idempotency_key)
  select d.workflow_key,'status_'||e.status,'employee_documents',e.id::text,recipient.recipient_id,
         e.due_date,
         concat_ws('|',d.workflow_key,'employee_documents',e.id::text,recipient.recipient_id::text,'status_'||e.status)
    from public.hr_workflow_definitions d
    join public.employee_documents e on e.status in ('missing','expired')
    cross join lateral (
      select e.user_id as recipient_id
      union
      select p.id from public.profiles p
       where lower(coalesce(p.role,'')) in ('hr','admin')
         and lower(coalesce(p.status,'active'))='active'
    ) recipient
   where d.workflow_key='documents_attention' and d.active
  on conflict (idempotency_key) do nothing;
  get diagnostics v_rows = row_count;
  v_total_queued := v_total_queued + v_rows;

  insert into public.hr_workflow_runs
    (workflow_key,event_key,source_table,source_record_id,recipient_id,due_on,idempotency_key)
  select d.workflow_key,
         case when due.is_overdue then 'overdue' else 'due_'||due.offset_days::text end,
         'employee_documents',e.id::text,recipient.recipient_id,e.due_date,
         concat_ws('|',d.workflow_key,'employee_documents',e.id::text,recipient.recipient_id::text,
           case when due.is_overdue then 'overdue' else 'due_'||due.offset_days::text end,e.due_date::text)
    from public.hr_workflow_definitions d
    join public.employee_documents e on e.due_date is not null and e.status<>'verified'
    cross join lateral (
      select false as is_overdue, x.day as offset_days
        from unnest(d.reminder_days) as x(day)
       where e.due_date = p_today + x.day
      union all
      select true, null::smallint where e.due_date < p_today
    ) due
    cross join lateral (
      select e.user_id as recipient_id
      union
      select p.id from public.profiles p
       where lower(coalesce(p.role,'')) in ('hr','admin')
         and lower(coalesce(p.status,'active'))='active'
    ) recipient
   where d.workflow_key='documents_attention' and d.active
  on conflict (idempotency_key) do nothing;
  get diagnostics v_rows = row_count;
  v_total_queued := v_total_queued + v_rows;

  -- Onboarding checklist due dates notify the employee assigned to the checklist.
  insert into public.hr_workflow_runs
    (workflow_key,event_key,source_table,source_record_id,recipient_id,due_on,idempotency_key)
  select d.workflow_key,
         case when due.is_overdue then 'overdue' else 'due_'||due.offset_days::text end,
         'onboarding_tasks',o.id::text,o.user_id,o.due_date,
         concat_ws('|',d.workflow_key,'onboarding_tasks',o.id::text,o.user_id::text,
           case when due.is_overdue then 'overdue' else 'due_'||due.offset_days::text end,o.due_date::text)
    from public.hr_workflow_definitions d
    join public.onboarding_tasks o on not o.completed and o.due_date is not null
    cross join lateral (
      select false as is_overdue, x.day as offset_days
        from unnest(d.reminder_days) as x(day)
       where o.due_date = p_today + x.day
      union all
      select true, null::smallint where o.due_date < p_today
    ) due
   where d.workflow_key='onboarding_due' and d.active
  on conflict (idempotency_key) do nothing;
  get diagnostics v_rows = row_count;
  v_total_queued := v_total_queued + v_rows;

  -- Offboarding actions notify HR only; reason/note/task title are not queried.
  insert into public.hr_workflow_runs
    (workflow_key,event_key,source_table,source_record_id,recipient_id,due_on,idempotency_key)
  select d.workflow_key,
         case when due.is_overdue then 'overdue' else 'due_'||due.offset_days::text end,
         'offboarding_tasks',o.id::text,hr.id,o.due_date,
         concat_ws('|',d.workflow_key,'offboarding_tasks',o.id::text,hr.id::text,
           case when due.is_overdue then 'overdue' else 'due_'||due.offset_days::text end,o.due_date::text)
    from public.hr_workflow_definitions d
    join public.offboarding_tasks o
      on o.due_date is not null and lower(coalesce(o.status,'')) not in ('completed','done','cancelled','canceled')
    cross join lateral (
      select false as is_overdue, x.day as offset_days
        from unnest(d.reminder_days) as x(day)
       where o.due_date = p_today + x.day
      union all
      select true, null::smallint where o.due_date < p_today
    ) due
    join public.profiles hr
      on lower(coalesce(hr.role,'')) in ('hr','admin')
     and lower(coalesce(hr.status,'active'))='active'
   where d.workflow_key='offboarding_due' and d.active
  on conflict (idempotency_key) do nothing;
  get diagnostics v_rows = row_count;
  v_total_queued := v_total_queued + v_rows;

  -- A single transaction creates an in-app notification and closes its run.
  -- Generic copy avoids disclosing employee/contract/leave content in notifications.
  for v_run in
    select r.id,r.workflow_key
      from public.hr_workflow_runs r
      join public.hr_workflow_definitions d on d.workflow_key=r.workflow_key and d.active
     where r.status='queued'
     order by r.id
     for update of r skip locked
     limit 500
  loop
    begin
      insert into public.notifications(user_id,title,content,is_read)
      values (
        (select r.recipient_id from public.hr_workflow_runs r where r.id=v_run.id),
        case v_run.workflow_key
          when 'work_items_due' then 'Công việc cần chú ý'
          when 'contracts_expiry' then 'Hợp đồng cần rà soát'
          when 'approvals_stale' then 'Yêu cầu phê duyệt đang chờ'
          when 'leaves_pending' then 'Yêu cầu nghỉ phép đang chờ'
          when 'documents_attention' then 'Hồ sơ nhân sự cần rà soát'
          when 'onboarding_due' then 'Checklist tiếp nhận cần xử lý'
          when 'offboarding_due' then 'Checklist nghỉ việc cần xử lý'
          else 'Có việc cần xử lý trong HR Portal'
        end,
        'Có một mục công việc cần được rà soát. Mở HR Portal > Trung tâm điều hành HR > Việc cần làm để xem chi tiết.',
        false
      );
      update public.hr_workflow_runs
         set status='notified',attempt_count=attempt_count+1,error_code=null,sent_at=now()
       where id=v_run.id;
      v_total_sent := v_total_sent + 1;
    exception when others then
      update public.hr_workflow_runs
         set status=case when attempt_count+1 >= 3 then 'failed' else 'queued' end,
             attempt_count=attempt_count+1,error_code='notification_insert_failed'
       where id=v_run.id;
    end;
  end loop;

  return jsonb_build_object(
    'as_of',p_today,'queued',v_total_queued,'notifications_created',v_total_sent,'processed_at',now()
  );
end;
$function$;

revoke all on function public.hr_task_automation_tick(date) from public,anon,authenticated;

create function public.hr_task_automation_run_now()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
set row_security = off
as $function$
begin
  if not public.hr_is_staff() then
    raise exception using errcode='42501',message='HR staff permission required';
  end if;
  return public.hr_task_automation_tick((now() at time zone 'Asia/Ho_Chi_Minh')::date);
end;
$function$;

revoke all on function public.hr_task_automation_run_now() from public,anon,authenticated;
grant execute on function public.hr_task_automation_run_now() to authenticated;

do $scheduler$
begin
  if not exists (
    select 1 from cron.job where jobname='hr-task-center-automation-daily'
  ) then
    perform cron.schedule(
      'hr-task-center-automation-daily',
      '0 1 * * *',
      'select public.hr_task_automation_tick();'
    );
  end if;
end;
$scheduler$;

comment on table public.hr_workflow_definitions is
  'HR-managed allowlisted reminder policies. SLA values are provisional unless an approved policy reference is supplied.';
comment on table public.hr_workflow_drafts is
  'Persistent HR workflow design drafts. Free-text steps are stored for review and are not executed as code.';
comment on table public.hr_workflow_runs is
  'Idempotent workflow reminder run ledger. Stores source references and status only; notifications contain generic copy.';
comment on function public.hr_task_automation_tick(date) is
  'Scheduled idempotent in-app reminder worker. Called by pg_cron; client roles cannot execute it directly.';
comment on function public.hr_task_automation_run_now() is
  'HR-only manual trigger for the same idempotent reminder worker.';

commit;
