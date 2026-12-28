# HR PORTAL — TÓM TẮT DỰ ÁN CHO AI (đọc file này trước, đừng đọc lại toàn bộ index.html)

> Bản build hiện tại: `2026-12-24.1` · Một file `index.html` (~1,4 MB) + Supabase (Postgres/RLS/Auth) · UI tiếng Việt, có bản dịch Anh.

## 9. TIÊU CHUẨN SẢN PHẨM & KỸ THUẬT BẮT BUỘC (AI PHẢI ĐỌC TRƯỚC KHI SỬA)

Mục tiêu tổng thể: HR Portal phải **thông minh, tinh tế, đẹp, gọn, nhanh, chỉn chu, dễ nhìn, dễ hiểu, dễ thao tác, ít lỗi và bảo mật cao**. Không chạy theo số lượng tính năng hoặc hiệu ứng thị giác. Mọi thay đổi phải làm hệ thống dễ dùng hơn và không làm suy giảm chức năng đang hoạt động.

### 9.1. Trải nghiệm và giao diện
- Giữ phong cách hiện có: Apple-inspired, xanh dương – trắng, nền sáng sạch, chữ rõ, khoảng trắng hợp lý, giao diện chuyên nghiệp; ưu tiên tốc độ và khả năng đọc hơn hiệu ứng trang trí.
- Thông tin có thứ bậc rõ: tiêu đề → mô tả ngắn → số liệu/trạng thái → thao tác chính → thao tác phụ. Nút quan trọng phải dễ nhận ra; không để các nút cùng nổi bật gây rối.
- Ưu tiên quy trình ít bước, biểu mẫu ngắn, giá trị mặc định hợp lý, tự điền dữ liệu đã có, tìm kiếm/lọc nhanh và có thể thao tác bằng bàn phím khi phù hợp.
- Không nhồi quá nhiều KPI, thẻ, biểu đồ, cột hoặc menu vào một màn hình. Nội dung nâng cao nên thu gọn, mở rộng khi cần; không giấu thao tác quan trọng.
- Mọi trang phải có trạng thái tải, dữ liệu trống, thành công, cảnh báo và lỗi dễ hiểu. Thông báo phải nói rõ chuyện gì xảy ra, người dùng cần làm gì tiếp theo; tránh alert liên tục hoặc thông báo kỹ thuật khó hiểu.
- Thiết kế responsive cho desktop, tablet và điện thoại. Bảng phải cuộn ngang đúng một khung, tiêu đề/cột cố định nhất quán, không cắt chữ hoặc tạo thanh cuộn lồng nhau.
- Dùng lại component, biến CSS, mẫu form, mẫu bảng, icon và quy ước hiện tại. Không tạo một kiểu giao diện mới cho mỗi module.
- Chữ mới phải có bản dịch VI/EN theo cơ chế hiện có. Không hard-code chuỗi giao diện mới rải rác nếu có thể đưa vào từ điển dịch.

### 9.2. Độ ổn định, ít bug và hạn chế ảnh hưởng chéo
- Nguyên tắc **minimal-diff**: chỉ sửa đúng module/khối liên quan; không viết lại toàn bộ ứng dụng, không đổi tên biến/API/route/bảng/field đang được dùng nếu chưa phân tích mọi nơi phụ thuộc.
- Giữ tương thích ngược với dữ liệu cũ và các hàm public như `window.hx.*`, `window.HXI`, `HXG`, `HXD`, `PAYX`, `window.calc`, route và event handler hiện hữu.
- Trước khi sửa phải tìm tất cả nơi định nghĩa, gọi và phụ thuộc vào hàm/field bị tác động. Không suy luận chỉ từ tên biến hoặc tài liệu cũ.
- Không nuốt lỗi bằng `catch{}` hoặc biến lỗi thành dữ liệu rỗng một cách im lặng. Có thể cho module không thiết yếu hoạt động tiếp khi module phụ bị lỗi, nhưng phải ghi nhận lỗi và hiển thị cảnh báo đúng chỗ.
- Phân biệt rõ: lỗi chặn nghiệp vụ (fail), dữ liệu/thiết lập cần chú ý (warn), thao tác thành công (success). Không hiển thị cảnh báo giả hoặc để cảnh báo cũ tiếp tục tồn tại sau khi đã khắc phục.
- Các thao tác ghi dữ liệu phải có trạng thái đang lưu, khóa nút tránh gửi lặp, kiểm tra đầu vào, phản hồi thành công/thất bại và xử lý cache sau khi ghi. Chỉ retry tự động với thao tác an toàn/idempotent.
- Thao tác nguy hiểm như xóa hàng loạt, nhập đè, chốt/mở chốt lương, khôi phục sao lưu hoặc thay đổi quyền phải có xác nhận, mô tả phạm vi ảnh hưởng và phương án khôi phục.
- Không tuyên bố “đã kiểm thử” nếu chỉ mới đọc code. Ghi rõ kiểm thử nào đã chạy, kiểm thử nào chưa thể chạy (đặc biệt trình duyệt thật, Supabase thật và dữ liệu production).

### 9.3. Đồng bộ dữ liệu và tính nhất quán
- Supabase/PostgreSQL là nguồn dữ liệu chuẩn. Cache phía trình duyệt chỉ là bản phục vụ giao diện, không được coi là nguồn dữ liệu chính.
- Sau insert/update/delete/import/approve, phải cập nhật hoặc vô hiệu hóa cache liên quan; các màn hình dùng chung dữ liệu phải đọc cùng một quy tắc và không hiển thị số liệu cũ.
- Tránh tải lại toàn bộ hệ thống cho thao tác nhỏ. Ưu tiên tải theo module, theo trang, theo kỳ và chỉ lấy những cột cần thiết.
- Các danh sách lớn phải có phân trang/giới hạn có kiểm soát; không giả định `limit(5000)` là toàn bộ dữ liệu. Phải thể hiện rõ khi dữ liệu bị giới hạn.
- Import và đồng bộ phải có khóa định danh ổn định, kiểm tra trùng, báo số dòng hợp lệ/bị bỏ qua/lỗi, hỗ trợ chạy lại an toàn và không tạo bản ghi trùng.
- Không dùng cập nhật lạc quan nếu không có rollback khi server từ chối. Với dữ liệu nhiều người cùng sửa, cần xử lý xung đột/phiên bản hoặc cập nhật có điều kiện.
- Công thức, tham số luật, bảng lương, phiếu lương, báo cáo và file chuyển khoản phải thống nhất nguồn dữ liệu/kỳ áp dụng. Không tự tạo một công thức riêng ở mỗi màn hình.

### 9.4. Bảo mật và quyền truy cập
- Mọi quyền truy cập dữ liệu phải được bảo vệ tại PostgreSQL bằng RLS/policy và/hoặc RPC/Edge Function có kiểm tra quyền phía server. Ẩn nút ở frontend **không phải** là biện pháp bảo mật.
- Mặc định từ chối (deny by default), cấp quyền tối thiểu theo vai trò, người dùng, công ty/phòng ban và phạm vi hồ sơ. Chỉ mở `USING (true)` cho dữ liệu thực sự công khai với toàn bộ người dùng đã xác thực sau khi đánh giá phân loại dữ liệu.
- Phân loại tối thiểu: dữ liệu công khai nội bộ; dữ liệu cá nhân; dữ liệu nhạy cảm (lương, ngân hàng, MST/CCCD, bảo hiểm, hồ sơ kỷ luật); dữ liệu cấu hình/quản trị. Mỗi loại phải có quy tắc đọc/ghi/xuất riêng.
- Kiểm tra cả `USING` và `WITH CHECK` cho SELECT/INSERT/UPDATE/DELETE. Policy UPDATE phải kiểm soát cả bản ghi trước cập nhật lẫn dữ liệu sau cập nhật; không dùng `WITH CHECK (true)` cho luồng nghiệp vụ nhạy cảm.
- Luồng phê duyệt, chốt lương, cấp mã, thay đổi quyền và các chuyển trạng thái quan trọng phải được xác thực ở server/RPC trong một giao dịch; không tin `status`, `step_idx`, `steps`, `requester` hoặc `role` do trình duyệt gửi lên.
- Với phê duyệt: server xác định người đang có quyền duyệt, kiểm tra đúng bước hiện tại, trạng thái còn pending, không cho tự ý bỏ qua bước hoặc sửa người duyệt; xử lý đồng thời bằng khóa/cập nhật có điều kiện; lưu người duyệt, thời điểm, quyết định và lý do vào lịch sử không thể sửa tùy tiện.
- Hàm `SECURITY DEFINER` phải đặt `search_path` an toàn, schema-qualify object, kiểm tra `auth.uid()`/quyền rõ ràng và chỉ cấp EXECUTE cho role cần thiết. Không dùng hàm definer để vô tình vượt RLS.
- Không đưa Supabase `service_role`, private API key, token quản trị hoặc bí mật tích hợp vào `index.html`, GitHub, mã chạy phía trình duyệt hay localStorage. Publishable/anon key chỉ được coi là an toàn khi RLS và quyền cấp bảng đã đúng.
- Token Google Drive/Gemini và bí mật bên thứ ba cần được đánh giá; ưu tiên secret phía server/Edge Function. Nếu còn lưu localStorage thì phải ghi rõ rủi ro XSS và không dùng cho bí mật có quyền cao.
- Không ghi mật khẩu, token, CCCD, số tài khoản, dữ liệu lương chi tiết hoặc bí mật khác vào console/log/audit. Audit chỉ lưu thông tin tối thiểu cần thiết, có phân quyền đọc.
- Sao lưu/khôi phục phải được kiểm soát quyền, kiểm tra cấu trúc và phạm vi dữ liệu, không cho phép người dùng thường xuất toàn bộ dữ liệu ngoài quyền RLS của họ.

