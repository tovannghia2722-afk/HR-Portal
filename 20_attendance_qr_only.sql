-- 20_attendance_qr_only.sql — TÙY CHỌN, CHƯA CHẠY. Bắt buộc chấm công vào bằng QR (nhân viên không còn tự bấm Check-in).
-- Cần chạy 18_qr_checkin.sql trước và thử quét thành công. HR vẫn sửa công như cũ; nhân viên vẫn Check-out được.
-- Hoàn tác: drop trigger hx_att_qr_only on public.attendance; drop function public.hx_att_qr_only();
begin;
create function public.hx_att_qr_only() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  -- current_user = 'authenticated' là ghi trực tiếp qua API; hàm QR (security definer) chạy bằng chủ hàm
  if current_user = 'authenticated' and not coalesce(public.hx_is_hr(), false) then
    if tg_op = 'INSERT' or new.check_in is distinct from old.check_in
       or new.day is distinct from old.day or new.user_id is distinct from old.user_id then
      raise exception 'Vui lòng chấm công bằng cách quét mã QR tại cơ quan';
    end if;
  end if;
  return new;
end $$;
create trigger hx_att_qr_only before insert or update on public.attendance
  for each row execute function public.hx_att_qr_only();
commit;
