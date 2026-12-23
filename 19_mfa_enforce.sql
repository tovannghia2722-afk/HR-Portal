-- 19_mfa_enforce.sql — Bắt buộc mã 2 lớp NGAY TẠI DATABASE cho tài khoản đã bật 2 lớp. CHƯA CHẠY.
-- Chỉ chạy sau khi đã bật thử 2 lớp và đăng nhập lại thành công. Người chưa bật 2 lớp không bị ảnh hưởng.
-- Giới hạn: các hàm SECURITY DEFINER bỏ qua RLS nên không được lớp này bảo vệ.
-- Hoàn tác: drop policy hx_mfa_guard on public.<từng bảng dưới đây>; drop function public.hx_mfa_ok();
begin;
create function public.hx_mfa_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
      or not exists (select 1 from auth.mfa_factors where user_id = auth.uid() and status = 'verified') $$;
revoke all on function public.hx_mfa_ok() from public, anon;
grant execute on function public.hx_mfa_ok() to authenticated;
do $$
declare t text;
begin
  foreach t in array array['profiles','salaries','payroll_runs','payroll_adj','payroll_items','contracts','attendance','leaves','salary_advances','emp_master','audit_log'] loop
    if to_regclass('public.' || t) is not null then
      execute format('create policy hx_mfa_guard on public.%I as restrictive for all to authenticated using (public.hx_mfa_ok()) with check (public.hx_mfa_ok())', t);
    end if;
  end loop;
end $$;
commit;
