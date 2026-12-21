# HR PORTAL — TÓM TẮT DỰ ÁN CHO AI (đọc file này trước, đừng đọc lại toàn bộ index.html)

> Bản build hiện tại: `2026-12-08.1` · Một file `index.html` (~1,4 MB) + Supabase (Postgres/RLS/Auth) · UI tiếng Việt, có bản dịch Anh.
> Chủ dự án: Tô Văn Nghĩa. Dùng gói miễn phí (Supabase, Vercel, GitHub).

## 0. QUY TẮC LÀM VIỆC VỚI CHỦ DỰ ÁN (bắt buộc)
1. **Tiết kiệm usage**: tìm trước (`grep`), chỉ đọc đúng hàm/khối liên quan, KHÔNG đọc lại cả `index.html`.
2. Chỉ sửa phần được yêu cầu, không đụng module khác, không tạo file thừa.
3. Giao **chỉ `index.html` đã cập nhật + file SQL (nếu có đổi DB)**. Chủ dự án tự chạy dữ liệu thử.
4. **Luôn lưu và đưa bản `index.html` mới nhất sau mỗi thay đổi**; file chia **6 phần có tiêu đề** (xem mục 1).
5. Làm đồng bộ (gộp chức năng trùng, thêm chức năng thiếu), đẹp–gọn–chuyên nghiệp, **không gây bug** chức năng khác.
6. Chức năng liên quan luật → đặt trong **Pháp luật HR**; liên quan cài đặt → **Cài đặt**.
7. Mọi bảng phải ẩn/hiện/lọc/sắp xếp/xuất–nhập/công thức được, không bắt người dùng sửa code.
8. Giao diện: bảng màu xanh chủ đạo của hệ thống (`--ac`), màu dòng thống nhất, không có ô trắng khi cuộn, cuộn ngang được mọi bảng.
9. Mọi chữ giao diện mới phải có bản dịch Anh (thêm vào `VI_EN`, xem mục 6).
10. **Không có thư mục nguồn riêng** (môi trường AI có thể bị đặt lại): chỉ `index.html` là nguồn duy nhất. Sửa trực tiếp bằng script thay chuỗi (assert đếm đúng 1 lần) trên khối `<script id="hx-…">` liên quan.
11. Sau khi sửa: `node --check` từng khối `<script>`, chạy thử hàm thuần bằng node (không có trình duyệt/jsdom).

## 1. CẤU TRÚC `index.html` (6 PHẦN) — tìm bằng `grep -n "PHẦN [1-6]/6\|<script id=" index.html`
| Phần | Nội dung | Khối |
|---|---|---|
| 1/6 | Giao diện (CSS) | thẻ `<style>` đầu file; cuối có khối “BẢNG: GIỮ XANH ĐẬM…” (theme bảng) |
| 2/6 | Lõi hệ thống: đăng nhập, `load()`, view `V.*`, menu `GR`, i18n, payroll cũ (`calc`, `pit`) | script chính (~464 KB) |
| 3/6 | Gói nghiệp vụ HR: module chung, văn bản/hợp đồng (DOCS, docTpls), thuế, BHXH… | `hx-pack` (~362 KB) |
| 4/6 | Xưởng văn bản mẫu, quét ảnh OCR, hợp đồng chuẩn | `hx-docstudio`, `hx-scan`, `hx-contracts` |
| 5/6 | Lương – Pháp luật: bảng thông minh+công thức, bộ nâng cấp mọi bảng, Pháp luật HR, bảng lương | `hx-grid`, `hx-tableplus`, `hx-law`, `hx-payroll` |
| 6/6 | Công việc/OKR/sơ đồ, hồ sơ công ty…, danh sách tổng hợp, lưu trữ 5S, ghép nối | `hx-work`, `hx-extra`, `hx-extra2`, `hx-wire` |

Thứ tự nạp (quan trọng, vì phụ thuộc): main → hx-pack → docstudio → scan → contracts → grid → tableplus → law → payroll → work → extra → extra2 → wire.

