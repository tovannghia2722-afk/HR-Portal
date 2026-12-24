# SECURITY DEFINER & Function ACL Audit

Audit date: 2026-12-22. Evidence is from read-only PostgreSQL catalog queries on Supabase project `mpbderzyyldygoqlgzxk` and source inspection of the current feature branch. No SQL was executed to change privileges, functions, triggers, or data.

## Executive summary

The current public schema contains 27 SECURITY DEFINER functions in the catalog snapshot. Several have broad default/public execute privileges, and multiple functions use `search_path=public` or have no pinned search_path. These are not all automatically exploitable; each function must be assessed by its body, caller, trigger/RPC role, data returned, and whether it is intentionally public.

Two findings require priority review:

1. **Signup role metadata trust — existing trigger mitigation found:** `public.handle_new_user()` copies `NEW.raw_user_meta_data->>'role'` into `profiles.role`, and user metadata is untrusted. However, the live catalog also contains an enabled `BEFORE INSERT` trigger `trg_force_signup_role` on `profiles`, invoking `force_signup_role()`. Its function sets `NEW.role := 'nv'` whenever `auth.uid()` is null or the caller is not HR/Admin. For the Auth signup trigger path, this appears to override forged role metadata before the profile row is inserted. This materially mitigates the suspected escalation, but still requires a non-production signup test with forged `role='hr'` metadata and a separate HR-created-user test. Do not replace either function without explicit approval.
2. **Authenticated leave-calendar visibility:** `public.team_calendar()` is SECURITY DEFINER and returns employee names, leave dates and statuses across users. The latest live ACL is `postgres`, `authenticated`, and `service_role` only; it is **not executable by PUBLIC or anon**. The frontend calls this RPC, so preserve authenticated access while reviewing whether all authenticated employees need the full returned leave detail and whether sensitive leave categories should be redacted or scoped.

## Catalog findings

- 27 SECURITY DEFINER functions were returned in the public schema snapshot.
- Default PUBLIC execute is visible in ACLs for numerous functions; PUBLIC inheritance includes anon and authenticated unless separately revoked.
- The latest live ACL snapshot shows confirmed trigger-only functions (`audit_leaves()`, `audit_profiles()`, `audit_salaries()`, `check_leave_quota()`, `handle_new_user()`, `hr_sync_employee_code_registry()`, `log_candidate_change()`, `log_leave_change()`, `notify_hr_leave()`, `notify_hr_new_leave()`, and `prevent_self_role_escalation()`) executable only by `postgres` and `service_role`; client roles no longer have direct EXECUTE. Their triggers remain present. Continue testing trigger paths after this ACL state.
- `update_user_role(uuid,text)` has no authorization check in its function body, but the latest live ACL is restricted to `postgres` and `service_role`; it is no longer executable by `PUBLIC`, `anon`, or `authenticated`. Keep it server-only or replace it with a separately authorized administrative RPC if a future feature requires client access.
- `maintenance_reset(text[])` is SECURITY DEFINER and performs DELETE operations against an allowlist after checking `profiles.id=auth.uid()` and role `hr`. The latest live ACL is `postgres`, `authenticated`, and `service_role` only; `PUBLIC` and `anon` no longer have EXECUTE. Preserve the authenticated HR UI dependency and still test the UI plus role check in a non-production environment.
- `submit_application(...)` is callable by anon and appears to be a public recruitment intake endpoint guarded by a form key in `app_settings`. Review key entropy, rotation, rate limiting, validation, abuse controls and whether candidate updates can be overwritten by repeated submissions.
- `hr_is_manager_of(uuid)`, `hr_portal_is_hr()`, `hrx_is_hr()`, `hrx_is_mgr()`, `hrx_role()`, `hx_is_hr()`, `is_mgr()` are boolean/role helper functions. Some are likely called by RLS or frontend policies; do not revoke blindly. Pinning search_path and reviewing their exact callers is still required.
- `hr_sync_employee_code_registry()` is attached to an AFTER INSERT/UPDATE trigger on `profiles`; `audit_leaves()` and `check_leave_quota()` are attached to leave triggers. These are trigger entry points, not intended client RPCs. Their current ACLs deny direct client execution while retaining trigger ownership/service-role execution.
- `handle_new_user()` is attached to `auth.users` via `on_auth_user_created`. It has no pinned search_path and reads untrusted `raw_user_meta_data.role`; the enabled `trg_force_signup_role` BEFORE INSERT trigger appears to force `nv` for signup/non-HR contexts. Verify this with a non-production Auth signup test.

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
- This bullet describes the initial pre-deployment snapshot only. A later live catalog reconciliation below shows that the targeted client EXECUTE revokes are now reflected in the live ACLs; migration history has no recorded entries, so deployment provenance is unknown. No function body or trigger definition was changed by this audit.


