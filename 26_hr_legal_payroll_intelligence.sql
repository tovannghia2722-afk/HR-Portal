-- HR Legal & Payroll Intelligence — additive-only schema
-- Does not alter existing HR tables, RPCs, triggers, or employee records.
create table if not exists public.hr_legal_documents (
  id uuid primary key default gen_random_uuid(),
  document_no text not null unique,
  title text not null,
  document_type text not null default 'other',
  issuer text,
  issued_on date,
  effective_from date,
  effective_to date,
  status text not null default 'pending_review'
    check (status in ('pending_review','current','upcoming','expired','replaced','suspended')),
  source_url text not null,
  source_name text not null default 'Cổng thông tin điện tử Chính phủ',
  summary text,
  full_text text,
  content_sha256 text,
  verified_at timestamptz,
  verified_by uuid references auth.users(id) on delete set null,
  supersedes text[] not null default '{}',
  amends text[] not null default '{}',
  topics text[] not null default '{}',
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.hr_legal_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.hr_legal_documents(id) on delete cascade,
  ordinal integer not null,
  heading text,
  article_ref text,
  content text not null,
  search_vector tsvector generated always as (
    to_tsvector('simple', coalesce(heading,'') || ' ' || coalesce(article_ref,'') || ' ' || content)
  ) stored,
  created_at timestamptz not null default now(),
  unique(document_id, ordinal)
);

create table if not exists public.hr_legal_rules (
  id uuid primary key default gen_random_uuid(),
  rule_key text not null,
  label text not null,
  category text not null check (category in ('social_insurance','health_insurance','unemployment_insurance','personal_income_tax','payroll','minimum_wage','other')),
  value_json jsonb not null,
  unit text,
  valid_from date not null,
  valid_to date,
  source_document_id uuid references public.hr_legal_documents(id) on delete restrict,
  source_article text,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','verified','rejected')),
  verified_at timestamptz,
  verified_by uuid references auth.users(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(rule_key, valid_from)
);

create index if not exists hr_legal_documents_effective_idx
  on public.hr_legal_documents (effective_from, effective_to, status);
create index if not exists hr_legal_documents_topics_idx
  on public.hr_legal_documents using gin (topics);
create index if not exists hr_legal_chunks_search_idx
  on public.hr_legal_chunks using gin (search_vector);
create index if not exists hr_legal_rules_lookup_idx
  on public.hr_legal_rules (rule_key, valid_from, valid_to, verification_status);

alter table public.hr_legal_documents enable row level security;
alter table public.hr_legal_chunks enable row level security;
alter table public.hr_legal_rules enable row level security;

drop policy if exists hr_legal_documents_read on public.hr_legal_documents;
create policy hr_legal_documents_read on public.hr_legal_documents
for select to authenticated
using (is_published or exists (
  select 1 from public.profiles p where p.id = auth.uid() and p.role in ('hr','admin')
));

drop policy if exists hr_legal_documents_manage on public.hr_legal_documents;
create policy hr_legal_documents_manage on public.hr_legal_documents
for all to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('hr','admin')))
with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('hr','admin')));

drop policy if exists hr_legal_chunks_read on public.hr_legal_chunks;
create policy hr_legal_chunks_read on public.hr_legal_chunks
for select to authenticated
using (exists (
  select 1 from public.hr_legal_documents d
  where d.id = document_id and (
    d.is_published or exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.role in ('hr','admin')
    )
  )
));

drop policy if exists hr_legal_chunks_manage on public.hr_legal_chunks;
create policy hr_legal_chunks_manage on public.hr_legal_chunks
for all to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('hr','admin')))
with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('hr','admin')));

drop policy if exists hr_legal_rules_read on public.hr_legal_rules;
create policy hr_legal_rules_read on public.hr_legal_rules
for select to authenticated
using (verification_status = 'verified' or exists (
  select 1 from public.profiles p where p.id = auth.uid() and p.role in ('hr','admin')
));

drop policy if exists hr_legal_rules_manage on public.hr_legal_rules;
create policy hr_legal_rules_manage on public.hr_legal_rules
for all to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('hr','admin')))
with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('hr','admin')));

grant select on public.hr_legal_documents, public.hr_legal_chunks, public.hr_legal_rules to authenticated;
grant insert, update, delete on public.hr_legal_documents, public.hr_legal_chunks, public.hr_legal_rules to authenticated;