### 9.5. Quy tắc SQL và thay đổi cơ sở dữ liệu
- Chỉ viết SQL khi cần. Trước đó phải kiểm tra schema, kiểu dữ liệu, khóa, index, foreign key, policy, grant, trigger, RPC và nơi ứng dụng đang sử dụng.
- Không đoán tên bảng/cột/role hoặc dữ liệu thật. Nếu chưa truy cập được Supabase, phải ghi rõ SQL là bản dự thảo chưa xác minh và không được khẳng định đã triển khai.
- Mọi thay đổi DB phải có file migration riêng, tên/số thứ tự rõ ràng, mô tả mục đích, điều kiện tiên quyết, tác động, bước kiểm tra sau chạy và rollback. SQL nên idempotent khi phù hợp; không dùng `DROP`, xóa dữ liệu hoặc đổi kiểu có nguy cơ mất dữ liệu nếu chưa có kế hoạch bảo toàn.
- Với thay đổi policy, phải rà soát policy hiện có trước khi tạo/sửa; tránh vô tình xóa chính sách do module khác sử dụng. Kiểm thử bằng các phiên user/role khác nhau, không chỉ tài khoản HR.
- Không tự chạy SQL trên production, thay đổi RLS, xóa dữ liệu hoặc migration phá hủy nếu chưa được chủ dự án cho phép rõ ràng. Có thể soạn file SQL để chủ dự án xem và chạy.
- Thay đổi lương, thuế, BHXH/BHYT/BHTN, OT hoặc quy tắc pháp lý phải có ngày hiệu lực, nguồn tham chiếu, test case tính tay và so sánh trước/sau. Không tự áp dụng tham số mặc định để chốt lương khi thiếu dữ liệu luật bắt buộc.

### 9.6. Hiệu năng và khả năng bảo trì
- Không gọi `load()` toàn hệ thống trong thao tác cục bộ. Tải lười theo module; dùng select projection, filter phía DB, pagination, index phù hợp và debounce cho tìm kiếm.
- Tránh N+1 query, gọi cùng một bảng nhiều lần trong một lần render, render lại toàn ứng dụng khi chỉ một component cần cập nhật, và setTimeout để che lỗi thứ tự nạp.
- Không thêm thư viện nặng nếu tính năng có thể làm gọn bằng nền tảng hiện có. Ưu tiên công cụ miễn phí, ít phụ thuộc và dễ bảo trì.
- Không tách kiến trúc khỏi single-file source hiện tại khi chưa có kế hoạch chuyển đổi được kiểm thử. Nếu đề xuất tách module, phải chứng minh lợi ích, thứ tự chuyển và cơ chế rollback trước.
- SQL index chỉ thêm khi có truy vấn thực tế hỗ trợ; tránh index trùng hoặc quá nhiều index làm chậm ghi.

### 9.7. Quy trình làm việc bắt buộc cho AI tiếp theo
1. Đọc file này trước, sau đó chỉ đọc đúng đoạn mã/SQL liên quan. Kiểm tra lại trạng thái repo/branch/commit mới nhất trước khi sửa.
2. Tóm tắt ngắn: mục tiêu, module bị ảnh hưởng, phụ thuộc, rủi ro và cách kiểm thử. Không hỏi lại điều đã ghi rõ ở đây.
3. Ưu tiên sửa nhỏ, độc lập, dễ rollback. Không thay đổi đồng thời nhiều module nếu không cần thiết.
4. Với code: kiểm tra số lần xuất hiện của đoạn thay thế; assert đúng số lượng trước khi ghi; giữ nguyên phần không liên quan.
5. Sau sửa: kiểm tra cú pháp từng script block bằng `node --check`; chạy test hàm thuần; kiểm tra VI/EN; kiểm tra diff để chắc không xóa nhầm hoặc thay đổi ngoài phạm vi.
6. Nếu có SQL: rà soát schema/policy và tạo migration/rollback; không chạy trên DB production khi chưa được cho phép.
7. Kiểm tra lại commit/branch và file đã cập nhật. Báo rõ file nào thay đổi, nội dung thay đổi, test đã chạy, test chưa chạy và rủi ro còn lại.
8. Không tuyên bố hoàn tất nếu chưa xác minh ghi file/commit thành công. Không tự tạo file rác, file backup trùng hoặc tài liệu không được yêu cầu.

## 10. CÁC ĐIỂM KIỂM TOÁN ĐÃ PHÁT HIỆN — PHẢI XÁC MINH VÀ XỬ LÝ THEO ƯU TIÊN

Các ghi chú dưới đây được đọc từ mã nguồn/SQL trên nhánh `main` tại thời điểm cập nhật tài liệu. Đây là phát hiện ở cấp code, **không thay thế việc kiểm tra schema/RLS đang chạy thực tế trên Supabase**.

### Ưu tiên P0 — Bảo mật luồng phê duyệt
- Trong `08_ops.sql`, policy `appr_flows_update` dùng `WITH CHECK (true)`; điều kiện `USING` chỉ kiểm tra người dùng là HR hoặc có tên trong mảng `steps`. Cần đánh giá nguy cơ người duyệt sửa được các trường nhạy cảm như `requester`, `steps`, `step_idx`, `status`, `data`, `closed_at`.
- Frontend `hx-ops` đang đọc dữ liệu, kiểm tra `canAct(f)`, sau đó gửi `steps/step_idx/status` qua `HXD.save`. Kiểm tra ở frontend không đủ để bảo vệ chuyển trạng thái; cần RPC server-side và kiểm tra đồng thời.
- Rà soát policy INSERT/SELECT của `appr_flows`, tính hợp lệ của JSON `steps`, và trường hợp `steps` rỗng/sai định dạng. Kiểm thử người gửi, người duyệt đúng bước, người duyệt sai bước, HR và tài khoản không liên quan.

### Ưu tiên P1 — Dữ liệu, tải trang và cache
- `load()` trong lõi hiện truy vấn nhiều bảng song song bằng `select('*')`; cần đo thời gian và tách tải theo module, chỉ lấy cột cần thiết, phân trang khi dữ liệu lớn.
- `HXD.load()` đang dùng `order('id').limit(5000)`; giới hạn này có thể làm thiếu dữ liệu khi bảng lớn. Phải thêm pagination hoặc cursor và trạng thái báo còn dữ liệu.
- `HXD` cache có thể giữ dữ liệu cũ nếu nhiều màn hình cùng dùng bảng hoặc nhiều người sửa đồng thời. Mỗi luồng ghi phải đồng bộ/invalidate cache liên quan sau khi server xác nhận.
- Các nghiệp vụ import, đồng bộ hợp đồng, tạo OT, nhập dữ liệu biến lương và backup/restore cần kiểm tra chạy lặp, chống trùng, xử lý lỗi giữa chừng và báo cáo dòng thành công/thất bại.

