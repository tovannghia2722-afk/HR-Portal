# SECURITY DEFINER & Function ACL Audit

Audit date: 2026-12-22. Evidence is from read-only PostgreSQL catalog queries on Supabase project `mpbderzyyldygoqlgzxk` and source inspection of the current feature branch. No SQL was executed to change privileges, functions, triggers, or data.

## Executive summary

The current public schema contains 27 SECURITY DEFINER functions in the catalog snapshot. Several have broad default/public execute privileges, and multiple functions use `search_path=public` or have no pinned search_path. These are not all automatically exploitable; each function must be assessed by its body, caller, trigger/RPC role, data returned, and whether it is intentionally public.

Two findings require priority review:

1. **Potential signup role escalation:** `public.handle_new_user()` is a SECURITY DEFINER trigger function on `auth.users`. It inserts a new profile using `COALESCE(NEW.raw_user_meta_data->>'role', 'nv')`. User metadata is user-controlled and must never be trusted for authorization. A user who can create an Auth account and set metadata may attempt to self-provision an HR/admin role. The frontend inspected in this branch uses password sign-in and does not contain a public sign-up form, but that does not prove the Auth endpoint is disabled or that users cannot call it directly. Confirm Auth signup settings and test a fresh account with forged role metadata in an approved non-production project. Do not patch by replacing the existing function without explicit approval; design an additive guard or trusted provisioning flow first.
2. **Potential leave-calendar overexposure:** `public.team_calendar()` is SECURITY DEFINER, has execute ACL for PUBLIC/anon/authenticated in the catalog snapshot, and returns names, leave dates and statuses across users. The frontend explicitly calls this RPC during load. Revoke anon access only after confirming intended anonymous behavior; authenticated access may be required by the current calendar UI. Assess whether all authenticated employees should see all leave types/statuses or whether sensitive leave categories need redaction/scoping.

## Catalog findings

- 27 SECURITY DEFINER functions were returned in the public schema snapshot.
- Default PUBLIC execute is visible in ACLs for numerous functions; PUBLIC inheritance includes anon and authenticated unless separately revoked.
- Several trigger-only functions still have PUBLIC/anon EXECUTE in the current database snapshot: `audit_leaves()`, `check_leave_quota()`, `handle_new_user()`, `hr_sync_employee_code_registry()`, plus trigger functions previously targeted by migration 10. Trigger invocation does not require client EXECUTE privileges, but do not revoke until every direct RPC, policy, and integration dependency is checked.
- `update_user_role(uuid,text)` has no authorization check in its function body and was already targeted for revoke in draft migration 10. Current catalog snapshot still shows PUBLIC/anon/authenticated EXECUTE because migration 10 has not been applied.
- `maintenance_reset(text[])` is SECURITY DEFINER and performs DELETE operations against an allowlist after checking `profiles.id=auth.uid()` and role `hr`. It is currently callable by anon at the ACL layer but its body should reject unauthenticated calls. Migration 10 proposes revoking PUBLIC/anon while retaining authenticated access for the existing HR UI. Test that UI and function authorization before deployment.
- `submit_application(...)` is callable by anon and appears to be a public recruitment intake endpoint guarded by a form key in `app_settings`. Review key entropy, rotation, rate limiting, validation, abuse controls and whether candidate updates can be overwritten by repeated submissions.
- `hr_is_manager_of(uuid)`, `hr_portal_is_hr()`, `hrx_is_hr()`, `hrx_is_mgr()`, `hrx_role()`, `hx_is_hr()`, `is_mgr()` are boolean/role helper functions. Some are likely called by RLS or frontend policies; do not revoke blindly. Pinning search_path and reviewing their exact callers is still required.
- `hr_sync_employee_code_registry()` is attached to an AFTER INSERT/UPDATE trigger on `profiles`; `audit_leaves()` and `check_leave_quota()` are attached to leave triggers. These are trigger entry points, not intended client RPCs.
- `handle_new_user()` is attached to `auth.users` via `on_auth_user_created`. It has no pinned search_path and reads the untrusted `raw_user_meta_data.role` field.

