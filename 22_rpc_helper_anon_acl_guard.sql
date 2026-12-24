-- HR Portal: restrict role-helper SECURITY DEFINER RPCs to signed-in sessions.
-- Reviewed against the live Supabase function ACLs and pg_policies on 2026-12-24.
--
-- These helpers are used by policies whose roles are {authenticated}; none of the
-- inspected policies targets anon/public. Keep explicit authenticated and
-- service_role execution, and remove inherited PUBLIC plus direct anon grants.
--
-- Deliberately excluded:
--   * public.submit_application(...) remains an anonymous recruitment intake RPC.
--     Its caller/integration and rate-limit/CAPTCHA design require a separate review.
--   * Operational RPCs (approval, employee code, maintenance reset, calendar, etc.)
--     keep their existing contracts and authorization checks.
--
-- This migration changes function ACLs only. It does not replace function bodies,
-- signatures, policies, triggers, tables, or data.

BEGIN;

GRANT EXECUTE ON FUNCTION public.hr_is_manager_of(uuid) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.hr_is_manager_of(uuid) FROM anon, PUBLIC;

GRANT EXECUTE ON FUNCTION public.hr_is_staff() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.hr_is_staff() FROM anon, PUBLIC;

GRANT EXECUTE ON FUNCTION public.hr_portal_is_hr() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.hr_portal_is_hr() FROM anon, PUBLIC;

GRANT EXECUTE ON FUNCTION public.hrx_is_hr() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.hrx_is_hr() FROM anon, PUBLIC;

GRANT EXECUTE ON FUNCTION public.hrx_is_mgr() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.hrx_is_mgr() FROM anon, PUBLIC;

GRANT EXECUTE ON FUNCTION public.hrx_role() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.hrx_role() FROM anon, PUBLIC;

GRANT EXECUTE ON FUNCTION public.hx_is_hr() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.hx_is_hr() FROM anon, PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_mgr() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.is_mgr() FROM anon, PUBLIC;

COMMIT;
