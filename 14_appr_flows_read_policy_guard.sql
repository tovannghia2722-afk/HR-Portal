-- LƯU Ý: theo PROJECT_CONTEXT.md, nội dung này ĐÃ chạy trên Supabase. KHÔNG chạy lại.
-- 14_appr_flows_read_policy_guard.sql
-- SAFETY-STATUS: BLOCKED — DO NOT APPLY without owner approval and non-production JWT tests.
-- Narrow, in-place hardening of the existing SELECT policy.
-- The live policy calls jsonb_array_elements(steps) without checking the JSON type.
-- CASE ensures that only JSON arrays are expanded; malformed/non-array values deny
-- approver-based visibility instead of raising an exception during SELECT.
--
-- This migration changes one existing policy expression with ALTER POLICY.
-- It does not drop/recreate the policy or change its role/command/other policies.
-- Draft only: validate in a non-production project before any production execution.

begin;

alter policy appr_flows_read
on public.appr_flows
using (
  public.hx_is_hr()
  or requester = auth.uid()
  or case
       when pg_catalog.jsonb_typeof(steps) = 'array'
       then exists (
         select 1
         from pg_catalog.jsonb_array_elements(steps) as s(value)
         where s.value ->> 'user' = auth.uid()::text
       )
       else false
     end
);

commit;

-- Validation checklist (run under anon, employee/requester, current approver, HR):
-- 1. requester can read own row regardless of steps JSON shape.
-- 2. HR can read all rows.
-- 3. a current-step approver can read a row only when steps is a JSON array.
-- 4. unrelated authenticated users cannot read the row.
-- 5. steps = null, {}, string, or number must not raise jsonb_array_elements errors.
-- 6. existing valid approval rows remain visible to their existing authorized users.
-- No synthetic rows are inserted by this migration.