### Ưu tiên P1 — Kiểm soát dữ liệu luật và bảng lương
- `PAYX.compute()` có các giá trị mặc định khi thiếu tham số luật. Cần phân loại tham số bắt buộc/không bắt buộc; không cho chốt lương hoặc xuất file chi trả chính thức khi tham số bắt buộc thiếu, hết hiệu lực hoặc chưa được xác minh.
- Bộ tự kiểm tra hiện có 3 ca lương; cần mở rộng test theo loại hợp đồng, thuế, người phụ thuộc, ngừng đóng bảo hiểm, OT ngày thường/ngày nghỉ/ngày lễ, khoản miễn thuế, kỳ hiệu lực và làm tròn. Test phải đối chiếu nguồn luật/kết quả tính tay.
- Kiểm tra tính nhất quán giữa bảng lương, phiếu lương, quyết toán thuế, báo cáo BHXH và file chuyển khoản; cùng một kỳ phải dùng chung một snapshot/kết quả đã chốt.

### Ưu tiên P1 — Bí mật và dữ liệu cá nhân
- Tài liệu/mã nguồn cho thấy token Gemini và thông tin token Google Drive được lưu ở localStorage. Rà soát quyền, thời hạn và phạm vi token; ưu tiên chuyển secret có quyền cao sang Edge Function/server-side.
- Rà soát các màn export/backup để chắc rằng quyền RLS lọc đúng dữ liệu, đặc biệt lương, tài khoản ngân hàng, MST, CCCD và hồ sơ nhân sự.
- Kiểm tra chính sách đọc công khai nội bộ `USING (true)` trong các bảng mở rộng; chỉ giữ nếu dữ liệu đó thực sự được phép cho mọi tài khoản authenticated.

### Ưu tiên P2 — Nhất quán phiên bản và kiểm thử
- `index.html` có meta `hr-build=2026-11-19.1`, trong khi đoạn cuối đặt `window.HR_BUILD='2026-12-08.1'`. Cần chuẩn hóa thành một nguồn phiên bản duy nhất và đồng bộ tài liệu.
- Chỉ có nhánh `main` được nhìn thấy trong lần kiểm tra này; trước khi phát triển cần cân nhắc nhánh làm việc riêng, PR/diff và rollback thay vì sửa trực tiếp main.
- Chưa có kết quả kiểm thử trình duyệt thật hoặc xác minh DB production trong lần rà soát này. Không được coi những phần đó là đã đạt.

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

## 11. NHẬT KÝ TRIỂN KHAI — NHÁNH HARDENING PHÊ DUYỆT (2026-12-21)

Nhánh làm việc: `hardening/approval-flow-2026-12-21`. Không sửa nhánh `main`.

### Thay đổi trong nhánh
- `08_ops.sql`:
  - Sửa SELECT policy để tránh gọi `jsonb_array_elements` trên dữ liệu không phải JSON array.
  - Chuyển UPDATE policy thường sang HR-only; thêm restrictive UPDATE policy để ngăn permissive policy cũ vô tình mở quyền cho người duyệt.
  - Thêm trigger kiểm tra request mới: requester là người đăng nhập, trạng thái bắt đầu `pending`, step index bằng 0, chain là JSON array không rỗng, từng approver có UUID hợp lệ, không trùng và không phải người gửi; chuỗi duyệt phải khớp `manager_id` trong `profiles`, bước cuối (nếu có) phải là HR.
  - Thêm RPC `public.hx_approval_decide(bigint, boolean, text)`: xác thực phiên đăng nhập, khóa bản ghi `FOR UPDATE`, kiểm tra trạng thái/bước/người duyệt hiện tại, bắt buộc lý do từ chối, ghi người thực hiện và thời gian, cập nhật bước/trạng thái trong cùng giao dịch.
  - Thu hồi EXECUTE khỏi PUBLIC/anon và chỉ cấp cho authenticated.
- `index.html`:
  - Chuyển nút duyệt/từ chối từ `HXD.save('appr_flows', ...)` sang `sb.rpc('hx_approval_decide', ...)`.
  - Chặn nhấn lặp trong khi yêu cầu đang chạy; cập nhật cache từ dữ liệu server trả về.

### Trạng thái xác minh
- Đã xác minh Supabase project ref `mpbderzyyldygoqlgzxk` ở trạng thái `ACTIVE_HEALTHY`; database PostgreSQL 17.12.
- Đã đọc metadata bảng `public.appr_flows`: các cột `id bigint`, `kind text`, `title text`, `amount numeric`, `requester uuid`, `steps jsonb`, `step_idx integer`, `status text`, `data jsonb`, `created_at timestamptz`, `closed_at timestamptz`.
- Đã đọc định nghĩa `public.hx_is_hr()`: hàm kiểm tra `profiles.id = auth.uid()` và `role = 'hr'`; logic role dùng trong các RPC/trigger mới khớp hàm hiện có.
- Đã xác minh cấu trúc frontend hiện dùng server RPC cho submit và decision, không còn `HXD.save('appr_flows', ...)` ở luồng gửi/duyệt.
- GitHub Actions runs `50868534074` (push) và `50868543968` (pull_request) thành công; cả parse JavaScript inline và contract checks đều pass cho migration phê duyệt. Migration `10_security_hardening.sql` mới được bổ sung sau đó và đang chờ CI.
- Kiểm tra CI hiện là static contract check. Chưa có PostgreSQL integration test hoặc kiểm thử trình duyệt tương tác thật.
- Tại thời điểm ghi chú ban đầu, chưa chạy migration/DDL và PR chưa merge. Trạng thái mới nhất được đối chiếu tại mục 14: PR #1 đã merge; live catalog hiện có một số RPC/RESTRICTIVE policies và ACL guards tương ứng. Không có migration history ghi nhận; không suy đoán người triển khai.

### Điều kiện trước khi merge/triển khai
1. Kết nối đúng Supabase project ref `mpbderzyyldygoqlgzxk` và xác minh trạng thái ACTIVE_HEALTHY.
2. Đọc schema thật, tất cả policy hiện có, quyền bảng, hàm `hx_is_hr()`, trigger và kiểu dữ liệu của `appr_flows`.
3. Kiểm tra mọi permissive/restrictive policy hiện hữu; xác nhận restrictive guard không vô tình chặn luồng HR hợp lệ.
4. Chạy migration trên môi trường thử nghiệm trước. Kiểm thử tối thiểu: người gửi không tự duyệt; người duyệt đúng bước duyệt được; người không liên quan bị từ chối; người duyệt sai bước bị từ chối; hai request duyệt đồng thời chỉ có một request thành công; HR xử lý đúng quyền; request mới sai chain bị từ chối.
5. Chỉ sau khi test pass mới triển khai production và kiểm tra lại app.

- Security Advisor latest snapshot ghi nhận 9 SECURITY DEFINER function có thể gọi bởi anon, 18 có thể gọi bởi authenticated, 8 bảng RLS bật nhưng chưa có policy, 8 hàm mutable search_path và 146 cảnh báo multiple permissive policies. Các cảnh báo cần phân loại theo từng hàm/bảng; không bulk revoke vì có thể làm hỏng trigger/RPC hợp lệ. Live ACL hiện đã hạn chế `update_user_role(uuid,text)` về postgres/service_role; `maintenance_reset(text[])` chỉ còn authenticated/service_role và hàm tự kiểm tra role HR.
- Live catalog hiện cho thấy các trigger-only SECURITY DEFINER functions đã bị thu hồi EXECUTE từ PUBLIC/anon/authenticated; trigger vẫn hiện diện và ACL còn postgres/service_role. Đây là trạng thái đọc trực tiếp từ catalog, không khẳng định ai đã áp dụng hoặc qua đường nào.


## 10. ĐỊNH HƯỚNG SẢN PHẨM ĐA NGÀNH
- HR Portal được định hướng thành HRMS đa ngành: Core HR dùng chung + capability packs tùy chọn + policy/workflow cấu hình theo tổ chức.
- Tài liệu kiến trúc chuẩn: `PRODUCT_ARCHITECTURE_MULTI_SECTOR.md` (phạm vi Core HR, domain packs, cấu hình, phân quyền, lộ trình và tiêu chí nghiệm thu).
- Không hard-code nghiệp vụ bệnh viện/cơ quan công lập vào Core HR; chỉ bật khi tổ chức chọn domain pack tương ứng.
- Chưa thay đổi schema hoặc dữ liệu production. Trước khi thêm organization/tenant scope phải kiểm kê toàn bộ bảng, RPC, RLS, Storage, báo cáo và luồng import/export; cần migration tương thích ngược và kiểm thử phân tách tenant.

