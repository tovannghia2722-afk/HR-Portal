# Profile update authorization review

Date: 2026-12-22. Evidence: read-only Supabase catalog/function inspection and frontend source review. No employee rows were read.

## Confirmed current behavior

- `profiles_update_self_or_hr` is a PERMISSIVE UPDATE policy for authenticated users with `USING (id = auth.uid() OR hr_is_staff())` and the same `WITH CHECK`.
- Authenticated has table UPDATE privileges. RLS limits rows, not columns, so a non-HR user can directly update every column on their own profile row.
- The existing `prevent_self_role_escalation()` BEFORE UPDATE trigger blocks self-changing `role`, but does not protect other HR-controlled fields such as department, position, manager, employment status, dates, branch, employee code or exit details.
- The employee self-profile screen calls `update_my_profile(p_phone,p_birthday)`. The live function is SECURITY DEFINER, owned by postgres (same as the profiles table owner, BYPASSRLS), and its body updates only `phone` and `birthday` where `id=auth.uid()`.
- HR employee edit, HR import and onboarding paths use direct `profiles.update(...)`; the employee editor UI is only rendered when `hr()` is true.

## Proposed narrow guard

`15_profiles_update_hr_guard.sql` adds one RESTRICTIVE UPDATE policy for authenticated users requiring `public.hr_is_staff()` in both USING and WITH CHECK.

- Existing permissive policies remain unchanged.
- Direct PostgREST UPDATE is HR-only.
- Employee self-service remains through the existing narrow SECURITY DEFINER RPC, which bypasses RLS as the postgres table owner and only updates phone/birthday.
- HR direct profile edits remain available.
- No frontend source or database data is changed by this PR.

## Required non-production tests

1. An employee direct UPDATE of their own `dept`, `pos`, `manager_id`, `status`, `start_date`, `employee_code`, `role`, `branch`, `exit_date` or `exit_reason` must be denied.
2. An employee direct UPDATE of their own phone/birthday must also be denied; the UI must use `update_my_profile`.
3. `update_my_profile` updates only the caller's own phone/birthday.
4. An employee cannot use the RPC to change another user's row.
5. HR can update own and other employee profiles through the existing editor/import/onboarding flows.
6. service_role provisioning and audit trigger behavior remain unchanged.
7. Anonymous access remains denied.

The SQL is a draft and has not been executed against Supabase. Catalog evidence does not replace JWT-context integration tests.
