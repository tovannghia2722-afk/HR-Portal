# Live RLS catalog audit

Audit date: 2026-12-22. Source: read-only catalog queries and Supabase Security Issues. No database writes, migrations, policy changes, or employee-row reads were performed.

## Table-level baseline

- Public schema: 115 base tables.
- RLS enabled: 115.
- RLS disabled: 0.
- RLS-enabled tables with zero policies: 8.

The eight zero-policy tables are:

| Table | Initial handling |
|---|---|
| `app_settings` | Treat as server/configuration-sensitive; inspect Edge/RPC access before adding client policy. |
| `hr_code_counters` | Keep server/RPC-only unless an authenticated UI dependency is proven. |
| `password_otps` | Keep server/auth-flow-only; never add broad client access. |
| `ws_cleanup_log` | Operational log; no client policy proposed. |
| `ws_comments` | HR-Social/workspace area; inspect connector and application dependencies before policy design. |
| `ws_events` | HR-Social/workspace area; inspect connector and application dependencies before policy design. |
| `ws_members` | HR-Social/workspace area; inspect connector and application dependencies before policy design. |
| `ws_notifs` | HR-Social/workspace area; inspect connector and application dependencies before policy design. |

All eight tables have RLS enabled. Zero policies therefore means default-deny for roles subject to RLS, not that the tables are publicly readable. `work_shifts` now has authenticated read and HR/Admin management policies.

## Work-shifts evidence and proposed policy

- `public.work_shifts` has RLS enabled with `work_shifts_read_authenticated_20261222` (`SELECT` to authenticated, `USING true`) and `work_shifts_hr_manage_20261222` (`ALL` to authenticated, `hr_is_staff()` for USING/WITH CHECK).
- The frontend directly selects this table for shift definitions and registers a CRUD module.
- Current policy state allows all authenticated users to read shift definitions; only HR/Admin can manage them. No anon policy is present.
- Verify employee/manager/HR/admin behavior in non-production; catalog presence alone does not prove UI behavior.

## Other high-priority findings

### Contracts

The live catalog still contains the legacy broad permissive `Allow all access to contracts` policy targeted to `public`, command `ALL`, with `USING (true)`. However, restrictive policies are now present: deny all anon commands, allow authenticated SELECT only for the owner or HR, and require HR for authenticated INSERT/UPDATE/DELETE. The old permissive policies remain but are constrained by the restrictive policies. Runtime JWT tests are still required.

### Approval flows

The live permissive `appr_flows_update` policy still permits HR or a current-step approver in `USING`, with `WITH CHECK true`. A restrictive HR-only UPDATE guard is now present and prevents non-HR direct updates. A restrictive HR-only INSERT guard is also present. Both RPCs, `hx_approval_submit(text,text,numeric,text)` and `hx_approval_decide(bigint,boolean,text)`, are installed with empty search_path and authenticated/service_role EXECUTE only. No approval rows currently exist, so runtime decision, concurrency and UI tests remain unverified. The SELECT policy still calls `jsonb_array_elements(steps)` without checking JSON type; malformed JSON could make reads fail and needs a compatibility-safe policy update.

### SECURITY DEFINER functions and Auth

Supabase Security Issues latest snapshot reports:
- 9 SECURITY DEFINER functions executable by anon.
- 18 SECURITY DEFINER functions executable by authenticated.
- Leaked-password protection is disabled.
- 8 tables have RLS enabled but no policies.
- 8 functions have mutable search_path; 146 multiple-permissive-policy findings are reported.

The live catalog confirms `public.update_user_role(uuid,text)` is SECURITY DEFINER and its body updates `profiles.role` for the supplied user ID without an authorization check. Its current ACL is restricted to `postgres` and `service_role`; it is no longer callable by anon/authenticated. Keep it server-only and do not re-grant client EXECUTE.

`handle_new_user()` is a SECURITY DEFINER trigger function on `auth.users`; its body copies `raw_user_meta_data.role`, but the live catalog also has an enabled `trg_force_signup_role` BEFORE INSERT trigger on `profiles`. Its `force_signup_role()` function sets role to `nv` when `auth.uid()` is null or caller is not HR/Admin. This appears to mitigate forged signup metadata. The function's ACL is restricted to postgres/service_role. Verify with a non-production signup test; direct EXECUTE revocation alone is not the mitigation.

`team_calendar()` currently denies PUBLIC/anon EXECUTE but allows authenticated/service_role EXECUTE and uses `search_path=public`. The current frontend calls it. Preserve the UI contract while reviewing returned leave details and function search-path safety.

## Scope and limitations

- Catalog results are a point-in-time snapshot and may change after this audit.
- The audit did not inspect employee records or expose personal information.
- Static source tests do not establish live RLS behavior.
- No production or staging database change was made.
- All proposed SQL must be validated against real JWT role contexts in non-production before approval.


## Live reconciliation — 2026-12-22 (second read-only pass)

- Live approval RPCs `hx_approval_submit` and `hx_approval_decide` are present. Their ACLs permit authenticated/service_role only; both are SECURITY DEFINER with an empty search_path.
- Live restrictive approval policies are present: HR-only INSERT and UPDATE guards. The permissive legacy UPDATE policy with `WITH CHECK true` remains, but the restrictive guard blocks non-HR direct writes.
- `appr_flows` currently contains zero rows. No synthetic approval was inserted, so decision and concurrency behavior remain untested.
- The approval SELECT policy is still the original expression using `jsonb_array_elements(steps)` without a JSON-array type guard. This is a remaining compatibility issue for malformed rows.
- Live contract restrictive policies and the work-shifts policies are present, matching the intended draft behavior.
- Trigger-only ACLs and the legacy role RPC are restricted to postgres/service_role; maintenance reset and team calendar remain authenticated/service_role only. The enabled `trg_force_signup_role` trigger appears to neutralize user-supplied signup roles by forcing `nv` outside HR-authenticated inserts.
- The latest Security Issues snapshot is a point-in-time advisory result. Migration history returned no recorded migrations; catalog state does not identify who applied a change or by which route.
- No writes were performed during this reconciliation; no employee records or personal values were read.


## Public recruitment RPC note — 2026-12-22

`submit_application(...)` is a SECURITY DEFINER RPC executable by anon/authenticated/service_role. It checks a `form_key` stored in `app_settings` (RLS enabled, zero policies), then inserts or updates candidates by email. The key exists and is 16 characters long; its value was not read. The function body contains no visible rate-limit/CAPTCHA check, and the current `index.html` does not call it. Confirm the external consumer and key entropy before deciding whether anon access should remain. Do not revoke blindly because it may back a public recruitment form.
