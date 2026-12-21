-- HR Portal additive-only security hardening draft.
-- Review required before execution. This file has NOT been applied to Supabase.
-- Preserves every existing policy; the new RESTRICTIVE policy is ANDed with
-- existing permissive policies and narrows access to authenticated owners/HR.
-- Read: employee can read own contract; HR can read all.
-- Write: HR only. Anonymous access is always denied.
begin;

create policy contracts_additive_access_guard_20261222
on public.contracts
as restrictive
for all
to public
using (
  auth.uid() is not null
  and (
    user_id = auth.uid()
    or exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and lower(coalesce(p.role, '')) = 'hr'
    )
  )
)
with check (
  auth.uid() is not null
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and lower(coalesce(p.role, '')) = 'hr'
  )
);

commit;
