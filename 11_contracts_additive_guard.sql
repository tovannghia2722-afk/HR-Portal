-- HR Portal additive-only security hardening draft.
-- Review required before execution. This file has NOT been applied to Supabase.
-- Restrictive policies constrain the broad legacy permissive policy without
-- dropping, renaming, or replacing any existing policy.
--
-- Intended matrix:
--   anon:          no access
--   authenticated: read own contract, or any contract as HR
--   authenticated: insert/update/delete only as HR
--
-- Separate command policies are deliberate: a single FOR ALL policy with
-- owner access in USING would also permit an owner DELETE through that policy.
begin;

create policy contracts_deny_anon_20261222
on public.contracts
as restrictive
for all
to anon
using (false)
with check (false);

create policy contracts_authenticated_read_guard_20261222
on public.contracts
as restrictive
for select
to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and lower(coalesce(p.role, '')) = 'hr'
  )
);

create policy contracts_authenticated_insert_guard_20261222
on public.contracts
as restrictive
for insert
to authenticated
with check (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and lower(coalesce(p.role, '')) = 'hr'
  )
);

create policy contracts_authenticated_update_guard_20261222
on public.contracts
as restrictive
for update
to authenticated
using (
  exists (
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

create policy contracts_authenticated_delete_guard_20261222
on public.contracts
as restrictive
for delete
to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and lower(coalesce(p.role, '')) = 'hr'
  )
);

commit;