insert into public.hr_legal_documents
(document_no,title,document_type,issuer,issued_on,effective_from,status,source_url,source_name,summary,topics,is_published)
values
('41/2024/QH15','Luật Bảo hiểm xã hội','law','Quốc hội','2024-06-29','2025-07-01','current','https://vanban.chinhphu.vn/?docid=211199&pageid=27160','Cổng văn bản Chính phủ','Luật Bảo hiểm xã hội; cần đối chiếu các văn bản sửa đổi và hướng dẫn đang có hiệu lực.','{BHXH,thai_san,huu_tri}',true),
('74/2025/QH15','Luật Việc làm','law','Quốc hội','2025-06-16','2026-01-01','current','https://vanban.chinhphu.vn/?classid=1&docid=214560&pageid=27160','Cổng văn bản Chính phủ','Luật Việc làm; bao gồm quy định về bảo hiểm thất nghiệp.','{BHTN,viec_lam}',true),
('109/2025/QH15','Luật Thuế thu nhập cá nhân','law','Quốc hội','2025-12-10','2026-07-01','current','https://vanban.chinhphu.vn/?docid=216495&pageid=27160','Cổng văn bản Chính phủ','Luật Thuế TNCN; các quy định tiền lương, tiền công áp dụng từ kỳ tính thuế 2026. Cần đọc cùng văn bản sửa đổi.','{TNCN,thue,luong}',true),
('108/2025/QH15','Luật Quản lý thuế','law','Quốc hội','2025-12-10','2026-07-01','current','https://vanban.chinhphu.vn/default.aspx?classid=1&docid=216541&pageid=27160','Cổng văn bản Chính phủ','Luật Quản lý thuế.','{TNCN,thue,quyet_toan}',true),
('09/2026/QH16','Luật sửa đổi các luật thuế','amending_law','Quốc hội','2026-04-24','2026-04-24','current','https://vanban.chinhphu.vn/?docid=218095&pageid=27160','Cổng văn bản Chính phủ','Văn bản sửa đổi một số quy định về thuế, cần áp dụng cùng luật gốc.','{TNCN,thue}',true),
('53/2026/QH16','Luật sửa đổi, bổ sung một số điều của Luật Bảo hiểm xã hội','amending_law','Quốc hội','2026-11-21','2027-03-01','upcoming','https://vanban.chinhphu.vn/?docid=220666&orggroupid=1&pageid=27160','Cổng văn bản Chính phủ','Đã ban hành; hiệu lực từ 01/03/2027. Không áp dụng trước ngày hiệu lực.','{BHXH,2027}',true),
('33/2026/QH16','Luật sửa đổi, bổ sung một số điều của các luật về thuế','amending_law','Quốc hội','2026-11-20','2027-01-01','upcoming','https://vanban.chinhphu.vn/?docid=220788&pageid=27160','Cổng văn bản Chính phủ','Văn bản sửa đổi có quy định liên quan Luật Thuế TNCN; hiệu lực chung từ 01/01/2027, cần kiểm tra điều khoản áp dụng riêng.','{TNCN,thue,2027}',true),
('52/2026/QH16','Luật sửa đổi, bổ sung một số điều của Bộ luật Lao động, Luật Lưu trữ, Luật Bình đẳng giới, Luật Hoạt động chữ thập đỏ và Luật Việc làm','amending_law','Quốc hội','2026-11-21','2027-03-01','upcoming','https://vanban.chinhphu.vn/?classid=1&docid=220665&pageid=27160&typegroupid=3','Cổng văn bản Chính phủ','Đã ban hành; hiệu lực 01/03/2027. Bao gồm sửa đổi Bộ luật Lao động và Luật Việc làm.','{lao_dong,viec_lam,luu_tru,2027}',true),
('54/2026/QH16','Luật sửa đổi, bổ sung một số điều của Luật Trẻ em, Luật Người khuyết tật, Luật Khám bệnh, chữa bệnh, Luật Dược, Luật Người cao tuổi và Luật Bảo hiểm y tế','amending_law','Quốc hội','2026-11-21','2027-03-01','upcoming','https://vanban.chinhphu.vn/?classid=1&docid=220667&pageid=27160&typegroupid=3','Cổng văn bản Chính phủ','Đã ban hành; hiệu lực 01/03/2027. Có nội dung sửa đổi Luật Bảo hiểm y tế.','{BHYT,y_te,2027}',true),
('57/2026/QH16','Luật sửa đổi, bổ sung một số điều của Luật An toàn, vệ sinh lao động','amending_law','Quốc hội','2026-11-21','2027-03-01','upcoming','https://vanban.chinhphu.vn/?classid=1&docid=220671&pageid=27160&typegroupid=3','Cổng văn bản Chính phủ','Đã ban hành; hiệu lực 01/03/2027.','{an_toan_lao_dong,2027}',true),
('192/2026/VBHN-LQ-VPQH','Văn bản hợp nhất Luật Thuế thu nhập cá nhân','consolidated','Văn phòng Quốc hội','2026-12-21','2026-12-21','current','https://vanban.chinhphu.vn/?classid=2629&docid=220788&pageid=27160','Cổng văn bản Chính phủ','Văn bản hợp nhất phản ánh các sửa đổi đến thời điểm ban hành; dùng để tra cứu cùng các luật sửa đổi gốc.','{TNCN,thue,2027}',true)
on conflict (document_no) do update set
 title=excluded.title, document_type=excluded.document_type, issuer=excluded.issuer,
 issued_on=excluded.issued_on, effective_from=excluded.effective_from,
 status=excluded.status, source_url=excluded.source_url, source_name=excluded.source_name,
 summary=excluded.summary, topics=excluded.topics, is_published=excluded.is_published,
 updated_at=now();