## 2. API / BIẾN TOÀN CỤC cần biết
- Dữ liệu: `P` (profiles: id,name,dept,pos,status,employee_code,manager_id,tax_code,email,phone…), `L` (nghỉ phép), `C` (hợp đồng), `AT` (chấm công), `ADJ` (payroll_adj), `RUN` (bảng lương đã chốt), `DB.<bảng>` (37 bảng nạp trong `load()`), `PM` (kỳ lương 'YYYY-MM'), `T` (view hiện tại), `ME`, `sb` (Supabase client).
- Hàm: `hr()` (là HR?), `em(id)`, `sal(id)` (lương: sal, al, ins_base, region, insured, dependents, tax_mode), `calc(e)` (ĐÃ GHI ĐÈ bởi hx-payroll), `payRows()`, `payrollRule(key,fb)`, `pit(x)`, `go(view,params)`, `draw()` (vẽ lại), `load()` (nạp lại toàn bộ — nặng, tránh).
- Đăng ký màn hình: `window.HXI.addView(key,vi,en,icon,fn)` → `V[key]`. Menu là mảng `GR` (nhóm: ov, people, ct, hire, onoff, time, leave, pay, ins, tax, perf, work, ld, as, fb, rep, cases, legal, set) — chèn route vào `r:[[key,vi,en],…]` (sửa bằng chuỗi trong main).
- `window.HXI` = {HX,E(escape),S,card,note,hero,chip,addView}; `window.hx.*` = hàm cho `onclick="hx.xxx()"` (mọi handler inline phải nằm ở đây).
- Dịch: khối chữ `VI_EN` (dòng `tiếng Việt=>English`) + mảng `TR_PAT` (regex có số) trong main; `trNode` dịch theo text node khi `LANG==='en'`. Thêm chuỗi mới = thêm dòng vào `VI_EN`.
- **Tự điền văn bản**: `buildVars(e,x,tpl)` (trong hx-pack) gọi `window.hxEmpMaster(e)` sau `Object.assign(v,x)`; chỉ ghi đè khi ô trống/chấm/bằng giá trị mặc định của trường. Token: GIOI_TINH, NGAY_SINH, DT_NV, EMAIL_NV, DIA_CHI_NV, CCCD, NGAY_CAP_CCCD, NOI_CAP_CCCD, QUOC_TICH, DAN_TOC, TRINH_DO, TK_NH_NV, NH_NV, CN_NH_NV, CHU_TK_NV và `F_<KHOÁ>` cho cột tự tạo.
- Mã dùng chung: bảng `hr_code_assignments` + RPC `hr_assign_code(p_code_type,p_entity_type,p_entity_id)`; mã NV = `employeeCode(id)` (dạng `NV-2026-00005`). `window.hxCodes` (load/of/assign) bọc lại; loại mã đã dùng: DOC (hồ sơ lưu trữ), TASK (công việc). **Chưa kiểm chứng tên loại mã trên DB thật.**

