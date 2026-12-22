# Contract RLS command-scope review

Date: 2026-12-22

## Why the draft was revised

The earlier additive draft used one restrictive `FOR ALL` policy whose `USING` expression allowed either the contract owner or HR. Although its `WITH CHECK` clause limited inserts/updates to HR, PostgreSQL does not apply `WITH CHECK` to DELETE. Consequently, the owner branch in `USING` could still allow an employee to delete their own contract.

## Revised intended access matrix

| Database role | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| anon | Deny | Deny | Deny | Deny |
| authenticated employee | Own contract only | Deny | Deny | Deny |
| authenticated HR | All contracts | Allow | Allow | Allow |

The revised `11_contracts_additive_guard.sql` uses separate uniquely named RESTRICTIVE policies for SELECT, INSERT, UPDATE and DELETE. The anonymous policy denies all commands. This is designed to constrain the previously observed broad permissive policy without dropping or replacing it.

## Important limits

- This is a proposed policy design, not proof of effective access in the live database.
- PostgreSQL restrictive policies are combined with permissive policies; the table still needs an applicable permissive policy for the target role and command.
- The SQL assumes the observed `contracts.user_id` owner column and `profiles.id/auth.uid()` identity relationship. Reconfirm both against the live catalog before execution.
- The HR role predicate currently matches `profiles.role = 'hr'` case-insensitively. Confirm whether the production role taxonomy includes additional authorized HR administrator roles.
- Existing views, RPCs, storage objects, service-role integrations and frontend contract workflows require separate tests.
- The SQL has not been run against production or staging. No data or database object has been changed.

## Required non-production tests before any deployment

1. Anonymous SELECT/INSERT/UPDATE/DELETE are denied.
2. Employee A can SELECT only Employee A's contract.
3. Employee A cannot INSERT, UPDATE or DELETE any contract, including their own.
4. Employee B cannot read Employee A's contract.
5. HR can read and manage contracts across employees.
6. Non-HR manager, admin and service-role behavior is explicitly verified against the actual role model rather than assumed.
7. Existing contract screens, addenda, files, approvals and exports continue to work.
8. Confirm there are no policy recursion errors or unexpected policy interactions.

## Regression protection

`scripts/check-contract-rls.cjs` statically verifies command separation and specifically rejects owner-based DELETE access in the proposed restrictive policy. It does not execute SQL and is not a substitute for JWT/RLS integration tests.
