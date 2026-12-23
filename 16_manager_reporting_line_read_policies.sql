-- LƯU Ý: KHÔNG chạy file này. Theo PROJECT_CONTEXT.md, bản đã chạy trên Supabase KHÔNG gồm salary_advances; file dưới đây có.
-- 16_manager_reporting_line_read_policies.sql
-- Restore intended manager read access using the actual profiles.manager_id hierarchy.
-- The legacy hr_is_manager_of(uuid) checks role values 'manager'/'truong_phong',
-- but profiles.role currently permits only 'hr' and 'nv'. It therefore cannot
-- identify managers under the live constraint.
--
-- This migration adds a separate SECURITY DEFINER helper and SELECT-only policies.
-- It does not replace the legacy helper or alter any existing policy.
-- UNION (not UNION ALL) prevents infinite recursion if a reporting cycle exists.
-- Draft only: test with synthetic manager trees in non-production first.

begin;

create index if not exists profiles_manager_id_idx
  on public.profiles(manager_id);

create function public.hr_is_manager_of_v2(p_employee uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  with recursive reporting_line(employee_id) as (
    select p.id
    from public.profiles as p
    where p.manager_id = auth.uid()

    union

    select child.id
    from public.profiles as child
    join reporting_line as parent
      on child.manager_id = parent.employee_id
  )
  select auth.uid() is not null
     and exists (
       select 1
       from reporting_line
       where employee_id = p_employee
     );
$function$;

revoke all on function public.hr_is_manager_of_v2(uuid) from public, anon;
grant execute on function public.hr_is_manager_of_v2(uuid) to authenticated, service_role;

create policy attendance_manager_reporting_line_read_20261222
on public.attendance
for select to authenticated
using (public.hr_is_manager_of_v2(user_id));

create policy leaves_manager_reporting_line_read_20261222
on public.leaves
for select to authenticated
using (public.hr_is_manager_of_v2(user_id));

create policy overtime_manager_reporting_line_read_20261222
on public.overtime_records
for select to authenticated
using (public.hr_is_manager_of_v2(user_id));

create policy profiles_manager_reporting_line_read_20261222
on public.profiles
for select to authenticated
using (public.hr_is_manager_of_v2(id));

create policy advances_manager_reporting_line_read_20261222
on public.salary_advances
for select to authenticated
using (public.hr_is_manager_of_v2(user_id));

create policy shift_assignments_manager_reporting_line_read_20261222
on public.shift_assignments
for select to authenticated
using (public.hr_is_manager_of_v2(user_id));

create policy training_enrollments_manager_reporting_line_read_20261222
on public.training_enrollments
for select to authenticated
using (public.hr_is_manager_of_v2(user_id));

commit;

-- Manager approval/write access is intentionally NOT added here.
-- Leaves, overtime and salary advances need dedicated, field-scoped decision RPCs
-- before managers can change status or approval metadata.