- First multi-sector foundation UI change: Company Profiles can now record organization type, jurisdiction and optional domain-pack metadata in the existing JSONB `info` field. This is profile metadata only; it does not yet toggle modules or permissions. No database schema or production data was changed.
- Current capability and gap inventory: `CURRENT_CAPABILITY_INVENTORY.md`.


## 12. TIẾP TỤC CORE HR + RLS REVIEW (2026-12-22)

- Thêm `HR_PORTAL_MASTER_CAPABILITY_BLUEPRINT.md`: danh mục mục tiêu HRMS đa ngành.
- Thêm `CORE_HR_DOMAIN_MODEL.md`: kiểm kê các bảng Core HR hiện hữu và mô hình logic tương lai cho nhiều quan hệ lao động, assignment, position, sự kiện nhân sự; giữ nguyên profiles/auth ID làm neo tương thích.
- Thêm `CORE_HR_ACCEPTANCE_TEST_MATRIX.md`: ca kiểm thử lifecycle, hồ sơ, tài liệu, vị trí/điều chuyển, đa ngành và RLS.
- Read-only Supabase inspection phát hiện `public.contracts` có permissive policy `Allow all access to contracts` với `USING(true)`, role `public`, command `ALL`. Policy permissive kết hợp OR nên policy hẹp hơn không tự vô hiệu hóa quyền rộng này.
- Thêm draft `11_contracts_additive_guard.sql` với hai policy RESTRICTIVE mới: deny anon và giới hạn authenticated (nhân viên đọc hợp đồng của mình, HR quản lý); giữ nguyên policy hiện hữu. Draft chưa chạy, cần test RLS bằng anon/employee/HR trong môi trường non-production.
- Cập nhật migration safety audit và capability inventory; mở rộng CI additive-only scanner để kiểm tra SQL 11 và xác nhận nội dung guard.
- PR #1 đã được merge vào `main` (merge commit `dc6ad7d6205343353fbde46ebd04fb9019215d3c`).
- Read-only live catalog hiện cho thấy restrictive guards của `contracts`, RPCs/phân quyền approval và RLS policies của `work_shifts` đã hiện diện. Migration history không có bản ghi; không suy đoán ai triển khai hoặc bằng cách nào.
- Cần kiểm thử PostgreSQL/RLS thật theo JWT roles, concurrency và browser E2E; không được coi CI tĩnh hoặc catalog presence là xác minh runtime.


## 13. KIỂM TOÁN SECURITY DEFINER (2026-12-22)

- Read-only catalog query: 27 SECURITY DEFINER functions trong schema public.
- `handle_new_user()` lấy `raw_user_meta_data.role`, nhưng live catalog có trigger `trg_force_signup_role` BEFORE INSERT trên `profiles`; `force_signup_role()` đặt role thành `nv` nếu `auth.uid()` null hoặc caller không phải HR/Admin. Đây là guard hiện hữu có vẻ chặn tự gán HR khi signup. Cần test non-production bằng Auth signup giả mạo role và luồng HR tạo tài khoản; không tự ý thay thế function.
- Phát hiện ưu tiên: `team_calendar()` trả tên nhân viên, ngày nghỉ, trạng thái của nhiều người. Live ACL mới nhất chỉ cho authenticated/service_role, không cho PUBLIC/anon; frontend hiện gọi RPC này khi tải app. Tiếp tục đánh giá phạm vi dữ liệu nghỉ được hiển thị cho toàn bộ người dùng authenticated.
- Các trigger-only functions, RLS helper, maintenance reset, recruitment intake và legacy role RPC được phân loại trong `SECURITY_DEFINER_FUNCTION_AUDIT.md`.
- Thêm CI check `scripts/check-security-audit.cjs` để giữ các phát hiện trọng yếu và ngăn việc thu hồi quyền handle_new_user thiếu kiểm thử.
- Không thay đổi function, trigger, ACL, schema hoặc dữ liệu production.


## 14. ĐỐI CHIẾU CATALOG LIVE SAU CÁC BẢN DRAFT (2026-12-22)

- Project Supabase `mpbderzyyldygoqlgzxk` đang ACTIVE_HEALTHY, PostgreSQL 17.12.
- Live catalog hiện khớp các object quan trọng trong draft SQL 10/11/12/13:
  - Trigger-only SECURITY DEFINER functions và `update_user_role(uuid,text)` không còn EXECUTE cho client roles.
  - `maintenance_reset(text[])` chỉ cho authenticated/service_role; `team_calendar()` chỉ cho authenticated/service_role.
  - `contracts` có restrictive policies: anon deny; authenticated owner-read/HR-write.
  - `work_shifts` có authenticated read và HR/Admin management policies.
  - `hx_approval_submit` và `hx_approval_decide` tồn tại, search_path rỗng, EXECUTE authenticated/service_role; restrictive HR-only INSERT/UPDATE guards hiện diện.
- Live `appr_flows` vẫn còn permissive UPDATE policy cũ với `WITH CHECK true`, nhưng restrictive HR-only guard giới hạn UPDATE trực tiếp cho HR. SELECT policy vẫn gọi `jsonb_array_elements(steps)` mà chưa kiểm tra JSON type.
- `appr_flows` hiện có 0 dòng; chưa thực hiện kiểm thử quyết định, concurrency hoặc browser E2E bằng dữ liệu tổng hợp.
- `handle_new_user()` vẫn đọc `NEW.raw_user_meta_data->>'role'` và không có pinned search_path, nhưng trigger `trg_force_signup_role` đang enabled và gọi `force_signup_role()`, ép role `nv` khi `auth.uid()` null hoặc caller không phải HR/Admin. Guard này có vẻ giảm thiểu role escalation; vẫn cần kiểm thử signup thực tế bằng tài khoản tổng hợp trong non-production.
- `team_calendar()` không có quyền anon/PUBLIC, nhưng vẫn trả thông tin nghỉ của nhiều nhân viên cho authenticated users; cần đánh giá nguyên tắc tối thiểu hóa dữ liệu.
- Supabase migration history trả về rỗng. Catalog chứng minh trạng thái hiện tại nhưng không xác định người thực hiện hoặc phương thức triển khai.
- Lần đối chiếu này chỉ chạy truy vấn SELECT trên catalog/metadata và đếm số dòng bảng approval; không đọc hồ sơ nhân viên, không ghi dữ liệu, không thay đổi schema/ACL.


- `submit_application(...)` is a public SECURITY DEFINER recruitment RPC with anon EXECUTE. It checks a 16-character form_key in RLS-protected `app_settings`; the secret value was not read. No rate limit/CAPTCHA is visible in its function body and no callsite exists in `index.html`. Confirm the external form before changing anon access; add abuse protection if it remains public.


## 14. NHẬT KÝ 2026-12-22 (Claude), build `2026-12-22.3`

**Đã chạy trên Supabase `mpbderzyyldygoqlgzxk`:** ép vai trò `nv` khi người không phải HR tạo hồ sơ; chặn quyền mở trên `contracts`; cài `hx_approval_submit/decide` và guard `appr_flows`; phần quyền hàm (SQL 10, trừ việc authenticated vẫn gọi được `maintenance_reset`) và policy `work_shifts` (SQL 12). Các ghi chú "chưa chạy" ở mục 12–13 về SQL 10–13 đã cũ. `team_calendar()` kiểm tra lại: anon không gọi được.

**Đã chạy tiếp (migration `hx_records_and_utilities`):** nội dung của `15_hospital_tools.sql` + `16_utilities.sql` gộp một lần. KHÔNG chạy lại hai file này. Đã thử quyền bằng giao dịch hủy: nhân viên không tự đặt/đổi trạng thái, không tự tạo khen thưởng, không xóa, không thấy bản ghi người khác, ký được văn bản của mình.
Hoàn tác (mất dữ liệu bảng): `drop function public.hx_sign(bigint,text), public.hx_set_status(bigint,text); drop table public.hx_records; drop function public.hx_records_stamp(), public.hx_records_status_guard();`

**Giao diện (khối `[hx-records]` cuối `index.html`):** chấm công GPS, lịch trực, ký điện tử, quét lưu hồ sơ, chứng chỉ, tạm ứng/công tác, cấp phát tài sản, yêu cầu hỗ trợ, đặt phòng/xe, bàn giao, sự cố, khen thưởng/kỷ luật, tổng quan tiện ích; tìm nhanh, xuất CSV, xem thêm, trạng thái xử lý. Mục menu thêm trong `GR` và `SHARED`.

