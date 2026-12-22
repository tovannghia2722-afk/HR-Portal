# Live RLS catalog audit

Audit date: 2026-12-22. Source: read-only catalog queries and Supabase Security Issues. No database writes, migrations, policy changes, or employee-row reads were performed.

## Table-level baseline

- Public schema: 115 base tables.
- RLS enabled: 115.
- RLS disabled: 0.
- RLS-enabled tables with zero policies: 9.

The nine zero-policy tables are:

| Table | Initial handling |
|---|---|
| `app_settings` | Treat as server/configuration-sensitive; inspect Edge/RPC access before adding client policy. |
| `hr_code_counters` | Keep server/RPC-only unless an authenticated UI dependency is proven. |
| `password_otps` | Keep server/auth-flow-only; never add broad client access. |
| `work_shifts` | Frontend directly selects this table for shift definitions; it currently has no RLS policies; add authenticated read and HR/Admin management policies in the separate unexecuted draft `12_work_shifts_rls.sql`. |
| `ws_cleanup_log` | Operational log; no client policy proposed. |
| `ws_comments` | HR-Social/workspace area; inspect connector and application dependencies before policy design. |
| `ws_events` | HR-Social/workspace area; inspect connector and application dependencies before policy design. |
| `ws_members` | HR-Social/workspace area; inspect connector and application dependencies before policy design. |
| `ws_notifs` | HR-Social/workspace area; inspect connector and application dependencies before policy design. |

All nine tables have RLS enabled. Zero policies therefore means default-deny for roles subject to RLS, not that the tables are publicly readable. Table grants exist for `anon` SELECT and authenticated CRUD on `work_shifts`, but the absence of policies prevents ordinary client access.

## Work-shifts evidence and proposed policy

- `public.work_shifts` has RLS enabled and no policies.
- The authenticated role has SELECT/INSERT/UPDATE/DELETE table privileges; anon has SELECT privilege.
- The frontend directly includes `sb.from("work_shifts").select("*")` and registers a CRUD module with `tb:"work_shifts"`.
- Existing `public.hr_is_staff()` returns true for profiles with role `hr` or `admin`.
- The proposed draft allows authenticated users to read shift definitions and HR/Admin to manage them. No anon policy is added, so anon remains denied by RLS.
- The draft has not been applied. Confirm the desired visibility and test employee/manager/HR/admin behavior in non-production before deployment.

## Other high-priority findings

### Contracts

The live catalog still contains the broad permissive `Allow all access to contracts` policy targeted to `public`, command `ALL`, with `USING (true)`. The new command-specific restrictive policy draft is in PR #3/main but has not been applied to Supabase. Until tested and applied, the live contract risk remains.

### Approval flows

The live `appr_flows_update` policy is permissive for authenticated users, permits HR or a current-step approver in `USING`, and has `WITH CHECK (true)`. This allows an authorized current-step approver to submit a modified row that may rewrite later steps or approval state through direct table updates. The frontend now calls `hx_approval_submit` and `hx_approval_decide`, but read-only catalog inspection found neither function installed in the live database. The hardened SQL drafts remain unexecuted. Do not merge or deploy a partial approval migration; it must be designed and tested as one compatible unit.

### SECURITY DEFINER functions and Auth

Supabase Security Issues reports:
- 22 SECURITY DEFINER functions executable by anon.
- 28 SECURITY DEFINER functions executable by authenticated.
- Leaked-password protection is disabled.

The live catalog confirms `public.update_user_role(uuid,text)` is SECURITY DEFINER, callable by anon and authenticated, and its body updates `profiles.role` for the supplied user ID without an authorization check. The current frontend source does not call this RPC. Draft `10_security_hardening.sql` revokes client execution, but it remains unapplied.

`handle_new_user()` is a SECURITY DEFINER trigger function on `auth.users`; its current body trusts `raw_user_meta_data.role` when inserting a profile. Direct client EXECUTE is present in the catalog. Revoking client EXECUTE does not fix forged signup metadata: Auth signup settings and least-privilege profile provisioning still need a separate verified remediation.

`team_calendar()` currently denies anon EXECUTE but allows authenticated EXECUTE and uses `search_path=public`. The current frontend calls it. Preserve the UI contract while reviewing returned leave details and function search-path safety.

## Scope and limitations

- Catalog results are a point-in-time snapshot and may change after this audit.
- The audit did not inspect employee records or expose personal information.
- Static source tests do not establish live RLS behavior.
- No production or staging database change was made.
- All proposed SQL must be validated against real JWT role contexts in non-production before approval.
