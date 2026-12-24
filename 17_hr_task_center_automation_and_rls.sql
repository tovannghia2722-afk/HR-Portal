-- HR Smart Task Center: durable daily digest queue and scoped work_items reads.
-- Runs entirely in PostgreSQL. No service-role key, external HTTP call, or employee-level
-- notification payload is stored. The digest contains aggregate counts only.

create extension if not exists pg_cron with schema pg_catalog;

grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

create table private.hr_task_notification_queue (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  event_key text not null unique,
  category text not null default 'daily_digest'
    check (category = 'daily_digest'),
  title text not null check (pg_catalog.char_length(title) between 1 and 140),
  content text not null check (pg_catalog.char_length(content) between 1 and 3000),
  status text not null default 'queued'
    check (status in ('queued', 'sent', 'dead_letter')),
  attempts integer not null default 0 check (attempts >= 0),
  available_at timestamptz not null default pg_catalog.now(),
  created_at timestamptz not null default pg_catalog.now(),
  sent_at timestamptz,
  last_error text
);

create index hr_task_notification_queue_pending_idx
  on private.hr_task_notification_queue (available_at, created_at, id)
  where status = 'queued';

alter table private.hr_task_notification_queue enable row level security;

revoke all on table private.hr_task_notification_queue
  from public, anon, authenticated, service_role;

comment on table private.hr_task_notification_queue is
  'Private, aggregate-only HR Task Center notification outbox. No employee names, record IDs, reasons, or document details.';