**Chưa kiểm thử:** trình duyệt thật, đăng ký tài khoản thật. **Còn thiếu:** chấm công QR, đối chiếu khoảng cách GPS, chống trùng lịch phòng/xe, bật/tắt theo ngành, bản tiếng Anh cho nội dung bên trong trang mới.

**Việc tay:** tắt "Allow new users to sign up"; tải `index.html` và file này lên repo.

**PR đang mở (7–10):** đã chạy SQL của PR 8 (`appr_flows_read`) và PR 9 (`profiles` chỉ HR được UPDATE trực tiếp; nhân viên tự sửa qua `update_my_profile`), thử bằng giao dịch hủy. SQL PR 10 (quản lý xem cả tuyến dưới, gồm tạm ứng lương) CHƯA chạy, chờ chủ dự án quyết định. Việc bấm Merge trên GitHub do chủ dự án làm.

**Build `2026-12-22.4`:** thêm Xin giấy xác nhận, Văn phòng phẩm & vật tư, Đăng ký suất ăn (migration `hx_more_request_kinds`: mở rộng `hx_records_kind_check`, policy `hxr_add_requests2`, cập nhật `hx_set_status`); lọc theo tháng và trạng thái; in phiếu. Chưa thử trên trình duyệt.

**Build `2026-12-22.5`:** thêm trang Ghép câu nhanh (`hxText`): bấm chọn câu mẫu, sao chép; mẫu lưu trong trình duyệt (`localStorage` khóa `hx_tpl`), không ghi vào database, không chứa thông tin người bệnh. Không cần SQL. Chưa thử trên trình duyệt.

**SQL PR 10 đã chạy (migration `pr10_manager_reporting_line_read_without_advances`):** quản lý xem được hồ sơ, chấm công, nghỉ phép, tăng ca, ca làm, đào tạo của toàn tuyến dưới; KHÔNG gồm `salary_advances` (khác với file 16 trong PR, đừng chạy lại file đó). Đã thử nhân viên không có cấp dưới không thấy hồ sơ/đơn phép người khác; chiều quản lý chưa thử vì chưa có quản lý vai trò `nv`.
Hoàn tác: `drop policy` 6 policy `*_manager_reporting_line_read_20261222` rồi `drop function public.hr_is_manager_of_v2(uuid);`

**Build `2026-12-22.6`:** Việc hôm nay (lưu trên trình duyệt), tìm và mở trang (Ctrl+K / nút ở Tổng quan tiện ích), HR giao một lần cho nhiều người, Hoàn tất hàng loạt, Điền như lần trước. Không cần SQL. Đã chạy thử khối mới bằng Chromium với dữ liệu giả, không lỗi JS; chưa thử trên web và database thật.

**Build `2026-12-22.7`:** đặt phòng/xe có ô tên phòng/biển số; database chặn duyệt hai lịch trùng giờ (migration `hx_booking_no_overlap`, đã thử bằng giao dịch hủy). Hoàn tác: `drop trigger hx_book_no_overlap on public.hx_records; drop function public.hx_book_no_overlap();`. Tạm dừng thêm tính năng để chủ dự án dùng thử. Chưa làm: chấm công QR, đối chiếu khoảng cách GPS (cần tọa độ cơ quan), bật/tắt theo ngành.

**Build `2026-12-22.8`:** trang Trợ lý nhân sự (`hxSmart`), chỉ đọc: hợp đồng sắp hết hạn, hết thử việc, sinh nhật, kỷ niệm vào làm, đơn/phiếu/yêu cầu chờ xử lý, hồ sơ thiếu thông tin, nhân sự theo phòng ban. Không cần SQL. Đã chạy bằng Chromium với dữ liệu giả; chưa thử với dữ liệu thật.

**Build `2026-12-22.9`:** trang Sao lưu dữ liệu (`hxBackup`, chỉ HR chế độ quản lý): tải 113 bảng về một file JSON. Không gồm `password_otps`, `hr_code_counters`, `app_settings`, tài khoản đăng nhập, Storage, cấu trúc database. Chưa có công cụ khôi phục. Bảng mới sau này phải thêm vào `TABLES`. Đã thử bằng dữ liệu giả. Chưa có môi trường thử riêng; tách nhiều công ty, chữ ký số, ngân hàng/BHXH/thuế chưa làm.

**Kiểm thử 2026-12-22 (không đổi mã, build vẫn 22.9):** Chromium với Supabase giả, mở 139 route ở cả hai chế độ, không có lỗi JS chưa bắt. 20 trang mới hiển thị được, không tràn ngang ở 375px. Quan sát: ở 375px menu chiếm trọn màn hình đầu (ảnh chụp giả lập), cần kiểm tra trên điện thoại thật. Chưa kiểm tra lưu dữ liệu, quyền và dữ liệu thật qua giao diện. Môi trường thử: chờ `schema.sql`.

**Build `2026-12-22.10`:** thêm module `hxDesk` — Bàn làm việc thông minh (không cần SQL, không ghi Supabase): việc cá nhân theo tài khoản/trình duyệt; lọc hôm nay/quá hạn/7 ngày/hoàn tất; thêm/sửa/xóa/đánh dấu hoàn tất; thống kê hạn và nhắc trong ứng dụng khi mở trang; 8 checklist quy trình mẫu (tuyển dụng, tiếp nhận, thử việc, gia hạn HĐ, chốt công-lương, biến động BHXH, nghỉ việc, rà soát tháng); xuất/nhập JSON riêng cho danh sách này. Đã cập nhật VI/EN cho module, menu, `meta hr-build` và `window.HR_BUILD` thành `2026-12-22.10`. Dữ liệu chỉ lưu localStorage theo user ID; không đồng bộ giữa thiết bị và không được dùng để lưu dữ liệu nhân sự nhạy cảm. Chưa kiểm thử trình duyệt thật hoặc đồng bộ dữ liệu production; cần kiểm tra giao diện desktop/mobile, quyền truy cập HR và import/export trước khi triển khai. Không thay đổi schema, RLS, RPC hoặc dữ liệu Supabase.


## 10. AI Thesis & Report Studio — build 2026-12-22.11
- Route: `thesisStudio`, menu group Công việc & mục tiêu.
- Hỗ trợ tạo nhiều dự án báo cáo/luận văn, đề cương mẫu nhiều chương, soạn từng mục, đếm từ, lưu bản thảo cục bộ theo tài khoản đăng nhập hiện tại, thư viện tham khảo, sao lưu/nhập JSON, xuất DOCX và PDF.
- Prompt hỗ trợ AI có thể sao chép sang AI được kết nối; module không tự gọi mô hình AI và không được mô tả là đã sinh nội dung AI nếu chưa có connector/API an toàn.
- Không tạo hoặc sửa bảng Supabase, không đọc dữ liệu nhân sự/lương, không thay đổi RLS/RPC. Bản thảo lưu localStorage trên trình duyệt; cần xuất JSON để sao lưu/chuyển máy.
- Chưa xác minh đầu ra DOCX/PDF bằng Microsoft Word/LibreOffice và trình duyệt thật. Cần test format thực tế trước khi nộp.
- Cảnh báo học thuật: không bịa dữ liệu, kết quả, nguồn hoặc DOI; người dùng phải xác minh tài liệu và tuân thủ quy định trường.
## 2026-12-22.11
- Thêm "Đào tạo liên tục" (giờ tín chỉ, mốc 120 giờ/5 năm), HR nhập, nhân viên chỉ xem. SQL: 16_cme_kind.sql (đã áp dụng). Chưa chạy thử trên trình duyệt.

## 2026-12-22.12
- Chặn sửa công/lương của kỳ có status locked ngay tại DB; thêm Khám sức khỏe, Tiêm chủng. SQL 17 (đã áp dụng).
- Chưa làm: xác thực 2 lớp, sao lưu tự động, kiểm tra từng dòng khi nhập Excel. Giao diện chưa thử trên trình duyệt.

## 2026-12-22.13 (Claude) — giao diện, dịch, báo cáo
Đã làm:
- Menu cá nhân gọn: mục chính căn trái (`.ni.gm`), "Tiện ích chung" thành lưới ô `.ni-grid` (2 cột; điện thoại 4 cột, mục chính 2 cột).
- Nút HR Workspace trên thanh đầu dùng gradient `#0a84ff → #5e5ce6`.
- Quỹ lương theo phòng ban: `dk.hbars` (thanh ngang, đủ tên), không còn nhãn "…".
- `analytics` và `rp`: tab "Tổng quan / Phân tích chi tiết" (`hx.dkTab`) thay vì xếp chồng hai báo cáo; giữ đủ lọc, xuất PDF/CSV, kéo thẻ.
- Sửa: cơ cấu loại nghỉ bị cắt còn 5 loại (tổng thiếu); trục số lặp; donut rỗng chồng chữ; biểu đồ chi tiết chữ quá nhỏ.
- Dịch: không dịch tên người, không dịch lẻ một từ trong cụm tiếng Việt (`trStr`); về VI trả lại nguyên văn (`trBack`).
- CSS của đợt này: `<style id="hr-fix-2026-12-22-13">` ngay trước `<body>`. Không đổi DB/RLS.

