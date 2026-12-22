# Approval RPC additive deployment review

Date: 2026-12-22. Evidence was collected through read-only Supabase catalog queries and repository source inspection.

## Confirmed live mismatch

- The current frontend calls `public.hx_approval_submit(text,text,numeric,text)` and `public.hx_approval_decide(bigint,boolean,text)`.
- The live database catalog returned neither function signature.
- `public.appr_flows` has RLS enabled and authenticated INSERT/UPDATE table grants.
- The live permissive `appr_flows_update` policy permits HR or a current-step approver in `USING`, but its `WITH CHECK` is `true`. This means an approver who can update a row can potentially rewrite the JSON chain or status beyond their assigned decision.
- The live table owner is `postgres` and has BYPASSRLS. A SECURITY DEFINER function owned by postgres can perform validated writes while restrictive policies block direct client writes.

## Proposed additive remediation

`13_approval_rpcs_additive.sql`:

1. Creates the two exact RPC signatures already called by the frontend. It uses `CREATE FUNCTION`, not `CREATE OR REPLACE`; if either signature appears before deployment, stop and reconcile rather than overwrite it.
2. Pins an empty `search_path`, schema-qualifies application objects, checks `auth.uid()`, validates request content and rebuilds the two-level manager chain from trusted `profiles.manager_id` data.
3. Selects the first active HR approver using the same alphabetical ordering as the frontend's profile list.
4. Locks the approval row with `FOR UPDATE` before deciding, prevents requester self-approval, checks the current step's approver, requires a rejection reason and updates the approval atomically.
5. Revokes default PUBLIC/anon EXECUTE and grants the two RPCs to authenticated.
6. Adds restrictive HR-only direct INSERT/UPDATE policies. Non-HR employees submit and decide through the validated SECURITY DEFINER RPCs; the RPC owner bypasses RLS as verified from the live table-owner catalog.

## Important pre-deployment checks

- The exact live profile role/status values and manager chain behavior must be tested with synthetic accounts.
- Confirm whether multiple HR profiles and inactive HR profiles behave identically to the UI.
- Confirm the existing `appr_flows` SELECT policy and data shape; malformed JSON arrays may still cause errors in the existing policy and require a separate compatibility-safe remediation.
- Test requester, first-level manager, second-level manager, HR, admin, unrelated employee, anonymous and service-role contexts.
- Test concurrent decisions, duplicate clicks, rejection notes, HR override behavior and existing approval list rendering.
- Confirm no other trusted integration performs direct non-HR INSERT/UPDATE on `appr_flows`.
- The SQL has not been run on production or staging. Static tests are not live database integration tests.
