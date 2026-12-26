-- 27: khóa 2 lỗ hổng tìm được khi kiểm tra bảo mật. Chạy lại nhiều lần được. Không xóa dữ liệu/tệp nào.
begin;

-- 1) Góp ý: trước đây ai cũng thêm được. Nay chỉ người đã đăng nhập, ghi đúng tên tài khoản của mình.
drop policy if exists "Anyone can insert feedback" on public.feedback;
drop policy if exists hx_feedback_insert_self on public.feedback;
create policy hx_feedback_insert_self on public.feedback
  for insert to authenticated
  with check (user_id::text = (select auth.uid())::text);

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
--   drop policy hx_feedback_insert_self on public.feedback;
--   create policy "Anyone can insert feedback" on public.feedback for insert with check (true);
