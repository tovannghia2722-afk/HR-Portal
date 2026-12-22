-- 09_security_definer_acl.sql
-- Supabase HR Portal: restrict SECURITY DEFINER RPC execution without changing function bodies or data.
-- Run only after reviewing this migration and confirming the project ref.
-- The functions below are already present in the connected project at the time this file was prepared.

begin;

-- Trigger-only functions: they are invoked by existing PostgreSQL triggers, not by application RPC calls.
-- Existing trigger bindings remain in place; remove direct execution through the Data API.
revoke execute on function public.audit_leaves() from public, anon, authenticated;
revoke execute on function public.audit_profiles() from public, anon, authenticated;
revoke execute on function public.audit_salaries() from public, anon, authenticated;
revoke execute on function public.check_leave_quota() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.hr_sync_employee_code_registry() from public, anon, authenticated;
revoke execute on function public.log_candidate_change() from public, anon, authenticated;
revoke execute on function public.log_leave_change() from public, anon, authenticated;
revoke execute on function public.notify_hr_leave() from public, anon, authenticated;
revoke execute on function public.notify_hr_new_leave() from public, anon, authenticated;
revoke execute on function public.prevent_self_role_escalation() from public, anon, authenticated;

-- Caller-scoped helpers used by authenticated RLS policies.
-- Keep authenticated/service_role execution; anon has no policy dependency on these helpers.
revoke execute on function public.hr_is_manager_of(uuid) from public, anon;
grant execute on function public.hr_is_manager_of(uuid) to authenticated, service_role;
revoke execute on function public.hr_is_staff() from public, anon;
grant execute on function public.hr_is_staff() to authenticated, service_role;
revoke execute on function public.hr_portal_is_hr() from public, anon;
grant execute on function public.hr_portal_is_hr() to authenticated, service_role;
revoke execute on function public.hrx_is_hr() from public, anon;
grant execute on function public.hrx_is_hr() to authenticated, service_role;
revoke execute on function public.hrx_is_mgr() from public, anon;
grant execute on function public.hrx_is_mgr() to authenticated, service_role;
revoke execute on function public.hrx_role() from public, anon;
grant execute on function public.hrx_role() to authenticated, service_role;
revoke execute on function public.hx_is_hr() from public, anon;
grant execute on function public.hx_is_hr() to authenticated, service_role;
revoke execute on function public.is_mgr() from public, anon;
grant execute on function public.is_mgr() to authenticated, service_role;

-- Destructive maintenance RPC: retain the authenticated role because the function itself checks HR.
-- It is called by the HR-only maintenance UI after an explicit in-app confirmation.
revoke execute on function public.maintenance_reset(text[]) from public, anon;
grant execute on function public.maintenance_reset(text[]) to authenticated, service_role;