create function private.hr_task_center_enqueue_daily_digest()
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_today date := (pg_catalog.now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_work_overdue bigint := 0;
  v_work_due_3d bigint := 0;
  v_approval_pending bigint := 0;
  v_leave_pending bigint := 0;
  v_contract_expired bigint := 0;
  v_contract_due_30d bigint := 0;
  v_documents_attention bigint := 0;
  v_checklists_open bigint := 0;
  v_total bigint := 0;
  v_content text;
  v_enqueued integer := 0;
begin
  select count(*)::bigint into v_work_overdue
  from public.work_items
  where status in ('todo', 'doing', 'review', 'paused')
    and end_date < v_today;

  select count(*)::bigint into v_work_due_3d
  from public.work_items
  where status in ('todo', 'doing', 'review', 'paused')
    and end_date between v_today and (v_today + 3);

  select count(*)::bigint into v_approval_pending
  from public.appr_flows
  where status = 'pending';

  select count(*)::bigint into v_leave_pending
  from public.leaves
  where status in ('Cho', 'pending');

  select count(*)::bigint into v_contract_expired
  from public.contracts
  where end_date < v_today
    and pg_catalog.lower(pg_catalog.coalesce(status, '')) not in
      ('cancelled', 'canceled', 'terminated', 'inactive', 'expired', 'closed', 'draft');

  select count(*)::bigint into v_contract_due_30d
  from public.contracts
  where end_date between v_today and (v_today + 30)
    and pg_catalog.lower(pg_catalog.coalesce(status, '')) not in
      ('cancelled', 'canceled', 'terminated', 'inactive', 'expired', 'closed', 'draft');

  select count(*)::bigint into v_documents_attention
  from public.employee_documents
  where status <> 'verified'
    and (
      status in ('missing', 'expired', 'pending')
      or due_date <= (v_today + 14)
    );

  select
    (select count(*)::bigint from public.tasks where done is distinct from true)
    + (select count(*)::bigint from public.onboarding_tasks where completed = false)
    + (select count(*)::bigint from public.offboarding_tasks
       where pg_catalog.lower(status) not in ('done', 'completed', 'closed', 'cancelled', 'canceled'))
  into v_checklists_open;

  v_total := v_work_overdue + v_work_due_3d + v_approval_pending
    + v_leave_pending + v_contract_expired + v_contract_due_30d
    + v_documents_attention + v_checklists_open;

  if v_total = 0 then
    return pg_catalog.jsonb_build_object(
      'as_of', v_today,
      'signals', 0,
      'enqueued', 0,
      'message', 'No HR Task Center reminders were due.'
    );
  end if;

  v_content := pg_catalog.format(
    E'Bản tin ngày %s (giờ Việt Nam)\n• Công việc quá hạn: %s\n• Công việc đến hạn trong 3 ngày: %s\n• Phê duyệt đang chờ: %s\n• Đề nghị nghỉ phép đang chờ: %s\n• Hợp đồng đã quá hạn: %s\n• Hợp đồng sắp hết hạn trong 30 ngày: %s\n• Hồ sơ cần rà soát: %s\n• Checklist chưa hoàn tất: %s\nMở HR Command Center → Task Center để kiểm tra và xử lý trong phân hệ gốc.',
    pg_catalog.to_char(v_today, 'DD/MM/YYYY'),
    v_work_overdue,
    v_work_due_3d,
    v_approval_pending,
    v_leave_pending,
    v_contract_expired,
    v_contract_due_30d,
    v_documents_attention,
    v_checklists_open
  );

  insert into private.hr_task_notification_queue
    (recipient_id, event_key, category, title, content, available_at)
  select
    p.id,
    'hr-task-center-digest:' || pg_catalog.to_char(v_today, 'YYYY-MM-DD') || ':' || p.id::text,
    'daily_digest',
    'Bản tin công việc HR hằng ngày',
    v_content,
    pg_catalog.now()
  from public.profiles p
  where pg_catalog.lower(pg_catalog.coalesce(p.role, '')) = 'hr'
    and pg_catalog.lower(pg_catalog.coalesce(p.status, 'active')) = 'active'
    and p.archived_at is null
  on conflict (event_key) do nothing;

  get diagnostics v_enqueued = row_count;

  return pg_catalog.jsonb_build_object(
    'as_of', v_today,
    'signals', v_total,
    'enqueued', v_enqueued
  );
end;
$function$;

create function private.hr_task_center_dispatch_notification_queue()
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_item record;
  v_sent integer := 0;
  v_failed integer := 0;
  v_sqlstate text;
begin
  for v_item in
    select id, recipient_id, title, content, attempts
    from private.hr_task_notification_queue
    where status = 'queued'
      and available_at <= pg_catalog.now()
    order by created_at, id
    limit 100
    for update skip locked
  loop
    begin
      insert into public.notifications (user_id, title, content, is_read, created_at)
      values (v_item.recipient_id, v_item.title, v_item.content, false, pg_catalog.now());

      update private.hr_task_notification_queue
      set status = 'sent',
          attempts = attempts + 1,
          sent_at = pg_catalog.now(),
          last_error = null
      where id = v_item.id;

      v_sent := v_sent + 1;
    exception when others then
      get stacked diagnostics v_sqlstate = returned_sqlstate;

      update private.hr_task_notification_queue
      set attempts = attempts + 1,
          status = case when attempts + 1 >= 5 then 'dead_letter' else 'queued' end,
          available_at = case
            when attempts + 1 < 5 then pg_catalog.now() + interval '15 minutes'
            else available_at
          end,
          last_error = 'Notification delivery failed (SQLSTATE ' || v_sqlstate || ')'
      where id = v_item.id;

      v_failed := v_failed + 1;
    end;
  end loop;

  return pg_catalog.jsonb_build_object('sent', v_sent, 'retrying_or_dead_letter', v_failed);
end;
$function$;

revoke all on function private.hr_task_center_enqueue_daily_digest()
  from public, anon, authenticated, service_role;
revoke all on function private.hr_task_center_dispatch_notification_queue()
  from public, anon, authenticated, service_role;

grant execute on function private.hr_task_center_enqueue_daily_digest() to postgres;
grant execute on function private.hr_task_center_dispatch_notification_queue() to postgres;

-- Preserve the existing write policy. Narrow only the former unrestricted read policy:
-- HR sees all; employees see work assigned to or created by themselves; managers see
-- work assigned to or created by anyone in their manager_id reporting tree.
alter policy work_items_read
  on public.work_items
  to authenticated
  using (
    public.hx_is_hr()
    or assignee = (select auth.uid())
    or created_by = (select auth.uid())
    or public.hr_is_manager_of_v2(assignee)
    or public.hr_is_manager_of_v2(created_by)
  );

do $schedule$
declare
  v_job_id bigint;
begin
  for v_job_id in
    select jobid
    from cron.job
    where jobname in (
      'hr-task-center-daily-digest',
      'hr-task-center-queue-dispatch'
    )
  loop
    perform cron.unschedule(v_job_id);
  end loop;

  -- cron.timezone is GMT in this project: 01:00 UTC = 08:00 Asia/Ho_Chi_Minh.
  perform cron.schedule(
    'hr-task-center-daily-digest',
    '0 1 * * *',
    'select private.hr_task_center_enqueue_daily_digest();'
  );

  -- Drain the durable outbox every five minutes; failures retry after 15 minutes,
  -- and rows are moved to dead_letter after five unsuccessful attempts.
  perform cron.schedule(
    'hr-task-center-queue-dispatch',
    '*/5 * * * *',
    'select private.hr_task_center_dispatch_notification_queue();'
  );
end;
$schedule$;