## Trigger dependency snapshot

Public-table trigger dependencies include:
- `candidates`: `log_candidate_change()`
- `leaves`: `audit_leaves()`, `check_leave_quota()`, `notify_hr_leave()`, `log_leave_change()`, `notify_hr_new_leave()`
- `profiles`: `audit_profiles()`, `hr_assign_employee_code()`, `hr_sync_employee_code_registry()`, `prevent_self_role_escalation()`
- `salaries`: `audit_salaries()`
- `doc_records`, `labor_classification`, `pit_filings`, `pit_finalizations`, `pit_profiles`, `si_maternity_claims`, `si_sickness_claims`: `hrx_touch()`
- `auth.users`: `handle_new_user()`

## Safe remediation sequence

1. Verify Auth signup configuration and whether public signup is enabled. If disabled, verify it cannot be bypassed through the Auth API.
2. In a non-production project, attempt account creation with forged `raw_user_meta_data.role='hr'` and `'admin'`; expected: the new profile always receives a least-privilege role, never HR/admin. Capture the exact result before designing the fix.
3. Trace all call sites and policy dependencies for every SECURITY DEFINER function; classify as trigger-only, RLS helper, intended client RPC, public endpoint or unused legacy.
4. For trigger-only functions, revoke client EXECUTE only after confirming no direct callers exist. Trigger execution continues under PostgreSQL trigger semantics, but validate with tests.
5. For functions that remain SECURITY DEFINER, pin a safe search_path (prefer `pg_catalog` plus schema-qualified references; use `pg_temp` only when explicitly required) and schema-qualify every relation/function. Do not use blanket CREATE OR REPLACE or bulk revoke.
6. Restrict leave-calendar output to the minimum necessary fields and audience while preserving the existing UI contract. Consider redacting sensitive leave types and adding manager/HR scoping.
7. Test anon, employee, manager, HR and service-role behavior using real JWT role contexts in a non-production project. Include signup, calendar, approval, leave quota, employee-code assignment, and recruitment intake.
8. Only after tests and owner review, prepare additive privilege changes. No production changes without explicit approval.

## Current branch status

- `10_security_hardening.sql` remains an unexecuted draft; it revokes access from selected functions only.
- `11_contracts_additive_guard.sql` remains an unexecuted draft.
- `08_ops.sql` and `09_approval_hardening.sql` remain quarantined because they contain non-additive operations.
- No production schema, ACL, function, trigger or data changes were performed by this audit.


## Contract RLS command-scope review (2026-12-22)

- A follow-up review found that the first draft's single restrictive `FOR ALL` policy included the contract owner in `USING`. Because DELETE uses `USING` and has no `WITH CHECK`, an employee could potentially delete their own contract even though INSERT/UPDATE were constrained by HR-only `WITH CHECK`.
- The draft was revised to separate SELECT, INSERT, UPDATE and DELETE restrictive policies. Owner access exists only in SELECT; all write commands require the HR predicate.
- Static regression checks were added. They do not execute PostgreSQL or establish effective RLS behavior.
- The revised SQL remains unexecuted and requires non-production JWT role tests, schema confirmation and workflow regression tests before any production approval.


## Trigger-only EXECUTE ACL review (2026-12-22)

- A live `pg_trigger` catalog query confirmed that `audit_leaves()`, `check_leave_quota()`, `hr_sync_employee_code_registry()` and `handle_new_user()` are attached to table/auth triggers and are not intended frontend RPCs.
- The current ACL snapshot shows anon and authenticated EXECUTE for these trigger functions. The draft `10_security_hardening.sql` now revokes client-role EXECUTE for these four in addition to the previously listed trigger-only functions.
- Trigger invocation is distinct from direct RPC execution; validate all relevant INSERT/UPDATE trigger paths in non-production after the ACL change.
- Revoking direct EXECUTE on `handle_new_user()` does **not** resolve the separate trust flaw: the function still copies user-controlled `raw_user_meta_data.role` into the profile. Signup configuration and least-privilege provisioning require a separate fix.
- The revokes remain unexecuted. No production ACL or trigger was changed.
