-- HR Portal additive-only security hardening draft.
-- Review required before execution. This file has NOT been applied to Supabase.
-- Both policies are RESTRICTIVE and uniquely named; no existing policy is dropped,
-- renamed, or replaced. They constrain the broad legacy permissive policy.
-- Authenticated employee: read own contract only.
-- HR: read/manage all contracts.
-- Anonymous: denied explicitly, without evaluating a profile subquery.
begin;

create policy contracts_deny_anon_20261222
on public.contracts
as restrictive
for all
to anon
using (false)
with check (false);

create policy contracts_auth_guard_20261222
on public.contracts
as restrictive
for all
to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and lower(coalesce(p.role, '')) = 'hr'
  )
)
with check (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and lower(coalesce(p.role, '')) = 'hr'
  )
);

commit;