## 3. MODULE & CHỖ SỬA (tìm bằng `grep -n "id=\"hx-xxx\""`)
**hx-pack (P3)**: `DOCS` (mẫu có sẵn: hd_thuviec, hdld_xdth, hdld_kxdth…), `docTpls()` (gộp DOCS + mẫu riêng DB + `window.HX_BUILTIN_TPL`), `customTpls()`, `rowHtml(r)`, `dlWord`, `DOC_CSS`, `STDKEYS`. Mẫu riêng lưu `contract_templates` (`body_template` bắt đầu `<!--html-->` = HTML, có `replaces_code`).
**hx-docstudio (P4)**: Xưởng văn bản mẫu (nạp .docx/.txt/ảnh, chuẩn hoá thể thức NĐ 30/2020, chèn trường `{KEY}`, lưu thay mẫu cũ). `window.hxSanitize`, `window.hxLoad(url)`.
**hx-scan (P4)**: Quét ảnh → Word/Excel/PDF/Google Docs; OCR Tesseract (máy) hoặc Gemini (API key trong localStorage `hx_gemini_key`); soát lỗi lần 2, giữ hình (crop), dịch HR (EN/VI/ZH/JA/KO/FR/DE). `window.hxScan.imageToHtml`.
**hx-contracts (P4)**: `window.HX_BUILTIN_TPL` = 3 hợp đồng chuẩn (thử việc, xác định, không xác định) + Phụ lục I/II; trường thêm `XF`.
**hx-grid (P5)**: `HXF` (bộ công thức không dùng eval: IF, ROUND, MIN, MAX, SUM, AVG, LAW("khoá"), PIT(x), BAC(x,"mốc:suất;…"), TRA, IFERROR…; biến `{Tên cột}`), `HXG` (bảng thông minh: `HXG.box(id,opts)` + `HXG.mount(id)`; opts: groups[] (hàng nhóm cột, mỗi cột có `g`), indexRow (hàng đánh số), rowClass(r) ('xx' = dòng nghỉ việc), rows(fn), cols[{k,label,type:money|num|pct|date|badge|bool,sum,edit,render,wrap}], pk, onAdd/onEdit/onDelete/onImport, rowActions, bar, freeze, select, tools). Trạng thái UI lưu localStorage `hxg:<id>`.
**hx-tableplus (P5)**: tự nâng cấp MỌI `<table>` ≥4 dòng: tìm, lọc cột, sắp xếp, ẩn/hiện cột, cột công thức, đóng băng cột, chia trang, xuất Excel/CSV; sửa cột “Mã nhân viên” trống. Tắt/bật: localStorage `hx_tableplus` (Cài đặt). Bỏ qua bảng trong `.hxg,.pstd,.ds-page,.hxdoc,.orgt,…`.
**hx-law (P5)**: `window.HXD` = lớp dữ liệu tải lười (`load/save/del/rows/missing`), `window.hxForm(opts)` (popup form), `hxLawVal(key)` (đọc tham số luật theo kỳ), `HXFLIB` (biến/hàm tự tạo từ `pay_formulas`). Màn `law` có 7 tab: Tổng quan, Văn bản (`law_docs`), Tham số luật (= `payroll_rules`), Checklist (`law_checklist`), Công thức, Sơ đồ tư duy (`diagrams` kind=law), Trợ lý (tìm trong dữ liệu; tuỳ chọn Gemini). Dữ liệu mẫu `SEED` nhúng trong JS (30 văn bản, 63 checklist, 38 tham số); nút “Nạp bộ dữ liệu mẫu 2026”.
**hx-payroll (P5)**: `PAYX.compute(inp)` — hàm thuần tính lương/BH/thuế (đã đối chiếu 400 ca ngẫu nhiên với công thức cũ: 0 sai lệch khi tắt tính năng mới); `window.calc` ghi đè, giữ khoá cũ (id,name,sal,al,bonus,ot,penalty,advance,u,dd,xh,yt,tn,b,er,ttax,tax,other_earnings,other_deductions,net) + trường mới (gross, taxable_income, exempt, ot_*, kpcd, er_*, total_cost…). Màn `pay`: tab Bảng lương chuẩn (mẫu nhóm cột đánh số, gộp phòng ban, xuất Excel/in), Bảng thông minh, Theo phòng ban, Tham số luật. `V.pay` chỉ thay khi `hr()`; nhân viên vẫn thấy phiếu lương cũ.
**hx-work (P6)**: `window.HXDG` bộ vẽ sơ đồ SVG (kind: process/law); màn `tasklist`, `gantt`, `okr`, `flow`, `profile360`.
**hx-extra (P6)**: `companyProfiles` (lưu/áp dụng cấu hình theo công ty, xuất/nhập JSON), `org` (sơ đồ tổ chức), `todo` (Việc cần xử lý), `xlRecon` (đối chiếu Excel nhiều file), `grades` (thang bảng lương), `varpay` (quy chế biến lương; cột `auto_apply` tự cộng vào lương), `netcalc` (Gross↔Net).
**hx-extra2 (P6)**: `empMaster` (Danh sách tổng hợp = bảng HXG kiểu Excel/bảng lương chuẩn: nhóm cột, hàng đánh số, đóng băng; ô thông tin cá nhân/ngân hàng/cột tự tạo sửa trực tiếp, lưu `emp_master.data`; cột tự tạo ở `emp_fields`; nhập Excel theo Mã NV; `window.hxEmpMaster(e)` trả token tự điền hợp đồng/văn bản), `archive` (Lưu trữ & bảo mật hồ sơ: 5S, thư mục Drive, mức mật, bảo quản; nhập từ sổ hợp đồng; cấp mã DOC).
**hx-pro (P6)**: `payslip` (phiếu lương song ngữ, in/PDF từng người hoặc cả kỳ; nhân viên chỉ thấy phiếu của mình), `taxFinal` (quyết toán TNCN năm: gom 12 kỳ bằng `calc`, thuế = 12×pit(thu nhập tính thuế/12), so với đã khấu trừ; hàm `window.hxTaxFinalRows(y)`), `bhxhReport` (so kỳ với kỳ trước: Tăng mới/Giảm/Điều chỉnh mức đóng + số tiền), `backup` (xuất/nhập JSON 15 bảng cấu hình & mở rộng, nhập = upsert theo id), `health` (kiểm tra hệ thống chỉ-đọc: bảng thiếu, độ phủ trường dữ liệu, tham số luật, loại mã, tự kiểm thử bộ lương 3 ca tính tay + bộ công thức, thư viện/trình duyệt; nút sao chép báo cáo).
**hx-ops (P6)**: `attSum` (tổng hợp công/OT từ check-in/out: `window.hxAttSummary(ym,rows)`, cấu hình ca trong localStorage `hx_att`, nút tạo `overtime_records` chờ duyệt), `ctFlow` (vòng đời hợp đồng, bảng `contract_flow`), `approvals` (phê duyệt đa cấp, bảng `appr_flows`, chuỗi duyệt `hxBuildChain` = quản lý → cấp trên → HR), `payInputs` (bảng `pay_inputs`; `hxPayInputs(uid,ym)` được `hxVarItems` dùng cho quy chế biến lương), `payExport` (file chuyển khoản + bút toán lương), `dash` (báo cáo điều hành SVG), `portal` (cổng nhân viên + manifest PWA), `driveSetup` (Google Drive qua Apps Script của người dùng; cấu hình localStorage `hx_drive`).
**hx-wire (P6)**: gắn thẻ vào trang Cài đặt (`V.set`), bọc mọi bảng vào `.tw-auto` (cuộn ngang), kéo-chuột-để-cuộn, `hxClamp` (khoá độ rộng khung), `HR_BUILD`.

