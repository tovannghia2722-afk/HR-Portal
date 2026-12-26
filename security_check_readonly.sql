-- KIỂM TRA BẢO MẬT HR Portal — CHỈ ĐỌC. Không sửa gì, không đọc dữ liệu nhân viên.
-- Cách dùng: Supabase → SQL Editor → dán cả file → Run → chụp/copy bảng kết quả.
with
t as (select c.oid, c.relname, c.relrowsecurity rls from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p')),
pol as (select p.tablename, p.policyname, p.permissive, p.cmd, p.roles::text roles, coalesce(p.qual,'') qual, coalesce(p.with_check,'') chk from pg_policies p where p.schemaname='public'),
sens as (select unnest(array['profiles','salaries','payroll_runs','payroll_adj','pay_inputs','contracts','contract_flow','doc_records','doc_signatures','leaves','attendance','overtime_records','employee_history','emp_master','hx_records','candidates','rec_scorecards','si_maternity_claims','si_sickness_claims','pit_filings','pit_finalizations','feedback','audit_log','hr_audit_log','hr_external_identifiers']) relname),
r as (
  select 1 muc, 'NGHIÊM TRỌNG' do_nguy_hiem, 'Bảng chưa bật RLS' van_de, relname doi_tuong, 'Ai có khóa công khai cũng có thể đọc/ghi' giai_thich from t where not rls
  union all
  -- Quyền "luôn đúng" cho khách chưa đăng nhập, trừ khi đã có chính sách RESTRICTIVE chặn lại.
  select 1,'NGHIÊM TRỌNG','Mở cho khách chưa đăng nhập', p.tablename||' · '||p.policyname||' ('||p.cmd||')', 'Kiểm tra ngay' from pol p
    where p.permissive='PERMISSIVE' and (p.roles like '%anon%' or p.roles like '%public%') and (p.qual='true' or p.chk='true')
      and not exists(select 1 from pol x where x.tablename=p.tablename and x.permissive='RESTRICTIVE')
  union all
  select 2,'CAO','Mọi tài khoản đăng nhập đều đọc/ghi được bảng nhạy cảm', p.tablename||' · '||p.policyname||' ('||p.cmd||')', case p.cmd when 'INSERT' then 'Ai đăng nhập cũng thêm được dòng, kể cả ghi tên người khác' when 'SELECT' then 'Nhân viên có thể xem dữ liệu người khác, dù giao diện đã ẩn' else 'Nhân viên có thể xem hoặc sửa dữ liệu người khác' end from pol p join sens s on s.relname=p.tablename
    where p.permissive='PERMISSIVE' and (p.qual='true' or p.chk='true' or p.qual ~* '^\(*(\( SELECT )?auth\.(uid\(\)( AS uid\))? IS NOT NULL|role\(\)( AS role\))? = ''authenticated''(::text)?)\)*$')
      and not exists(select 1 from pol x where x.tablename=p.tablename and x.permissive='RESTRICTIVE' and x.cmd in (p.cmd,'ALL'))
  union all
  select 2,'CAO','Khách chưa đăng nhập gọi được hàm quyền cao', n.nspname||'.'||f.proname, 'Hàm SECURITY DEFINER bỏ qua RLS'
    from pg_proc f join pg_namespace n on n.oid=f.pronamespace
    where n.nspname='public' and f.prosecdef and f.prorettype<>'trigger'::regtype and exists(select 1 from pg_roles where rolname='anon') and has_function_privilege('anon', f.oid, 'execute')
  union all
  select 3,'XEM LẠI','RLS bật nhưng chưa có chính sách', t.relname, 'Mặc định chặn hết; chỉ cần sửa nếu chức năng tương ứng bị lỗi' from t where rls and not exists(select 1 from pol p where p.tablename=t.relname)
  union all
  select 3,'XEM LẠI','Có chính sách mở, đang được chính sách hạn chế chặn bớt', p.tablename||' · '||p.policyname, 'Nên bỏ chính sách cũ sau khi đã thử kỹ' from pol p
    where p.permissive='PERMISSIVE' and (p.qual='true' or p.chk='true') and exists(select 1 from pol x where x.tablename=p.tablename and x.permissive='RESTRICTIVE')
  union all
  select 2,'CAO','Kho tệp đang công khai', b.id, 'Ai có đường dẫn đều tải được tệp' from storage.buckets b where b.public
  union all
  select 4,'CHƯA CHẠY', m.file, m.obj, m.why from (values
    ('18_qr_checkin.sql','hàm hx_qr_checkin', to_regproc('public.hx_qr_checkin') is not null, 'Chấm công QR chưa hoạt động'),
    ('19_mfa_enforce.sql','hàm hx_mfa_ok', to_regproc('public.hx_mfa_ok') is not null, 'Mã 2 lớp chưa được bắt buộc ở database (thử 2 lớp trước khi chạy)'),
    ('21_feature_toggle.sql','bảng hr_ui_config', to_regclass('public.hr_ui_config') is not null, 'Bật/tắt tính năng chỉ lưu trên từng máy'),
    ('26_law_document_fulltext_ingestion.sql','bảng law_doc_sections', to_regclass('public.law_doc_sections') is not null, 'Chưa nạp được toàn văn luật')
  ) m(file,obj,ok,why) where not m.ok
)
select do_nguy_hiem, van_de, doi_tuong, giai_thich from (
  select * from r
  union all select 9,'OK','Không phát hiện vấn đề trong các mục kiểm tra','—','—' where not exists(select 1 from r)
) z order by muc, van_de, doi_tuong;