## Live catalog reconciliation — 2026-12-22

A subsequent read-only reconciliation of Supabase project `mpbderzyyldygoqlgzxk` (PostgreSQL 17.12, ACTIVE_HEALTHY) corrected stale statements in the initial snapshot:

- `team_calendar()` is executable by `authenticated` and `service_role`, not `PUBLIC` or `anon`. It still returns cross-employee leave dates/statuses and uses `search_path=public`; assess authenticated data minimization separately.
- Trigger-only function ACLs currently show only `postgres` and `service_role`; `update_user_role(uuid,text)` is also restricted to those roles.
- `maintenance_reset(text[])` is executable by `authenticated` and `service_role`, not `PUBLIC` or `anon`.
- `handle_new_user()` is no longer directly callable by client roles. Its body still copies `NEW.raw_user_meta_data->>'role'`, but the enabled `trg_force_signup_role` BEFORE INSERT trigger calls `force_signup_role()`, which sets the role to `nv` when `auth.uid()` is null or the caller is not HR/Admin. This appears to mitigate forged Auth signup roles; verify with a non-production signup test. `handle_new_user()` has no pinned search_path, although it schema-qualifies its table references.
- The live database contains `hx_approval_submit(text,text,numeric,text)` and `hx_approval_decide(bigint,boolean,text)`, both SECURITY DEFINER with empty search_path and authenticated/service_role EXECUTE only. Restrictive HR-only INSERT/UPDATE policies are also present on `appr_flows`; see `APPROVAL_RPC_ADDITIVE_REVIEW.md` for remaining caveats.
- Restrictive anon-deny and authenticated owner-read/HR-write policies are present on `contracts`; the old permissive policies remain but are constrained by restrictive policies.
- `work_shifts` now has authenticated read and HR/Admin management policies. The eight tables with RLS enabled and zero policies are `app_settings`, `hr_code_counters`, `password_otps`, `ws_cleanup_log`, `ws_comments`, `ws_events`, `ws_members`, and `ws_notifs`.
- Supabase migration history returned no recorded migrations. The live catalog proves the current object state, but does not establish which deployment path or operator applied it.

No writes were performed during this reconciliation. No employee rows or personal record values were read.


## Public RPC review — `submit_application`

The live catalog contains `public.submit_application(text,text,text,text,text,text,jsonb)`:

- SECURITY DEFINER, owner `postgres`, search_path `public`.
- EXECUTE is available to `anon`, `authenticated`, and `service_role`; this appears intentional for a public recruitment application form.
- The function checks a `form_key` in `public.app_settings` before inserting/updating a candidate. The key exists; only its length (16 characters) was inspected, never its value.
- `app_settings` has RLS enabled and no policies, so the public client cannot read the key directly through ordinary PostgREST access.
- The function body has no visible rate-limit or CAPTCHA check. It can update a non-hired candidate row matched by email if a caller has the key.
- The current `index.html` repository source does not call this RPC. An external form or integration may use it; that consumer has not been identified.

Do not revoke anon EXECUTE until the owner confirms whether the public recruitment form is active. Before keeping it public, validate that the key is cryptographically random, add rate limiting/CAPTCHA at the public edge, and test duplicate-email behavior. No key value or candidate row data was read.


## RPC helper ACL follow-up — 2026-12-24

A fresh read-only production catalog/advisor review was performed after Task Center Phase 12:

