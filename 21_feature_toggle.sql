-- 21 · Bật/tắt tính năng theo ngành (chỉ ẩn menu, KHÔNG phải phân quyền). Chỉ thêm mới, chạy lại được.
create table if not exists public.hr_ui_config(
  id int primary key default 1 check (id=1),
  hidden text[] not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.hr_ui_config enable row level security;
revoke all on public.hr_ui_config from anon;
grant select,insert,update on public.hr_ui_config to authenticated;
drop policy if exists hr_ui_config_read on public.hr_ui_config;
create policy hr_ui_config_read on public.hr_ui_config for select to authenticated using (true);
drop policy if exists hr_ui_config_ins on public.hr_ui_config;
create policy hr_ui_config_ins on public.hr_ui_config for insert to authenticated with check (public.hx_is_hr());
drop policy if exists hr_ui_config_upd on public.hr_ui_config;
create policy hr_ui_config_upd on public.hr_ui_config for update to authenticated using (public.hx_is_hr()) with check (public.hx_is_hr());