## 4. LƯU Ý KỸ THUẬT QUAN TRỌNG
- **Bảng**: z-index chuẩn — tiêu đề 30, tiêu đề đóng băng 32, dòng lọc 31, dòng tổng 15/16, ô đóng băng 10. Không đặt z-index khác tuỳ tiện (từng gây “ô trắng”).
- `html{overflow-x:hidden}` + lưới/flex làm khung bảng giãn theo nội dung → dùng `min-width:0; contain:inline-size` cho khung cuộn.
- CSS toàn cục: `table:not(.nb){width:max-content!important}`, `th/td{max-width:260px!important}`.
- Màu: dùng biến `--ac`, `--cd-solid`, `--bd`, `--tx`, `--mu`, `--row-group/--row-total/--row-danger/--row-hover`.
- Tải dữ liệu mới theo kiểu lười qua `HXD.load(bảng)`; KHÔNG gọi `load()` toàn hệ thống trong thao tác nhỏ (gây lag). Cập nhật cache cục bộ (`DB.payroll_rules`, `ADJ`) rồi `draw()`.
- Icon: Tabler webfont 3.19.0 — chỉ dùng icon chắc chắn có (đã thay `chart-gantt`, `template`, `fold`).
- Tham số luật hiện hành: đọc theo kỳ `PM` — `effective_from <= đầu kỳ` và `(effective_to is null or >= đầu kỳ)`, lấy dòng mới nhất. Có quy định mới → thêm dòng cùng `rule_key`, ngày áp dụng mới.
- Khoá tham số chính (`payroll_rules.rule_key`): region_min_wage_1..4, reference_salary, bh_cap_multiplier, bhxh/bhyt/bhtn_employee_pct, bhxh/bhyt/bhtn_employer_pct, kpcd_employer_pct, bh_skip_days, pit_personal_deduction, pit_dependent_deduction, pit_meal_exempt, pit_flat_rate, pit_flat_threshold, pit_nonres_rate, pit_ot_exempt_mode (0/1/2), pit_brackets_json, standard_work_days, standard_work_hours, ot_*_multiplier, ot_min_*, ot_night_extra, ot_night_ot_extra, ot_limit_month/year, ot_include_allowance.
- Mẫu văn bản: token `{KEY}`; token không thuộc `STDKEYS`/trường gốc tự thành trường nhập thêm.

