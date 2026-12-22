-- HR Portal additive-only RLS draft for work-shift definitions.
-- Read-only catalog audit on 2026-12-22 found RLS enabled but no policies.
-- The frontend loads public.work_shifts directly for the shift-management module.
-- This draft has NOT been applied to Supabase.
--
-- Intended access:
--   anon: no access (RLS default deny; no anon policy is created)
--   authenticated: read shift definitions
--   HR/Admin (hr_is_staff): create, update and delete shift definitions
begin;

create policy work_shifts_read_authenticated_20261222
on public.work_shifts
as permissive
for select
to authenticated
using (true);

create policy work_shifts_hr_manage_20261222
on public.work_shifts
as permissive
for all
to authenticated
using (public.hr_is_staff())
with check (public.hr_is_staff());

commit;
