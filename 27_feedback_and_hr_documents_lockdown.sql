-- 27: khóa 2 lỗ hổng tìm được khi kiểm tra bảo mật. Chạy lại nhiều lần được. Không xóa dữ liệu/tệp nào.
-- Góp ý ẩn danh CŨ vẫn còn tên người gửi (trigger chỉ xóa khi dòng đó được sửa). Muốn gỡ hết, bỏ dấu -- ở dòng sau rồi chạy (không khôi phục được):
--   update public.feedback set user_id = null where is_anonymous is true;
begin;

-- 1) Góp ý: trước đây ai cũng thêm được. Nay chỉ người đã đăng nhập, ghi đúng tên tài khoản của mình.
drop policy if exists "Anyone can insert feedback" on public.feedback;
drop policy if exists hx_feedback_insert_self on public.feedback;
create policy hx_feedback_insert_self on public.feedback
  for insert to authenticated
  with check ((is_anonymous is true and user_id is null) or user_id::text = (select auth.uid())::text);

-- Góp ý ẩn danh: database không lưu người gửi (trước đây chỉ giấu trên giao diện).
alter table public.feedback alter column user_id drop not null;
create or replace function public.hx_feedback_anonymize() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.is_anonymous is true then new.user_id := null; end if;
  return new;
end $$;
drop trigger if exists hx_feedback_anonymize on public.feedback;
create trigger hx_feedback_anonymize before insert or update on public.feedback
  for each row execute function public.hx_feedback_anonymize();

-- 2) Kho hr-documents: tắt công khai (link công khai cũ sẽ ngừng mở được).
update storage.buckets set public = false where id = 'hr-documents';

commit;

-- Kết quả để kiểm tra: kho đã riêng tư chưa, có bao nhiêu tệp, còn quyền nào liên quan.
select 'kho hr-documents' as muc, case when public then 'CÒN CÔNG KHAI' else 'đã riêng tư' end as ket_qua from storage.buckets where id = 'hr-documents'
union all select 'số tệp trong kho', count(*)::text from storage.objects where bucket_id = 'hr-documents'
union all select 'quyền trên tệp: ' || policyname, cmd || ' cho ' || roles::text from pg_policies
  where schemaname = 'storage' and tablename = 'objects' and (coalesce(qual,'') || coalesce(with_check,'')) like '%hr-documents%';

-- Hoàn tác nếu cần:
--   update storage.buckets set public = true where id = 'hr-documents';
--   drop trigger hx_feedback_anonymize on public.feedback;
--   drop policy hx_feedback_insert_self on public.feedback;
--   create policy "Anyone can insert feedback" on public.feedback for insert with check (true);