## 5. GIẢ ĐỊNH CHƯA KIỂM CHỨNG (kiểm tra trước khi dựa vào)
- Tên trường đoán: `manager_id`, `birth_date|dob|birthday`, `start_date|join_date|hire_date`, `bhxh_no|insurance_no`, `status` (active/probation/terminated), trạng thái đơn nghỉ chứa “cho/pending”, `kpi_bonuses.achievement_rate`.
- Loại mã `DOC`/`TASK` của `hr_assign_code`.
- Quy tắc thuế/OT mặc định theo bộ mẫu Excel của chủ dự án (OT miễn thuế mode 1) — cần đối chiếu văn bản luật hiện hành.
- Nội dung hợp đồng xác định/không xác định (viện dẫn điều luật) tự soạn — cần pháp chế rà soát.
- Chưa chạy trên trình duyệt thật trong môi trường AI; mọi kiểm thử là cú pháp (`node --check`) + hàm thuần + render giả lập.

## 6. CÁCH THÊM TÍNH NĂNG RẺ NHẤT
1. Màn hình mới: viết trong khối script phù hợp, `addView(key,vi,en,icon,fn)`; thêm route vào `GR`; thêm chuỗi vào `VI_EN`.
2. Bảng: dùng `HXG.box` (đã có lọc/sắp xếp/cột/xuất/nhập/công thức); danh sách đẹp kiểu “hồ sơ” thì dùng lớp `.lt-*` như `empMaster`.
3. Dữ liệu bảng mới: tạo DDL + RLS (mẫu `hx_is_hr()`), tải bằng `HXD.load`, ghi bằng `HXD.save/del`.
4. Biểu mẫu nhập: `hxForm({title,fields,values,validate,onSave})`.
5. Công thức người dùng: `HXF.run(expr, ctx{get,law,pit,fn})`.

## 7. SQL (chạy theo thứ tự 04 → 05 → 06 → 07 → 08 (08_ops.sql: contract_flow, appr_flows, pay_inputs); đều chạy lại an toàn)
Các bảng cũ (profiles, salaries, payroll_runs, payroll_adj, leaves, attendance, contracts, …) do hệ thống gốc tạo; đây chỉ là phần bổ sung.

### 04_doc_studio.sql
```sql
-- 04_doc_studio.sql · Xưởng văn bản mẫu (thay mẫu hợp đồng/văn bản có sẵn)
-- Chạy 1 lần trong Supabase → SQL Editor. An toàn khi chạy lại.
alter table public.contract_templates
  add column if not exists replaces_code text,   -- mã văn bản gốc bị thay (vd: hdld_xdth)
  add column if not exists source_name  text;    -- tên file/nguồn đã nạp

-- Mỗi văn bản gốc chỉ có 1 mẫu thay thế đang áp dụng
create unique index if not exists contract_templates_one_replacement
  on public.contract_templates (replaces_code)
  where replaces_code is not null and active is not false;
```

