-- LƯU Ý: theo PROJECT_CONTEXT.md, nội dung này ĐÃ chạy trên Supabase. KHÔNG chạy lại.
-- 15_profiles_update_hr_guard.sql
-- Restrict direct profile-row updates to HR/Admin.
-- Employees retain the existing update_my_profile(text,date) RPC for phone/birthday.
-- The RPC is SECURITY DEFINER, owned by postgres (the profiles table owner),
-- and updates only phone/birthday for auth.uid().
--
-- Draft only: test all role contexts in non-production before any production use.
-- Existing permissive policies are preserved; this RESTRICTIVE policy constrains them.

begin;

create policy profiles_update_hr_guard_20261222
on public.profiles
as restrictive
for update
to authenticated
using (public.hr_is_staff())
with check (public.hr_is_staff());

commit;

-- Required non-production role matrix:
-- 1. anon direct UPDATE: denied.
-- 2. authenticated non-HR direct UPDATE of own profile (phone/birthday): denied.
-- 3. authenticated non-HR update_my_profile(phone,birthday): allowed for auth.uid() only.
-- 4. authenticated non-HR update_my_profile against another user's row: no row changed.
-- 5. authenticated HR direct UPDATE of own and another employee profile: allowed.
-- 6. service_role provisioning/import paths: unchanged.
-- 7. verify audit_profiles trigger still records HR profile edits.
-- No employee data is read or modified by this migration.
