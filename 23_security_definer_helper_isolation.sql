-- HR Portal: isolate SECURITY DEFINER RLS helpers and harden function resolution.
-- Reviewed against live Supabase PostgreSQL 17.12 catalog and RLS policy definitions.
--
-- No existing function, trigger, policy, table or row is dropped. Existing policy
-- objects are altered in place, preserving roles, commands and policy mode.

BEGIN;

-- Pin all eight Search Path Mutable findings. PUBLIC cannot CREATE in public;
-- pg_temp is intentionally last.
ALTER FUNCTION public.handle_new_user() SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION public.hrx_touch() SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION public.log_candidate_change() SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION public.log_leave_change() SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION public.notify_hr_leave() SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION public.notify_hr_new_leave() SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION public.update_user_role(uuid, text) SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION public.wdays(date, date) SET search_path = pg_catalog, public, pg_temp;

-- This RPC only changes the caller's own phone and birthday. The live catalog
-- confirms table UPDATE and both column UPDATE grants plus a self/HR RLS policy.
ALTER FUNCTION public.update_my_profile(text, date) SECURITY INVOKER;
ALTER FUNCTION public.update_my_profile(text, date) SET search_path = pg_catalog, public, pg_temp;

-- hr_generate_code is only called by hr_assign_code() in the database function
-- graph. hr_assign_code is SECURITY DEFINER/owned by postgres, so its nested
-- call continues to work while direct authenticated invocation is removed.
REVOKE EXECUTE ON FUNCTION public.hr_generate_code(text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hr_generate_code(text, timestamptz) TO service_role;

-- The private schema is not an exposed Data API schema. It needs USAGE for
-- authenticated RLS policy evaluation, not for direct table access.
REVOKE USAGE ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- The existing helper is unused by policies and function bodies. Remove its
-- inherited/direct client EXECUTE before granting private schema USAGE.
REVOKE EXECUTE ON FUNCTION private.is_admin() FROM PUBLIC, anon, authenticated;

-- Private RLS helpers. SECURITY DEFINER stays out of the exposed public API;
-- each function pins an empty path and schema-qualifies all relations/helpers.
CREATE FUNCTION private.hr_is_manager_of(p_employee uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS manager
    JOIN public.profiles AS employee ON employee.dept = manager.dept
    WHERE manager.id = auth.uid()
      AND pg_catalog.lower(COALESCE(manager.role, '')) IN ('manager', ' trưởng phòng', 'truong_phong')
      AND employee.id = p_employee
  );
$function$;

CREATE FUNCTION private.hr_is_manager_of_v2(p_employee uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  WITH RECURSIVE reporting_line(employee_id) AS (
    SELECT p.id FROM public.profiles AS p WHERE p.manager_id = auth.uid()
    UNION
    SELECT child.id
    FROM public.profiles AS child
    JOIN reporting_line AS parent ON child.manager_id = parent.employee_id
  )
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (SELECT 1 FROM reporting_line WHERE employee_id = p_employee);
$function$;

CREATE FUNCTION private.hr_is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles AS p
    WHERE p.id = auth.uid()
      AND pg_catalog.lower(COALESCE(p.role, '')) IN ('hr', 'admin')
  );
$function$;

CREATE FUNCTION private.hr_portal_is_hr()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles AS p
    WHERE p.id = auth.uid()
      AND pg_catalog.lower(COALESCE(p.role, '')) IN ('hr', 'admin')
  );
$function$;

CREATE FUNCTION private.hrx_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT pg_catalog.lower(COALESCE(
    (SELECT p.role FROM public.profiles AS p WHERE p.id = auth.uid()),
    ''
  ));
$function$;

CREATE FUNCTION private.hrx_is_hr()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.hrx_role() = 'hr';
$function$;

CREATE FUNCTION private.hrx_is_mgr()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.hrx_role() IN ('hr', 'manager', 'truong_phong', 'department_manager');
$function$;

CREATE FUNCTION private.hx_is_hr()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles AS p
    WHERE p.id = auth.uid() AND p.role = 'hr'
  );