### 05_law_payroll_work.sql
```sql
-- 05_law_payroll_work.sql · Pháp luật HR + Bảng lương tổng + Công việc/OKR/Sơ đồ
-- Chạy 1 lần trong Supabase → SQL Editor (chạy lại nhiều lần vẫn an toàn).

-- 0) Hàm kiểm tra quyền HR (dùng cho chính sách bảo mật)
create or replace function public.hx_is_hr() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'hr')
$$;

-- 1) Tham số luật: mở rộng bảng payroll_rules đang dùng cho bảng lương
alter table public.payroll_rules
  add column if not exists label text,
  add column if not exists unit text,
  add column if not exists group_key text,
  add column if not exists law_doc text,
  add column if not exists note text;

-- 2) Văn bản pháp luật
create table if not exists public.law_docs (
  id bigint generated by default as identity primary key,
  doc_no text, title text not null, doc_type text, issuer text, group_key text,
  issued_date date, effective_from date, effective_to date, status text,
  replaces text, url text, tags text, summary text, hr_impact text, content text,
  created_by uuid default auth.uid(), created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 3) Checklist tuân thủ
create table if not exists public.law_checklist (
  id bigint generated by default as identity primary key,
  code text, group_key text, item text not null, action text, risk text,
  status text default 'todo', owner text, due date, note text, doc_ref text,
  created_at timestamptz default now()
);
-- 4) Biến / hàm công thức tự tạo
create table if not exists public.pay_formulas (
  id bigint generated by default as identity primary key,
  code text unique not null, name text, kind text default 'function', params text,
  expr text not null, note text, active boolean default true, created_at timestamptz default now()
);
-- 5) Sơ đồ (tư duy luật + quy trình)
create table if not exists public.diagrams (
  id bigint generated by default as identity primary key,
  kind text not null, title text not null, data jsonb,
  created_by uuid default auth.uid(), created_at timestamptz default now(), updated_at timestamptz default now()
);
-- 6) Công việc, OKR, năng lực
create table if not exists public.work_items (
  id bigint generated by default as identity primary key,
  parent_id bigint, project text, title text not null, assignee uuid,
  status text default 'todo', priority text default 'normal',
  start_date date, end_date date, progress int default 0, tags text, note text,
  created_by uuid default auth.uid(), created_at timestamptz default now()
);
create table if not exists public.okr_items (
  id bigint generated by default as identity primary key,
  parent_id bigint, kind text default 'objective', title text not null, owner uuid,
  dept text, period text, target numeric, current numeric, unit text,
  status text default 'on_track', weight numeric default 1, progress numeric default 0,
  created_by uuid default auth.uid(), created_at timestamptz default now()
);
create table if not exists public.competency_scores (
  id bigint generated by default as identity primary key,
  user_id uuid not null, skill text not null, required numeric default 3, actual numeric default 0,
  period text, created_at timestamptz default now()
);
create index if not exists work_items_assignee_idx on public.work_items(assignee);
create index if not exists okr_items_parent_idx on public.okr_items(parent_id);
create index if not exists competency_user_idx on public.competency_scores(user_id);
create index if not exists law_docs_group_idx on public.law_docs(group_key);

-- 7) Bảo mật hàng (RLS)
do $$
declare t text;
begin
  foreach t in array array['law_docs','law_checklist','pay_formulas','diagrams'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t||'_read', t);
    execute format('drop policy if exists %I on public.%I', t||'_write', t);
    execute format('create policy %I on public.%I for select to authenticated using (true)', t||'_read', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.hx_is_hr()) with check (public.hx_is_hr())', t||'_write', t);
  end loop;
end $$;

alter table public.work_items enable row level security;
drop policy if exists work_items_read on public.work_items;
drop policy if exists work_items_write on public.work_items;
create policy work_items_read on public.work_items for select to authenticated using (true);
create policy work_items_write on public.work_items for all to authenticated
  using (public.hx_is_hr() or assignee = auth.uid() or created_by = auth.uid())
  with check (public.hx_is_hr() or assignee = auth.uid() or created_by = auth.uid());

alter table public.okr_items enable row level security;
drop policy if exists okr_items_read on public.okr_items;
drop policy if exists okr_items_write on public.okr_items;
create policy okr_items_read on public.okr_items for select to authenticated using (true);
create policy okr_items_write on public.okr_items for all to authenticated
  using (public.hx_is_hr() or owner = auth.uid() or created_by = auth.uid())
  with check (public.hx_is_hr() or owner = auth.uid() or created_by = auth.uid());

alter table public.competency_scores enable row level security;
drop policy if exists competency_read on public.competency_scores;
drop policy if exists competency_write on public.competency_scores;
create policy competency_read on public.competency_scores for select to authenticated using (public.hx_is_hr() or user_id = auth.uid());
create policy competency_write on public.competency_scores for all to authenticated using (public.hx_is_hr()) with check (public.hx_is_hr());
```