Kiểm thử: `scripts/*.cjs` đạt; Chromium với Supabase giả ở 1440px và 390px (home, analytics, rp, đổi VI↔EN), không lỗi JS. Chưa thử với dữ liệu và tài khoản thật.

Còn lại: tên phòng ban/loại nghỉ do người dùng tự nhập chưa có trong `VI_EN` thì giữ tiếng Việt khi chọn EN.

## 2026-12-23 (Claude) — gộp PR 7–10 vào main
- Chỉ gộp file (tài liệu, SQL nháp, kiểm tra CI); không chạy SQL, không đổi database hay `index.html`.
- SQL 14/15/16 đã ghi chú ở đầu file: không chạy lại (trạng thái database lấy theo nhật ký ở trên, lần này chưa đối chiếu trực tiếp).
- Số 16 trùng tiền tố với `16_cme_kind.sql` (được nhắc ở bản .11 nhưng không có trong repo).

## 2026-12-23.1 (Claude) — kiểm tra từng dòng khi nhập Excel/CSV
- Khối `hx-import-check` (`window.hxImport`: `read`, `num`, `date`, `rowNo`, `review`) trước `</body>`.
- Áp dụng: mọi bảng `HXG` có `onImport` (khai cột bắt buộc bằng `req:[...]`), nhập thưởng/OT/phạt ở bảng lương, dữ liệu biến lương; nhập nhân viên thêm kiểm tra định dạng email.
- Báo số dòng Excel + lý do; cho nhập phần hợp lệ hoặc hủy; tải danh sách lỗi CSV. Bỏ qua dòng "TỔNG" của file xuất; sửa ngày bị lùi 1 ngày do múi giờ.
- Chưa áp dụng: đối chiếu Excel (chỉ đọc), Danh sách tổng hợp vẫn tự đếm dòng không khớp mã (kiểu số/ngày đã được kiểm tra).
- Đã thử bằng Chromium + Supabase giả (bảng lương, thang lương) và hàm đọc số/ngày; chưa thử ghi vào database thật. Không đổi DB.

## 2026-12-23.2 (Claude) — nhắc sao lưu định kỳ
- Thẻ nhắc trên trang chủ cho HR khi quá hạn (mặc định 7 ngày; chọn 7/14/30/tắt ở trang `hxBackup`); "Nhắc sau" hoãn 1 ngày. Khóa localStorage: `hx_backup_ts`, `hx_backup_every`, `hx_backup_snooze`; theo từng trình duyệt.
- Không tự tải file (tránh để dữ liệu lương trên máy ngoài ý muốn). Không đổi DB. Đã thử bằng Chromium + Supabase giả.
- Còn lại: xác thực 2 lớp (Supabase MFA TOTP, cần thử trên project thật trước khi đưa lên vì lỗi sẽ khóa đăng nhập), chấm công QR (cần đổi DB).

## 2026-12-23.3 (Claude) — 2 lớp, tự đăng xuất, chấm công QR
- 2 lớp (Supabase TOTP): bật ở trang Hồ sơ; cổng `mfaGate` trong `load()` chỉ hỏi tài khoản đã bật. Mất điện thoại: xóa dòng trong `auth.mfa_factors` của user đó.
- Tự đăng xuất khi không thao tác: mặc định 60 phút, chọn ở trang Hồ sơ (`hx_idle_min`).
- Chấm công QR: route `hxQr` (HR); cần chạy `18_qr_checkin.sql` (CHƯA CHẠY). QR không thay nút Check-in cũ, nên chưa bắt buộc có mặt tại chỗ; mã có thể bị chụp gửi người khác trong 1–2 phút.
- `19_mfa_enforce.sql` (CHƯA CHẠY): bắt mã 2 lớp tại database. Khôi phục mật khẩu của tài khoản bật 2 lớp sẽ hỏi mã trước.
- Đã thử: SQL 18/19 trên PGlite với bảng giả; giao diện trên Chromium với Supabase giả. CHƯA thử trên Supabase thật.

## LỘ TRÌNH "HR TOÀN DIỆN" (ưu tiên từ trên xuống)
1. Chủ dự án: tắt tự đăng ký nếu không cần; thử 2 lớp bằng một tài khoản; chạy SQL 18 rồi 19; đối chiếu lại RLS trên database thật.
2. Môi trường thử riêng (project Supabase thứ hai) để kiểm thử quyền theo vai trò.
3. Khôi phục từ bản sao lưu đầy đủ (hiện `hxBackup` chỉ tải về).
4. Bắt buộc chấm công tại chỗ (chỉ cho ghi công qua RPC QR/GPS) — cần quyết định nghiệp vụ.
5. Tích hợp ngân hàng/BHXH/thuế, chữ ký số hợp pháp: cần dịch vụ bên ngoài, thường có phí.

## 2026-12-23.4 (Claude) — khôi phục, khoảng cách GPS, khóa chấm công
- `hxBackup`: khôi phục từ file JSON, chỉ thêm dòng còn thiếu (không ghi đè/xóa; bỏ qua audit_log, hr_audit_log và bảng không có khóa). Khôi phục vào database trống: phải chỉnh lại sequence, và một số bảng/trigger có thể từ chối.
- `hxGps`: HR đặt vị trí cơ quan (localStorage `hx_office`, theo máy), hiện khoảng cách và ⚠️ ngoài 200 m. Chỉ để tham khảo, không chặn.
- `20_attendance_qr_only.sql`: TÙY CHỌN, CHƯA CHẠY; chủ dự án quyết định.
- Đã thử: SQL 20 trên PGlite; khôi phục và khoảng cách bằng Chromium + Supabase giả. CHƯA thử trên Supabase thật.
- Ngoài khả năng phiên này: project Supabase thử riêng, tích hợp ngân hàng/BHXH/thuế/chữ ký số. Còn lại: tiếng Anh bên trong các trang tiện ích, bật/tắt theo ngành, nhiều công ty.

## 2026-12-23.6 · Tiếng Anh trang tiện ích + tính năng theo ngành
- `VI_X` (trước `trStr`): bản dịch khớp nguyên đoạn, không thay từng phần. Chữ mới thêm vào đây. Câu mẫu ghi chú cố ý giữ tiếng Việt.
- Sửa: `<option>` không có `value` nay giữ giá trị gốc khi dịch (trước đó bản EN lưu chữ tiếng Anh).
- `<script id="hx-features">`: thẻ trong Cài đặt, ẩn tính năng theo ngành (chỉ ẩn menu). `21_feature_toggle.sql` CHƯA chạy; chưa chạy thì lưu trên từng máy.
- Đã test: Chromium 1280/390 px (Supabase giả), PGlite cho RLS. Chưa test Supabase thật.
- Còn lại: trang biểu mẫu/pháp lý (docHub, docGov…) vẫn tiếng Việt; trang cũ `backup` (Khôi phục) GHI ĐÈ dòng trùng id, khác `hxBackup` (chỉ thêm) — chờ chủ dự án quyết định; đa công ty, môi trường test, tích hợp ngân hàng/BHXH/thuế/chữ ký số cần việc ngoài phiên.

## 2026-12-23.7 · Tính năng theo lĩnh vực + loại hình doanh nghiệp
- `hx-features`: 19 lĩnh vực + 13 loại hình gợi ý ẩn mục (chỉ là gợi ý vận hành, không phải quy định pháp luật). Sửa gợi ý ở `IND`/`TYPE`, danh mục ở `F`.
- Lưu trong `hr_ui_config.hidden` cùng `i:<lĩnh vực>`, `t:<loại hình>`; không cần đổi SQL 21.
- `window.hxHidden` + `hxOff()` lọc menu nhóm, tab, ô tìm kiếm. Trang Hồ sơ công ty có nút dẫn sang thẻ này.
- Đã test Chromium 1280 (VI)/390 (EN) với Supabase giả. Chưa test Supabase thật.