$function$;

CREATE FUNCTION private.is_hr()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT COALESCE(
    (SELECT p.role FROM public.profiles AS p WHERE p.id = auth.uid()),
    'nv'
  ) = 'hr';
$function$;

CREATE FUNCTION private.is_mgr()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles AS p
    WHERE p.id = auth.uid() AND p.role IN ('hr', 'manager')
  );
$function$;

-- A least-privilege calendar source. HR sees all; managers see their department
-- or reporting line; employees see only their own leave entries.
CREATE FUNCTION private.team_calendar_scoped()
RETURNS TABLE(user_id uuid, name text, from_date date, to_date date, status text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT l.user_id, p.name, l.from_date, l.to_date, l.status
  FROM public.leaves AS l
  JOIN public.profiles AS p ON p.id = l.user_id
  WHERE l.status <> 'Tu'
    AND auth.uid() IS NOT NULL
    AND (
      private.hr_is_staff()
      OR l.user_id = auth.uid()
      OR private.hr_is_manager_of(l.user_id)
      OR private.hr_is_manager_of_v2(l.user_id)
    );
$function$;

-- Policy evaluation needs schema USAGE and helper EXECUTE. anon/PUBLIC receive neither.
GRANT EXECUTE ON FUNCTION private.hr_is_manager_of(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.hr_is_manager_of_v2(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.hr_is_staff() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.hr_portal_is_hr() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.hrx_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.hrx_is_hr() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.hrx_is_mgr() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.hx_is_hr() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_hr() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_mgr() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.team_calendar_scoped() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION private.hr_is_manager_of(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.hr_is_manager_of_v2(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.hr_is_staff() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.hr_portal_is_hr() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.hrx_role() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.hrx_is_hr() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.hrx_is_mgr() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.hx_is_hr() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.is_hr() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.is_mgr() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.team_calendar_scoped() FROM PUBLIC, anon;

-- Retarget every existing policy expression in place. Preserve all policy
-- objects and the rest of each predicate; only helper function resolution moves.
DO $policy_rewrite$
DECLARE
  policy_row record;
  helper_name text;
  pattern text;
  rewritten_using text;
  rewritten_check text;
  statement text;
  changed_count integer := 0;
BEGIN
  FOR policy_row IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE pg_catalog.concat_ws(' ', qual, with_check) ~*
      '(hr_is_manager_of_v2|hr_is_manager_of|hr_is_staff|hr_portal_is_hr|hrx_is_hr|hrx_is_mgr|hrx_role|hx_is_hr|is_hr|is_mgr)\\('
  LOOP
    rewritten_using := policy_row.qual;
    rewritten_check := policy_row.with_check;

    FOREACH helper_name IN ARRAY ARRAY[
      'hr_is_manager_of_v2',
      'hr_is_manager_of',
      'hr_is_staff',
      'hr_portal_is_hr',
      'hrx_is_hr',
      'hrx_is_mgr',
      'hrx_role',
      'hx_is_hr',
      'is_hr',
      'is_mgr'
    ]
    LOOP
      pattern := '(^|[^[:alnum:]_.])(public\\.)?' || helper_name || '\\(';

      IF rewritten_using IS NOT NULL THEN
        rewritten_using := pg_catalog.regexp_replace(
          rewritten_using, pattern, E'\\1private.' || helper_name || '(', 'g'
        );
      END IF;

      IF rewritten_check IS NOT NULL THEN
        rewritten_check := pg_catalog.regexp_replace(
          rewritten_check, pattern, E'\\1private.' || helper_name || '(', 'g'
        );
      END IF;
    END LOOP;

    IF rewritten_using IS DISTINCT FROM policy_row.qual
       OR rewritten_check IS DISTINCT FROM policy_row.with_check THEN
      statement := pg_catalog.format(
        'ALTER POLICY %I ON %I.%I',
        policy_row.policyname, policy_row.schemaname, policy_row.tablename
      );

      IF rewritten_using IS NOT NULL THEN
        statement := statement || pg_catalog.format(' USING (%s)', rewritten_using);
      END IF;

      IF rewritten_check IS NOT NULL THEN
        statement := statement || pg_catalog.format(' WITH CHECK (%s)', rewritten_check);
      END IF;

      EXECUTE statement;
      changed_count := changed_count + 1;
    END IF;
  END LOOP;

  IF changed_count < 150 THEN
    RAISE EXCEPTION 'Expected at least 150 helper-dependent RLS policies to be updated; updated %', changed_count;
  END IF;
END;
$policy_rewrite$;

-- Remove direct public helper RPC execution after policy dependencies move.
-- hr_is_staff remains for the existing SECURITY INVOKER trigger dependency
-- (hx_records_status_guard), while anon/PUBLIC are blocked.
REVOKE EXECUTE ON FUNCTION public.hr_is_manager_of(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hr_is_manager_of(uuid) TO service_role;

REVOKE EXECUTE ON FUNCTION public.hr_is_manager_of_v2(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hr_is_manager_of_v2(uuid) TO service_role;

REVOKE EXECUTE ON FUNCTION public.hr_is_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hr_is_staff() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.hr_portal_is_hr() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hr_portal_is_hr() TO service_role;

REVOKE EXECUTE ON FUNCTION public.hrx_role() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hrx_role() TO service_role;

REVOKE EXECUTE ON FUNCTION public.hrx_is_hr() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hrx_is_hr() TO service_role;

REVOKE EXECUTE ON FUNCTION public.hrx_is_mgr() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hrx_is_mgr() TO service_role;

REVOKE EXECUTE ON FUNCTION public.hx_is_hr() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hx_is_hr() TO service_role;

REVOKE EXECUTE ON FUNCTION public.is_hr() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_hr() TO service_role;

REVOKE EXECUTE ON FUNCTION public.is_mgr() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_mgr() TO service_role;

-- PostgREST wrapper is SECURITY INVOKER; scoped privilege is in private function.
CREATE FUNCTION public.team_calendar_scoped()
RETURNS TABLE(user_id uuid, name text, from_date date, to_date date, status text)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT * FROM private.team_calendar_scoped();
$function$;

GRANT EXECUTE ON FUNCTION public.team_calendar_scoped() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.team_calendar_scoped() FROM PUBLIC, anon;

-- Assertions make the migration fail atomically if a helper ACL or policy
-- reference was not narrowed as designed.
DO $verify$
BEGIN
  IF has_function_privilege('anon', 'public.hr_is_manager_of(uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.hr_is_manager_of(uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.hr_is_manager_of_v2(uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.hr_portal_is_hr()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.hrx_role()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.hrx_is_hr()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.hrx_is_mgr()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.hx_is_hr()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.is_hr()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.is_mgr()', 'EXECUTE') THEN
    RAISE EXCEPTION 'One or more public RLS helper wrappers remain callable by authenticated';
  END IF;

  IF has_function_privilege('anon', 'public.hr_is_staff()', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.hr_is_staff()', 'EXECUTE') THEN
    RAISE EXCEPTION 'hr_is_staff must remain authenticated-callable for the invoker trigger, but not anon';
  END IF;

  IF has_function_privilege('authenticated', 'public.hr_generate_code(text,timestamptz)', 'EXECUTE') THEN
    RAISE EXCEPTION 'hr_generate_code must not be a direct authenticated RPC';
  END IF;

  IF (SELECT prosecdef FROM pg_proc WHERE oid = 'public.update_my_profile(text,date)'::regprocedure) THEN
    RAISE EXCEPTION 'update_my_profile must execute as invoker';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE pg_catalog.concat_ws(' ', qual, with_check) ~*
      '(^|[^[:alnum:]_.])(public\\.)?(hr_is_manager_of_v2|hr_is_manager_of|hr_portal_is_hr|hrx_is_hr|hrx_is_mgr|hrx_role|hx_is_hr|is_hr|is_mgr)\\('
  ) THEN
    RAISE EXCEPTION 'At least one RLS policy still references a public helper wrapper';
  END IF;
END;
$verify$;

COMMIT;