### 07_emp_master.sql (hồ sơ cá nhân dùng chung + cột tự tạo)
```sql
-- 07_emp_master.sql · Hồ sơ cá nhân dùng chung (tự điền vào hợp đồng, văn bản) + cột dữ liệu tự tạo
-- Chạy 1 lần trong Supabase → SQL Editor (chạy lại vẫn an toàn). Cần đã chạy 05 (hàm hx_is_hr).
create table if not exists public.emp_master (
  id bigint generated by default as identity primary key,
  user_id uuid not null unique,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now(),
  updated_by uuid default auth.uid()
);
create table if not exists public.emp_fields (
  id bigint generated by default as identity primary key,
  key text not null unique, label text not null, type text default 'text', options text,
  created_at timestamptz default now()
);
alter table public.emp_master enable row level security;
alter table public.emp_fields enable row level security;
drop policy if exists emp_master_read on public.emp_master;
drop policy if exists emp_master_write on public.emp_master;
drop policy if exists emp_fields_read on public.emp_fields;
drop policy if exists emp_fields_write on public.emp_fields;
create policy emp_master_read on public.emp_master for select to authenticated using (public.hx_is_hr() or user_id = auth.uid());
create policy emp_master_write on public.emp_master for all to authenticated using (public.hx_is_hr()) with check (public.hx_is_hr());
create policy emp_fields_read on public.emp_fields for select to authenticated using (true);
create policy emp_fields_write on public.emp_fields for all to authenticated using (public.hx_is_hr()) with check (public.hx_is_hr());
```

### 06_company_grades_varpay.sql
```sql
-- 06_company_grades_varpay.sql · Hồ sơ công ty, Thang bảng lương, Quy chế biến lương
-- Chạy 1 lần trong Supabase → SQL Editor (chạy lại vẫn an toàn). Cần đã chạy 05_law_payroll_work.sql (hàm hx_is_hr).
create table if not exists public.company_profiles (
  id bigint generated by default as identity primary key,
  name text not null, info jsonb default '{}'::jsonb, config jsonb,
  created_by uuid default auth.uid(), created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists public.salary_grades (
  id bigint generated by default as identity primary key,
  code text not null, name text, family text, level int,
  min_salary numeric, mid_salary numeric, max_salary numeric, job_titles text,
  effective_from date, note text, created_at timestamptz default now()
);
create table if not exists public.variable_pay_rules (
  id bigint generated by default as identity primary key,
  code text not null, name text, kind text default 'kpi', period text default 'month',
  applies_to text, expr text not null, cap numeric, active boolean default true, note text,
  created_at timestamptz default now()
);
do $$
declare t text;
begin
  foreach t in array array['company_profiles','salary_grades','variable_pay_rules'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t||'_read', t);
    execute format('drop policy if exists %I on public.%I', t||'_write', t);
  end loop;
end $$;
create policy company_profiles_read on public.company_profiles for select to authenticated using (public.hx_is_hr());
create policy company_profiles_write on public.company_profiles for all to authenticated using (public.hx_is_hr()) with check (public.hx_is_hr());
create policy salary_grades_read on public.salary_grades for select to authenticated using (true);
create policy salary_grades_write on public.salary_grades for all to authenticated using (public.hx_is_hr()) with check (public.hx_is_hr());
create policy variable_pay_rules_read on public.variable_pay_rules for select to authenticated using (true);
create policy variable_pay_rules_write on public.variable_pay_rules for all to authenticated using (public.hx_is_hr()) with check (public.hx_is_hr());

-- Bổ sung (bản 2026-11-12): tự cộng quy chế biến lương vào bảng lương
alter table public.variable_pay_rules add column if not exists auto_apply boolean default false;

-- Kho lưu trữ hồ sơ (5S · Nghị định 30/2020/NĐ-CP)
create table if not exists public.archive_records (
  id bigint generated by default as identity primary key,
  code text, title text not null, doc_type text default 'other', user_id uuid, contract_no text, doc_date date,
  drive_url text, folder text, file_name text, retention text default '20', retention_from date,
  confidentiality text default 'internal', access text default 'hr', status text default 'active', checked_at date, note text,
  created_by uuid default auth.uid(), created_at timestamptz default now(), updated_at timestamptz default now()
);
alter table public.archive_records enable row level security;
drop policy if exists archive_records_read on public.archive_records;
drop policy if exists archive_records_write on public.archive_records;
create policy archive_records_read on public.archive_records for select to authenticated
  using (public.hx_is_hr() or (access = 'self' and user_id = auth.uid()));
create policy archive_records_write on public.archive_records for all to authenticated
  using (public.hx_is_hr()) with check (public.hx_is_hr());
create index if not exists archive_user_idx on public.archive_records(user_id);
```

