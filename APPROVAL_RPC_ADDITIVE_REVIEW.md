# Approval RPC additive deployment review

> The first section below records the initial pre-deployment catalog snapshot. The later **Post-deployment catalog reconciliation** section supersedes its statements about RPC absence and policy installation.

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


## Post-deployment catalog reconciliation — 2026-12-22

A later read-only pass found that the live database now contains both RPC signatures and the restrictive policies described above:

- `hx_approval_submit(text,text,numeric,text)` and `hx_approval_decide(bigint,boolean,text)` exist; both are SECURITY DEFINER, use an empty search_path, and are executable by authenticated/service_role only.
- `appr_flows_submit_hr_guard_20261222` and `appr_flows_update_hr_guard_20261222` are present as RESTRICTIVE HR-only INSERT/UPDATE guards.
- The old permissive UPDATE policy with `WITH CHECK true` remains. The restrictive guard is what prevents non-HR direct writes; do not remove or loosen it without a replacement.
- No INSERT trigger or `hx_guard_appr_flow_insert()` function exists in the live catalog. The submit RPC itself builds the manager/HR chain from `profiles`; HR direct inserts remain governed by HR RLS permissions.
- The current `appr_flows_read` policy still calls `jsonb_array_elements(steps)` without guarding the JSON type. A malformed value could break SELECT; this needs a compatibility-safe `ALTER POLICY` draft and regression test.
- `hx_approval_decide` allows HR to act on the current pending step even when the HR user is not the step's named approver. This is an HR override path; decide whether override actions should require a note/reason and test it explicitly.
- The table currently has zero approval rows. No request was created, and no runtime, concurrency or browser E2E test was performed.

The live catalog matches the intended RPC/policy state, but Supabase migration history returned no recorded migrations. This review does not infer who applied the changes or by which mechanism.