## 2026-12-23.8 · Gộp Sao lưu & khôi phục (chủ dự án đã đồng ý)
- Route `backup` và `hxBackup` cùng một trang (`backupPage`). Bỏ khôi phục kiểu ghi đè; khôi phục chỉ thêm dòng còn thiếu, nhận cả file định dạng cũ.
- Phạm vi: toàn bộ / chỉ cấu hình (15 bảng) / tự chọn. Chỉ bản đầy đủ mới tính vào nhắc sao lưu. Thẻ sao lưu trong Cài đặt mở trang này.
- Đã test Chromium 1280 (VI)/390 (EN) với Supabase giả; chưa test dữ liệu thật.

## 2026-12-23.9 · Hướng dẫn quản trị + tiếng Anh giao diện trang biểu mẫu
- `HUONG_DAN.md`: sao lưu và chạy SQL 18–21.
- Thêm bản dịch nhãn/nút/hướng dẫn vào `VI_X`. Tên văn bản pháp lý và nội dung in ra cố ý giữ tiếng Việt.


## 2026-12-23.10 · Universal Integration Hub (nền tảng giao diện)
- Menu **Cài đặt → Trung tâm kết nối hệ thống**, route `integrationHub`, script `hx-integration-hub` trong `index.html`.
- Thư viện 17 mẫu cho khối công, y tế, tài chính, HR, ERP/CRM, văn phòng, ký số, lưu trữ, database và connector tùy chỉnh.
- Quản lý cấu hình connector theo từng phần mềm; metadata và nhật ký phi bí mật chỉ lưu localStorage của thiết bị.
- Kiểm tra HTTPS public REST bằng GET, không cookie/credential, có timeout; chỉ là kiểm tra khả năng truy cập, chưa xác nhận nghiệp vụ hoặc quyền.
- Trao đổi CSV/TSV/JSON/XML: xem trước, ánh xạ sang canonical entity, kiểm tra trường bắt buộc/khóa trùng, xuất JSON dry-run. Không ghi vào bảng HR.
- Bảo mật: không lưu token/API key/private key; không kết nối database production từ trình duyệt; không gửi dữ liệu nhân sự ra ngoài.
- OAuth/API key, SOAP, webhook có xác thực, SFTP, database, ký số và đồng bộ hai chiều thật cần Integration Gateway/Edge Function phía server, secret store, API/hợp đồng chính thức và kiểm thử quyền.
- Không thêm SQL/migration, không thay đổi Supabase production. CI có `scripts/check-universal-integration-hub.cjs`.
- Tài liệu kiến trúc và ranh giới triển khai: `UNIVERSAL_INTEGRATION_HUB.md`.


## 2026-12-24.1 · Integration Gateway v0.2 (server-side auth + validation)
- Thêm Edge Function nguồn `supabase/functions/integration-gateway/`; triển khai với `verify_jwt=true`.
- Xác thực JWT bằng Supabase Auth, sau đó đọc đúng `profiles.role` của chính người gọi qua client user-scoped; policy `profiles_read_self_hr_manager` cho phép đọc hồ sơ của chính mình. Chỉ `role='hr'` được gọi.
- Không dùng `service_role`, không đọc hồ sơ nhân viên khác, không ghi DB, không lưu credential, không gọi nhà cung cấp hoặc chạy sync.
- API `health` và `validate_connector`; JSON tối đa 16 KB, CORS allowlist theo origin, endpoint bắt buộc HTTPS + hostname DNS public, chặn IP literal/internal host, URL userinfo và query parameter giống secret.
- HR Portal có thao tác kiểm tra Gateway và xác thực metadata phía server trước khi lưu cấu hình.
- Deno tests + CI contract checks; không thêm migration SQL hoặc thay schema/RLS/ACL production.
- Giai đoạn sau mới bổ sung secret store, registry dùng chung, adapter vendor, queue/idempotency và luồng đồng bộ sau khi có API/hợp đồng/quyền chính thức.

## 2026-12-25.22 · Sửa: HR bấm "Quản lý" không vào được
- Trang danh bạ nhân viên gọi `isActive` nằm trong closure khác → `ReferenceError`, trang Nhân viên trắng. Dùng `empIsActive` ở script chính.
- Đã test Chromium 1280/390 px, vai trò HR và trưởng phòng, Supabase giả.

## 2026-12-25.23 · Icon thẻ thống kê trang Nhân viên nằm giữa ô
- Quy tắc `.empd-kpis>div>span` đè lên `.empd-kpi-icon`. Đã test Chromium 390/1280 px: độ lệch tâm 0 px.

## 2026-12-25.24 · Menu Tiện ích 4 nhóm + thiết kế lại hai trang Tổng quan
- Menu cá nhân: `HXU` chia tiện ích thành 4 nhóm (`hxuMenu`), mục đã tắt ở Cài đặt không hiện.
- `ovDash`/`rpDash` dùng bộ `vz` (CSS `#hx-vz`): biểu đồ vùng, lịch nhiệt năm, lưới phòng ban × tháng, bản đồ ô, phân bố thu nhập. Tab "Phân tích chi tiết" giữ nguyên.
- Đã test Chromium 1280 sáng/VI và 390 tối/EN với Supabase giả.

## 2026-12-25.25 · Chữ trang danh sách nhân viên đồng bộ
- Cỡ chữ `.empd` từ 7–12px lên 11–13.5px; tên và mã canh trái; chú thích thẻ không bị cắt. Đã test Chromium 1280/390 px.

## 2026-12-25.26 · Cỡ chữ tối thiểu 11px cho giao diện
- 61 quy tắc CSS (menu, mã tình huống, phím tắt, nhãn) từ 9–10.5px lên 11px; không đổi văn bản in.
- Đã đo 147 trang: số trang còn chữ <11px giảm từ 147 còn 4; không tràn ngang ở 1280/390 px.

## 2026-12-25.27 — Trợ lý HR (agent)
- File `hr-agent.js` (nạp từ index.html). Chạy trong trình duyệt, không gọi AI ngoài, không gửi dữ liệu đi đâu; hiểu câu lệnh theo mẫu nên câu quá lạ sẽ báo "chưa hiểu".
- 16 skill trong mảng `S` (`id, n, d, role, ex, m(q), run`). Thêm việc mới = thêm một phần tử. Cách chia tham khảo anthropics/knowledge-work-plugins/human-resources (Apache-2.0).
- Mọi thao tác ghi (đơn nghỉ, duyệt đơn, chấm công) phải bấm Xác nhận; quyền vẫn do RLS của Supabase quyết định.
- Lối vào: nút "Trợ lý" góc phải và ô gõ lệnh nhanh ở cuối trang (`cmd()` chuyển sang agent).
- Đã test bằng Playwright với Supabase giả (HR, nhân viên, 1280/390px). Chưa test trên Supabase thật.
- Khi sửa hr-agent.js, đổi `?v=` trong index.html.

## 2026-12-26 — Kho kiến thức luật cho HR Super Agent
- `hr-law-kb.js`: 18 chủ đề hay hỏi (2026–2027), trả lời tại chỗ kèm căn cứ, không cần API hay nạp PDF. Nạp sau `hr-agent-legal.js`, trước `hr-agent-super.js`; skill `law-knowledge` nằm trong `SAFE_READ_ONLY`.
- Khi luật đổi: sửa mảng `K`, đổi `CHECKED`, đổi `?v=` trong `hr-agent.js`.
- Sửa lỗi "thai sản" bị hiểu là câu hỏi "ai" nên không tạo được đơn nghỉ.
- Lưu ý: bộ tính BHXH/thuế vẫn cần tham số trong Supabase (Pháp luật HR → Tham số luật).

## 2026-12-26 — Kiểm thử toàn bộ agent (Supabase giả)
- 59 câu hỏi thực tế cho HR/quản lý/nhân viên: sửa 8 câu định tuyến sai; sau sửa 59/59, không lỗi trang.
- BHXH, TNCN, Gross→Net, OT khớp tính tay khi có tham số (tham số luật mẫu + gói 2027 vì `bhtn_cap_multiplier` chỉ có trong gói 2027).
- Chưa test trên Supabase/dữ liệu thật.

## 2026-12-26 — Agent: tra cứu dữ liệu mọi mảng
- `hr-agent-modules.js` (nạp sau kho luật): thêm mảng mới = thêm một dòng vào `SPEC`. Chỉ đọc, theo RLS; nhân viên chỉ thấy dòng của mình; hỗ trợ/sự cố/sức khỏe chỉ đếm, không hiện nội dung của người khác.
- "Hôm nay có gì cần xử lý" gom số việc đang chờ.
- Đã thử với Supabase giả: 84/84 câu định tuyến đúng, 3 vai trò không lỗi. Chưa thử trên dữ liệu thật.