## 8. NHẬT KÝ BẢN BUILD (rút gọn)
- 11-08: Xưởng văn bản mẫu; Quét ảnh → Word/Excel/PDF/Google Docs; soát lỗi, giữ hình, dịch HR.
- 11-11: Bảng lương tổng (PAYX), Pháp luật HR, công việc/OKR/Gantt/quy trình/hồ sơ 360°, bảng thông minh + công thức, bản dịch Anh.
- 11-11…12: Hồ sơ công ty, sơ đồ tổ chức, việc cần xử lý, đối chiếu Excel, thang bảng lương, quy chế biến lương, Gross↔Net; 3 hợp đồng chuẩn; danh sách tổng hợp; lưu trữ 5S.
- 11-12…15: bộ nâng cấp mọi bảng (lọc/cột/đóng băng/chia trang), sửa cuộn ngang, kéo chuột, màu bảng, mã dùng chung, sửa ô trắng/z-index, danh sách tổng hợp kiểu mới (`2026-11-15.1`).

- 11-19: Danh sách tổng hợp làm lại thành bảng kiểu bảng lương chuẩn (nhóm cột, đánh số, đóng băng) + hồ sơ cá nhân dùng chung (`emp_master`) + cột dữ liệu tự tạo; hợp đồng/văn bản tự điền giới tính, ngày sinh, SĐT, địa chỉ, CCCD, email, tài khoản ngân hàng; mọi bảng đổi sang kiểu tiêu đề xanh đậm, kẻ ô mảnh (`2026-11-19.1`).
- 11-26 (`2026-11-26.1`): sửa lỗi bảng — (1) mỗi bảng chỉ còn MỘT khung cuộn: nếu bảng đã nằm trong `.tw/.gw/.hx-ov` thì gắn lớp `tw-auto` vào chính khung đó, không bọc thêm (trước đây bọc lồng gây 2 thanh cuộn, tiêu đề xanh mất khi kéo xuống, tên cột đầu bị cắt); (2) bảng nhiều hàng tiêu đề (tiêu đề + hàng lọc) tự tính `top` cộng dồn trong `hx-wire` (`setTops`) nên hàng lọc không đè tiêu đề; (3) z-index tiêu đề 30/32, ô cột tên dính 10 (`td.nm`); (4) `tableplus` bỏ qua đóng băng khi hệ thống đã có cột dính sẵn (ma trận chấm công `.gt`).
- Lưu ý cho AI sau: tránh tạo thêm lớp bọc cuộn; mọi sửa bảng làm trong khối `hx-wire`/CSS cuối thẻ `<style>` đầu file, không đọc lại cả file.
- 11-29 (`2026-11-29.1`): thêm hx-pro (phiếu lương, quyết toán TNCN, đối chiếu BHXH kỳ, sao lưu & khôi phục, kiểm tra hệ thống). Việc còn lại xem `PROMPT_PHASE_TIEP_THEO.md`.
- 12-08 (`2026-12-08.1`): thêm hx-ops (công/OT tự động, vòng đời hợp đồng, phê duyệt đa cấp, dữ liệu biến lương, chuyển khoản & hạch toán, báo cáo điều hành, cổng của tôi, kết nối Drive) + SQL 08. Chưa làm: ký điện tử, tích hợp API ngân hàng/BHXH/thuế, tách module/kiểm thử tự động (xem ROADMAP). Cách đẩy lên GitHub: xem README_GITHUB.md.
