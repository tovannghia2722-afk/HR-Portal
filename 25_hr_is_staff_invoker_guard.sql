-- HR Portal: make the remaining HR-role helper SECURITY INVOKER.
-- The RLS policies already use private.hr_is_staff(). The only invoker trigger
-- dependency is hx_records_status_guard(), and authenticated can read its own
-- profile under profiles_read_self_hr_manager. SECURITY DEFINER callers retain
-- their own postgres execution context when invoking this SECURITY INVOKER helper.

BEGIN;

ALTER FUNCTION public.hr_is_staff() SECURITY INVOKER;
ALTER FUNCTION public.hr_is_staff() SET search_path = pg_catalog, public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.hr_is_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hr_is_staff() TO authenticated, service_role;

DO $verify$
BEGIN
  IF (SELECT prosecdef FROM pg_proc WHERE oid='public.hr_is_staff()'::regprocedure) THEN
    RAISE EXCEPTION 'hr_is_staff must execute as invoker';
  END IF;
  IF has_function_privilege('anon','public.hr_is_staff()','EXECUTE') THEN
    RAISE EXCEPTION 'anon must not call hr_is_staff';
  END IF;
  IF NOT has_function_privilege('authenticated','public.hr_is_staff()','EXECUTE') THEN
    RAISE EXCEPTION 'authenticated must retain hr_is_staff for the invoker trigger';
  END IF;
END;
$verify$;

COMMIT;