-- Verify effective privileges (including inherited PUBLIC grants) before committing the transaction.
do $verify$
begin
  if has_function_privilege('anon', 'public.audit_leaves()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.audit_leaves()', 'EXECUTE') then
    raise exception 'Unexpected direct EXECUTE privilege remains on trigger function public.audit_leaves()';
  end if;
  if has_function_privilege('anon', 'public.audit_profiles()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.audit_profiles()', 'EXECUTE') then
    raise exception 'Unexpected direct EXECUTE privilege remains on trigger function public.audit_profiles()';
  end if;
  if has_function_privilege('anon', 'public.audit_salaries()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.audit_salaries()', 'EXECUTE') then
    raise exception 'Unexpected direct EXECUTE privilege remains on trigger function public.audit_salaries()';
  end if;
  if has_function_privilege('anon', 'public.check_leave_quota()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.check_leave_quota()', 'EXECUTE') then
    raise exception 'Unexpected direct EXECUTE privilege remains on trigger function public.check_leave_quota()';
  end if;
  if has_function_privilege('anon', 'public.handle_new_user()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.handle_new_user()', 'EXECUTE') then
    raise exception 'Unexpected direct EXECUTE privilege remains on trigger function public.handle_new_user()';
  end if;
  if has_function_privilege('anon', 'public.hr_sync_employee_code_registry()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.hr_sync_employee_code_registry()', 'EXECUTE') then
    raise exception 'Unexpected direct EXECUTE privilege remains on trigger function public.hr_sync_employee_code_registry()';
  end if;
  if has_function_privilege('anon', 'public.log_candidate_change()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.log_candidate_change()', 'EXECUTE') then
    raise exception 'Unexpected direct EXECUTE privilege remains on trigger function public.log_candidate_change()';
  end if;
  if has_function_privilege('anon', 'public.log_leave_change()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.log_leave_change()', 'EXECUTE') then
    raise exception 'Unexpected direct EXECUTE privilege remains on trigger function public.log_leave_change()';
  end if;
  if has_function_privilege('anon', 'public.notify_hr_leave()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.notify_hr_leave()', 'EXECUTE') then
    raise exception 'Unexpected direct EXECUTE privilege remains on trigger function public.notify_hr_leave()';
  end if;
  if has_function_privilege('anon', 'public.notify_hr_new_leave()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.notify_hr_new_leave()', 'EXECUTE') then
    raise exception 'Unexpected direct EXECUTE privilege remains on trigger function public.notify_hr_new_leave()';
  end if;
  if has_function_privilege('anon', 'public.prevent_self_role_escalation()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.prevent_self_role_escalation()', 'EXECUTE') then
    raise exception 'Unexpected direct EXECUTE privilege remains on trigger function public.prevent_self_role_escalation()';
  end if;
  if has_function_privilege('anon', 'public.hr_is_manager_of(uuid)', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.hr_is_manager_of(uuid)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.hr_is_manager_of(uuid)', 'EXECUTE') then
    raise exception 'Unexpected EXECUTE privilege state for helper public.hr_is_manager_of(uuid)';
  end if;
  if has_function_privilege('anon', 'public.hr_is_staff()', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.hr_is_staff()', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.hr_is_staff()', 'EXECUTE') then
    raise exception 'Unexpected EXECUTE privilege state for helper public.hr_is_staff()';
  end if;
  if has_function_privilege('anon', 'public.hr_portal_is_hr()', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.hr_portal_is_hr()', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.hr_portal_is_hr()', 'EXECUTE') then
    raise exception 'Unexpected EXECUTE privilege state for helper public.hr_portal_is_hr()';
  end if;
  if has_function_privilege('anon', 'public.hrx_is_hr()', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.hrx_is_hr()', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.hrx_is_hr()', 'EXECUTE') then
    raise exception 'Unexpected EXECUTE privilege state for helper public.hrx_is_hr()';
  end if;
  if has_function_privilege('anon', 'public.hrx_is_mgr()', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.hrx_is_mgr()', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.hrx_is_mgr()', 'EXECUTE') then
    raise exception 'Unexpected EXECUTE privilege state for helper public.hrx_is_mgr()';
  end if;
  if has_function_privilege('anon', 'public.hrx_role()', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.hrx_role()', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.hrx_role()', 'EXECUTE') then
    raise exception 'Unexpected EXECUTE privilege state for helper public.hrx_role()';
  end if;
  if has_function_privilege('anon', 'public.hx_is_hr()', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.hx_is_hr()', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.hx_is_hr()', 'EXECUTE') then
    raise exception 'Unexpected EXECUTE privilege state for helper public.hx_is_hr()';
  end if;
  if has_function_privilege('anon', 'public.is_mgr()', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.is_mgr()', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.is_mgr()', 'EXECUTE') then
    raise exception 'Unexpected EXECUTE privilege state for helper public.is_mgr()';
  end if;
  if has_function_privilege('anon', 'public.maintenance_reset(text[])', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.maintenance_reset(text[])', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.maintenance_reset(text[])', 'EXECUTE') then
    raise exception 'Unexpected EXECUTE privilege state for maintenance_reset';
  end if;
end
$verify$;

commit;

-- Rollback guidance:
-- Do not blindly restore PUBLIC/anon grants. If rollback is required, review each function's
-- intended API audience first, then restore only the minimum explicit GRANT EXECUTE entries.
