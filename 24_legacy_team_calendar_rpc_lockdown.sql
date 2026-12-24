-- HR Portal: retire direct authenticated access to the legacy all-team calendar RPC.
-- The frontend now uses team_calendar_scoped(), which returns only HR-wide,
-- manager-scope, or self leave entries. Keep the old function object.
BEGIN;
REVOKE EXECUTE ON FUNCTION public.team_calendar() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.team_calendar() TO service_role;
COMMIT;

DO $verify$
BEGIN
  IF has_function_privilege('authenticated', 'public.team_calendar()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Legacy team_calendar remains callable by authenticated';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.team_calendar_scoped()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Scoped team_calendar RPC is not callable by authenticated';
  END IF;
END;
$verify$;