- Supabase Security Advisor reports 9 SECURITY DEFINER routines callable by `anon`, 21 callable by `authenticated`, and 8 functions with mutable/unpinned `search_path`. These are separate lint groups and some functions overlap between the first two groups.
- The nine anonymous-callable routines comprise eight role/manager helper functions and the public recruitment intake RPC `submit_application(...)`.
- The eight helper routines are `hr_is_manager_of(uuid)`, `hr_is_staff()`, `hr_portal_is_hr()`, `hrx_is_hr()`, `hrx_is_mgr()`, `hrx_role()`, `hx_is_hr()` and `is_mgr()`. The live ACL snapshot showed EXECUTE granted to PUBLIC, anon, authenticated and service_role for each.
- A live `pg_policies` scan confirmed that policies referencing these helpers target only the `authenticated` role; none of the inspected policies targets anon/public. The application does not directly call these helpers as frontend RPCs; it relies on them through RLS policies and nested helper calls.
- Added `22_rpc_helper_anon_acl_guard.sql` as a narrowly scoped ACL migration. It explicitly preserves EXECUTE for authenticated and service_role, then revokes anon and PUBLIC for the eight helper functions. It does not change function bodies, signatures, RLS policies, triggers, tables or rows.
- `submit_application(...)` is intentionally excluded: it is the only current anonymous recruitment intake endpoint identified in this group. The current repository frontend does not call it, and its external consumer is still unknown. Its lack of visible rate-limit/CAPTCHA protection remains a separate follow-up; do not revoke its anonymous access until the public recruitment integration is identified.
- The live `maintenance_reset(text[])` RPC remains authenticated-callable but checks for the HR role server-side. Its current UI requires backup acknowledgement and the exact word RESET; the SQL function also has a fixed table allow-list. It is a high-impact operation and needs dedicated HR-role testing, but it was not changed by this ACL-only migration.
- `team_calendar()` is used by the current frontend and remains authenticated-callable. It returns names, leave dates and statuses across employees; audience minimization/redaction needs a separate UI-contract review.
- Employee-code RPCs and approval/status/signature RPCs are used by the frontend and retain their own authorization checks. They were deliberately left unchanged.
- The eight mutable/unpinned search-path findings are a separate function-definition review. This ACL-only migration does not claim to resolve them. Leaked-password protection is also still disabled in Supabase Auth settings.

**Deployment status:** the migration is committed for review/CI only and has not been applied to Supabase production. No production ACL, schema, policy, function-body, trigger or data changes were made during this follow-up.


## SECURITY DEFINER helper isolation — 2026-12-24

A further catalog, function-body, trigger, privilege and policy dependency audit was completed:

- Pinned all eight Search Path Mutable findings to \`pg_catalog, public, pg_temp\`. The live schema ACL confirms anon, authenticated, service_role and PUBLIC cannot CREATE objects in \`public\`; \`pg_temp\` is explicitly last.
- Added ten private SECURITY DEFINER role/manager helpers and a scoped calendar source in the non-exposed \`private\` schema. Rewrote 166 existing RLS policy expressions in place to use these helpers, preserving every policy object, role, command and surrounding predicate.
- The old public helper function objects remain in place. Direct API execution was revoked where no client dependency remains. \`hr_is_staff()\` remains available to authenticated because the existing SECURITY INVOKER trigger \`hx_records_status_guard\` calls it during row writes; anon/PUBLIC access is denied.
- \`hr_generate_code(...)\` is no longer directly callable by authenticated users. The only database-function caller is \`hr_assign_code(...)\`, whose SECURITY DEFINER owner continues to call the internal generator.
- \`update_my_profile(...)\` is now SECURITY INVOKER. Existing self/HR RLS policy and table/column UPDATE privileges were verified before changing it.
- Replaced the all-team \`team_calendar()\` frontend source with \`team_calendar_scoped()\`, which returns all leave dates only to HR/admin; a manager receives department/reporting-line rows, and an employee receives only their own rows. The public wrapper is SECURITY INVOKER and delegates to the private scoped function.
- The legacy \`team_calendar()\` remains callable temporarily so the live app continues working until the scoped frontend deploy succeeds. Migration 24 revokes old client EXECUTE only after Pages deployment.
- Revoked authenticated execution from unused \`private.is_admin()\` before granting private schema USAGE for RLS policy evaluation; the Task Center queue worker functions remain uncallable by API roles.
- The remaining authenticated SECURITY DEFINER business RPCs were reviewed and kept only where their body checks HR/admin, requester, current approver or record ownership. The public recruitment intake RPC remains intentionally public pending a separate rate-limit/CAPTCHA design.
- Supabase organization plan is Free. Supabase documents leaked-password protection as Pro Plan and above; no paid upgrade was made and no Auth setting was changed. This feature remains blocked by the current subscription tier.

**Deployment note:** migration 23 is independent of the frontend deployment; migration 24 must be applied only after the scoped frontend Pages workflow succeeds.


## Follow-up — `hr_is_staff()` converted to SECURITY INVOKER (2026-12-24)

- A dependency review confirmed the only invoker-trigger use is `hx_records_status_guard()`; authenticated callers have SELECT privilege on `profiles` and a self-row SELECT policy, so the helper can read only the caller's own role when invoked by that trigger.
- Three other function-body callers (`force_signup_role()`, `hx_set_status()`, and `prevent_self_role_escalation()`) are SECURITY DEFINER and continue to invoke the helper in their trusted owner context.
- Migration `25_hr_is_staff_invoker_guard.sql` changes the public helper to SECURITY INVOKER, pins its search_path, keeps authenticated/service_role EXECUTE for the trigger path and revokes anon/PUBLIC.
- This removes the remaining helper-only authenticated SECURITY DEFINER warning without weakening role checks or changing the existing trigger object.
