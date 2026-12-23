-- 18_qr_checkin.sql — Chấm công QR. CHƯA CHẠY. Chạy một lần trong Supabase SQL Editor.
-- Chỉ thêm mới. Hoàn tác: drop function public.hx_qr_checkin(text), public.hx_qr_code(), public.hx_qr_at(bigint); drop table public.hx_qr_secret;
begin;
create table if not exists public.hx_qr_secret(
  id int primary key default 1 check (id = 1),
  secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
alter table public.hx_qr_secret enable row level security;
revoke all on public.hx_qr_secret from anon, authenticated;
insert into public.hx_qr_secret(id) values (1) on conflict do nothing;

create function public.hx_qr_at(p_window bigint) returns text
language sql stable security definer set search_path = '' as $$
  select left(encode(sha256(convert_to(secret || ':' || p_window, 'UTF8')), 'hex'), 16) from public.hx_qr_secret where id = 1 $$;
revoke all on function public.hx_qr_at(bigint) from public, anon, authenticated;

create function public.hx_qr_code() returns json
language plpgsql stable security definer set search_path = '' as $$
declare e numeric := extract(epoch from now());
begin
  if auth.uid() is null or not coalesce(public.hx_is_hr(), false) then raise exception 'Chỉ HR được tạo mã chấm công'; end if;
  return json_build_object('code', public.hx_qr_at(floor(e / 60)::bigint), 'expires_in', 60 - (floor(e)::bigint % 60));
end $$;
revoke all on function public.hx_qr_code() from public, anon;
grant execute on function public.hx_qr_code() to authenticated;

create function public.hx_qr_checkin(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare w bigint := floor(extract(epoch from now()) / 60)::bigint;
        d date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
        u uuid := auth.uid();
begin
  if u is null or not exists (select 1 from public.profiles where id = u) then raise exception 'Chưa đăng nhập'; end if;
  if p_code is null or p_code not in (public.hx_qr_at(w), public.hx_qr_at(w - 1)) then raise exception 'Mã QR đã hết hạn, hãy quét mã mới'; end if;
  perform pg_advisory_xact_lock(hashtext(u::text || d::text));
  if exists (select 1 from public.attendance where user_id = u and day = d and check_in is not null) then return 'already'; end if;
  update public.attendance set check_in = now() where user_id = u and day = d;
  if not found then insert into public.attendance(user_id, day, check_in) values (u, d, now()); end if;
  return 'in';
end $$;
revoke all on function public.hx_qr_checkin(text) from public, anon;
grant execute on function public.hx_qr_checkin(text) to authenticated;
commit;