## 2026-12-26 — Agent cố vấn HR
- `hr-agent-advisor.js`: hồ sơ nhân viên toàn diện, ngày làm việc, quyết toán TNCN (chỉ tính khi có tham số luật), rà soát rủi ro, tham mưu theo BLLĐ, quy trình, kiểm tra bảng lương. Chỉ đọc; nhân viên chỉ xem chi tiết của mình.
- Đã thử với dữ liệu giả: 97/97 câu vào đúng kỹ năng, 3 vai trò không lỗi. Chưa thử trên Supabase thật; nội dung tham mưu chưa đối chiếu lại toàn văn luật.

## 2026-12-26 — Agent: soạn văn bản, hỏi tiếp, gợi ý, xuất rủi ro
- 6 mẫu văn bản (HR, sao chép/tải .doc), nhớ người vừa nhắc ("anh ấy"), gợi ý khi không hiểu, xuất rủi ro ra CSV.
- Đã thử dữ liệu giả: 101/101, 3 vai trò không lỗi. Chưa thử dữ liệu thật; mẫu văn bản cần người phụ trách rà trước khi dùng.

## 2026-12-26 — Agent: bản tin, học cách hỏi
- "Bản tin hôm nay" (sinh nhật, người nghỉ, đơn chờ, hợp đồng, rủi ro, ngày lễ); nút nhanh mới theo vai trò.
- Chọn gợi ý cho câu chưa hiểu thì Agent nhớ (localStorage theo tài khoản, không tự học thao tác ghi). "câu chưa hiểu" để xem/sao chép, "quên câu đã học" để xóa.
- Sửa: đoán trang chỉ khớp trọn từ (trước đây "hợp đồng" bị đưa sang trang đơn nghỉ).

## 2026-12-26 — Agent: quyền lợi nghỉ việc, quỹ lương, nhắc hạn, ngày lễ 2027
- Ước tính phép chưa nghỉ + trợ cấp thôi việc; quỹ lương theo phòng ban + giả lập tăng lương; tải lịch .ics; nạp 8 ngày lễ cố định 2027 (có xác nhận). Chưa gồm 4 ngày Tết còn lại, ngày liền kề Quốc khánh, nghỉ bù.
- Đã thử dữ liệu giả: 107/107, 3 vai trò không lỗi. Chưa thử dữ liệu thật.

## 2026-12-26 — Agent: kế toán tiền lương
- `hr-agent-accounting.js`: phiếu lương, bút toán (TK 622/641/642, 334, 3382-3386, 3335, 141, 112) + CSV, tổng hợp BHXH/KPCĐ/TNCN, hạn nộp (TNCN theo quý), file chi lương, đối chiếu kỳ. Chỉ đọc; không làm GTGT/TNDN/sổ cái.
- Ghi chú: chi phí công ty trong bảng lương (er) chưa gồm KPCĐ 2%; agent tính riêng. TK chi phí suy theo tên phòng ban, kế toán cần kiểm tra.
- Thử dữ liệu giả: 114/114, 3 vai trò không lỗi. Chưa thử dữ liệu thật.

## 2026-12-26 — Agent: phân tích và tác vụ nhanh
- `hr-agent-insights.js`: chi phí tuyển một người, hồ sơ còn thiếu, bảng phép năm, cơ cấu nhân sự, đi trễ (mặc định sau 08:30), tăng ca, gợi ý KPI, giao checklist (có xác nhận, cảnh báo trùng), báo cáo tháng (Word).
- Thử dữ liệu giả: 123/123, 3 vai trò không lỗi. Chưa thử dữ liệu thật.

## 2026-12-26 — Agent: trả đúng thông tin được hỏi
- `adv-field` (hỏi một thông tin của một người) và `adv-list` (phòng ban, sĩ số, sinh nhật, lương cao/thấp nhất). Người không phải HR chỉ xem được email, phòng ban, chức vụ, mã, trạng thái của người khác.
- Thêm menu chức năng theo nhóm, liên hệ khẩn cấp/lịch sử công tác, sửa đếm đi trễ theo giờ địa phương, `scripts/test-agent-routing.cjs` chạy trong CI.
- Thử dữ liệu giả; chưa thử dữ liệu thật. Agent vẫn theo luật/từ khóa, không phải mô hình ngôn ngữ.

## 2026-12-26 — Agent: hiểu viết tắt, lỗi gõ
- Khi câu gốc không khớp: mở viết tắt và sửa lỗi gõ rồi thử lại; không tự đoán thao tác ghi. Giữ hướng miễn phí, không nối API (chủ dự án quyết định).

## 2026-12-26 — Agent: hỏi tiếp, so sánh, lọc nhân viên
- "còn lương thì sao", "còn B thì sao"; so sánh hai người (vẫn giữ quyền xem); lọc theo lương, ngày vào, phép, hợp đồng, thâm niên (HR). Thử dữ liệu giả, chưa thử thật.

## Kiểm tra bảo mật database (26/12/2026)
- `security_check_readonly.sql`: chỉ đọc catalog, dán vào Supabase SQL Editor rồi Run. Đã thử trên PGlite với bảng giả; CHƯA chạy trên Supabase thật.
- Phân quyền trong Agent chỉ ẩn ở giao diện; bảo vệ thật phải là RLS. Chờ chủ dự án gửi bảng kết quả rồi mới viết SQL sửa (không đoán).
- Repo đang công khai: không ghi kết quả kiểm tra thật vào repo.

## SQL 27 (27/12/2026)
- `27_feedback_and_hr_documents_lockdown.sql`: chỉ người đăng nhập được gửi góp ý dưới tên mình; tắt công khai kho `hr-documents` (code hiện dùng `hr-docs`, `hr-private-docs`). Đã thử trên PGlite; chờ chủ dự án chạy.
- Còn lại: xác nhận `submit_application` có form tuyển dụng bên ngoài dùng không.
- File 27 bổ sung: góp ý ẩn danh không lưu user_id (trigger). Góp ý ẩn danh cũ giữ nguyên, lệnh gỡ để dạng comment.
- File 28 (tùy chọn, chỉ chạy khi không có form tuyển dụng bên ngoài): tắt quyền anon gọi submit_application.
- 27/12: khung chat Agent trên điện thoại gọn hơn (nút gợi ý 2 hàng, lời chào ngắn, placeholder ngắn). Đã xem trên trình duyệt 360px với dữ liệu giả.
- 27/12: chủ dự án đã chạy SQL 27 (hr-documents riêng tư, 0 tệp). Còn cần thử gửi góp ý trong app và xem quyền storage của hr-docs, hr-private-docs.
- 27/12: chủ dự án xác nhận Google Form tuyển dụng đang kết nối HR Portal. Giữ quyền anon của submit_application, không chạy file 28.
- 27/12: 29_submit_application_rate_limit.sql thêm giới hạn chống spam (5 lần/email/24h, 60/giờ), giữ nguyên cách xử lý hồ sơ. Đã thử PGlite, chờ chủ dự án chạy. Cần hỏi: hồ sơ từ form đang vào thẳng giai đoạn Offer có đúng ý không.
- 27/12: HR Workspace (repo HR-Social) đồng bộ giao diện với Portal; hai app truyền ngôn ngữ qua ?lang=. HR-Social: chưa có quyền push, chủ dự án tự tải index.html lên.

## HR Workspace dùng chung database (2026-12-28)
- Workspace (repo `tovannghia27222-bit/HR-Social`) đăng nhập bằng tài khoản HR Portal, dùng bảng riêng `hrws_*` và bucket `hrws-media` trong cùng Supabase.
- Cài bằng `30_hr_workspace_shared.sql` (chủ dự án chạy tay, trước khi đưa index.html mới của Workspace lên). Chưa xác nhận đã chạy.
- Danh bạ lấy qua `hrws_directory()`: chỉ tên, email, phòng ban, chức danh. Trạng thái nghỉ việc/tạm hoãn/lưu trữ/quá `exit_date` thì mất quyền.
- Đã thử trên Postgres giả lập (PGlite) và Supabase giả trong trình duyệt; chưa thử trên database thật.
- Các bảng `ws_*` cũ trong database này không được dùng, chưa đụng tới.
