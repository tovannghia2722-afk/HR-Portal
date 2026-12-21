# HR Portal — Migration Safety Audit

Audit date: 2026-12-22
Branch: hardening/approval-flow-2026-12-21
Scope: read-only review of the pending approval/security SQL changes. No SQL was executed against Supabase by this audit.

## Result

**Deployment gate: BLOCKED under the strict additive-only requirement.** Do not apply migration 09 or merge the current security PR until the owner explicitly approves a compatible design or a non-destructive replacement plan is proven.

## Findings

### 08_ops.sql
The historical setup script contains DROP POLICY statements and CREATE OR REPLACE function definitions. Its original header suggested running it in the Supabase SQL Editor; that instruction is now superseded by an explicit **SAFETY-STATUS: BLOCKED — DO NOT APPLY AS WRITTEN** marker. Do not run this script until its object replacements are redesigned or explicitly approved.

## 09_approval_hardening.sql
The migration currently contains:
- DROP POLICY for appr_flows_read, appr_flows_insert, appr_flows_update and appr_flows_update_guard.
- DROP TRIGGER for hx_guard_appr_flow_insert.
- CREATE OR REPLACE FUNCTION for hx_guard_appr_flow_insert, hx_approval_submit and hx_approval_decide.

These statements replace or overwrite existing database objects. They do not directly delete employee rows or tables, but they conflict with the owner's stricter instruction not to delete or replace existing objects. Therefore this migration is not additive-only and must not be applied as written. Its header now marks it **SAFETY-STATUS: BLOCKED — DO NOT APPLY**; it is retained only for review.

### 10_security_hardening.sql
The inspected file contains REVOKE statements and no DROP, DELETE, TRUNCATE or ALTER ... DROP statements. Privilege changes still affect application behavior and require exact signature/ACL verification and role tests before deployment. It is not approved for production merely because it contains no object-drop statement.

### 08_ops.sql
This file is a setup/operations SQL source, not proof of a safe deployable migration. Its complete DDL and dependency impact must be reviewed before any execution. Do not run it as a substitute for a reviewed migration.

## New automated safeguards added

- `scripts/check-additive-migrations.cjs` rejects destructive or replacement SQL in deployable hardening migrations. The known non-additive setup script (08) and approval draft (09) are explicitly quarantined and cannot be mistaken for approved migrations. The gate also scans 10_security_hardening.sql for destructive/replacement SQL.
- `scripts/legacy-route-contract.json` records the existing 55 route IDs and 42 dynamic view IDs. `scripts/check-legacy-routes.cjs` fails CI if any of those identifiers disappear or are renamed.
- Both safeguards are wired into `.github/workflows/validate.yml`.

## Additional read-only finding: contracts access

A read-only query of `pg_policies` found `public.contracts` has a permissive `ALL` policy named `Allow all access to contracts`, role `public`, with `USING (true)`. PostgreSQL permissive policies combine with OR; narrower owner/HR policies do not neutralize this policy. Treat this as a serious access-control issue requiring prompt validation.

A draft `11_contracts_additive_guard.sql` now adds two uniquely named `AS RESTRICTIVE` policies, leaving every existing policy untouched. One denies the `anon` role explicitly without evaluating a profile subquery; the other constrains `authenticated` users. Intended behavior: authenticated employees read their own contracts; HR reads/manages all; anonymous access is denied; writes are HR-only. It has **not** been applied. Validate the policy with anon, employee, HR and admin identities in an approved non-production environment before requesting production approval. The draft is included in the additive-only CI scan and has static assertions.

The same inspection found overlapping contract policies and SECURITY DEFINER HR helper functions using `search_path=public`; function definitions and execute grants need a separate least-privilege review. No broad revoke or function replacement was performed.

## Safe next steps

1. Keep the current branch and draft PR; do not merge or deploy.
2. Preserve all existing policy, trigger and function objects. Prefer separately named, versioned additions where PostgreSQL policy semantics and existing permissive policies allow it.
3. Where an existing unsafe policy cannot be neutralized without replacing it, document the residual risk and request explicit owner approval. Do not claim the risk is fixed.
4. Review RPC behavior, frontend dependencies, function ACLs and all RLS policies using a non-production environment approved by the owner.
5. Add automated migration checks that reject DROP, DELETE, TRUNCATE, ALTER ... DROP and unapproved object replacement in new migrations.
6. Require regression tests proving legacy routes, RPC signatures, policies, triggers, exports and data remain available.

## Scope limitations

This is a source-level audit of the identified SQL files, not a PostgreSQL execution test, not a full audit of every SQL file in the repository, and not a claim that the production database is secure or insecure. Supabase production schema/data were not modified.
