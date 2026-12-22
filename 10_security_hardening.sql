begin;
-- Targeted privilege hardening based on read-only Supabase catalog/advisor audit.
-- Keep the HR-only maintenance RPC for authenticated administrators; remove anon access.
revoke all on function public.maintenance_reset(text[]) from public;
revoke all on function public.maintenance_reset(text[]) from anon;

-- This legacy role-changing RPC has no authorization check and is not called by
-- the current HR Portal frontend. Disable all client-role execution.
revoke all on function public.update_user_role(uuid, text) from public;
revoke all on function public.update_user_role(uuid, text) from anon;
revoke all on function public.update_user_role(uuid, text) from authenticated;

-- These SECURITY DEFINER routines are trigger entry points, not client RPCs.
-- Their triggers continue to invoke them; clients do not need EXECUTE privileges.
revoke all on function public.audit_profiles() from public, anon, authenticated;
revoke all on function public.audit_salaries() from public, anon, authenticated;
revoke all on function public.log_candidate_change() from public, anon, authenticated;
revoke all on function public.log_leave_change() from public, anon, authenticated;
revoke all on function public.notify_hr_leave() from public, anon, authenticated;
revoke all on function public.notify_hr_new_leave() from public, anon, authenticated;
revoke all on function public.prevent_self_role_escalation() from public, anon, authenticated;

-- Additional trigger-only entry points confirmed in pg_trigger on 2026-12-22.
-- This includes the auth.users profile bootstrap trigger. Revoking client
-- EXECUTE does not alter trigger execution or fix its separate metadata trust issue.
revoke all on function public.audit_leaves() from public, anon, authenticated;
revoke all on function public.check_leave_quota() from public, anon, authenticated;
revoke all on function public.hr_sync_employee_code_registry() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

commit;
