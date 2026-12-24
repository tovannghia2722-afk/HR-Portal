# Universal Integration Hub — HR Portal

## Mục tiêu

Universal Integration Hub là lớp điều phối tích hợp mở rộng cho HR Portal. Thiết kế theo mô hình adapter/connector độc lập để có thể bổ sung phần mềm cơ quan nhà nước, đơn vị công lập, bệnh viện, doanh nghiệp tư nhân, hệ thống nội bộ, SaaS và ứng dụng độc lập mà không viết lại HR core.

Không có giao thức chung cho mọi nhà cung cấp. Mức tích hợp thực tế phụ thuộc API/SDK/tài liệu kỹ thuật, giấy phép, hợp đồng, tài khoản tổ chức, môi trường sandbox và quyền truy cập do chủ hệ thống bên ngoài cấp.

## Kiến trúc mục tiêu

1. **Connector Catalog** — danh mục mẫu theo ngành và giao thức; mỗi nhà cung cấp có connector riêng.
2. **Connector Registry** — metadata phi bí mật: tên hệ thống, nhóm, giao thức, endpoint, chiều dữ liệu, lịch dự kiến và trạng thái.
3. **Adapter Runtime (server-side)** — nơi thực thi OAuth2/OIDC, API key, mTLS/chứng thư số, SOAP, webhook, SFTP, database adapter và SDK.
4. **Canonical Data Model** — chuẩn hóa các thực thể HR như employee, department, attendance, leave, payroll, contract và asset.
5. **Mapping & Validation** — ánh xạ trường, kiểm tra dữ liệu bắt buộc, khóa định danh, trùng lặp và xung đột.
6. **Orchestration** — lịch đồng bộ, event queue, retry có điều kiện, idempotency, checkpoint và xử lý dead-letter.
7. **Monitoring & Audit** — trạng thái connector, lịch sử chạy, thời gian phản hồi, lỗi, đối soát và truy vết theo correlation ID.

## Phần đã triển khai trong build 2026-12-24.14

- Menu **Cài đặt → Trung tâm kết nối hệ thống** và route `integrationHub`.
- Thư viện 17 mẫu khởi tạo cho dịch vụ công, BHXH/IVAN, thuế, eOffice, HIS, LIS/PACS/RIS, kế toán, ERP/CRM, HRM/Payroll, chấm công, ngân hàng, hóa đơn điện tử, ký số, workspace, lưu trữ, database và connector tùy chỉnh.
- Tạo/sửa/xóa cấu hình connector; lưu metadata không bí mật trong localStorage của thiết bị.
- Kiểm tra endpoint HTTPS công khai bằng GET, không gửi cookie hoặc thông tin xác thực; timeout 10 giây. Chỉ chấp nhận hostname DNS đầy đủ; từ chối IP literal, hostname local/reserved, URL fragment, userinfo và tham số truy vấn giống bí mật. Quy tắc phía trình duyệt được đồng bộ với Integration Gateway. Đây vẫn là kiểm tra truy cập công khai, không xác minh nghiệp vụ hoặc quyền dữ liệu. Lỗi CORS/DNS/TLS không được diễn giải thành kết luận máy chủ ngoại tuyến.
- Xem trước và ánh xạ CSV/TSV/JSON/XML sang bộ trường chuẩn cho nhân sự, phòng ban, chấm công, nghỉ phép, bảng lương, hợp đồng và tài sản.
- Kiểm tra trường bắt buộc và khóa trùng; xuất JSON đã ánh xạ sau khi chạy thử.
- Nhật ký cấu hình cục bộ tối đa 60 sự kiện; không lưu payload, nội dung file hoặc bí mật.
- Kiểm thử tĩnh trong CI để bảo vệ route, script, HTTPS-only, GET-only và ranh giới không ghi trực tiếp vào Supabase.

## Ranh giới triển khai hiện tại

Đây là **lớp quản trị và chuẩn bị tích hợp phía giao diện**, chưa phải tuyên bố rằng 17 mẫu đã được kết nối trực tiếp đến nhà cung cấp. Các luồng OAuth/API key, SOAP, SFTP, database, webhook có xác thực, ký số và đồng bộ hai chiều thật vẫn cần adapter chạy phía server, API chính thức, secret store và cấp quyền của đối tác.

Không thực hiện các việc sau trong trình duyệt:
- Lưu access token, refresh token, API key, mật khẩu, private key hoặc chứng thư riêng.
- Kết nối database production trực tiếp từ frontend.
- Tự gửi dữ liệu hồ sơ, lương, CCCD, BHXH hoặc dữ liệu nhạy cảm ra ngoài.
- Tự chạy đồng bộ hai chiều hoặc ghi dữ liệu vào bảng HR/Supabase.

Việc xem trước file chỉ dùng bộ nhớ tạm của phiên hiện tại; cấu hình connector và log phi bí mật được lưu tại localStorage trên thiết bị. Đây không phải kho dùng chung giữa nhiều người dùng.

## Yêu cầu bảo mật cho adapter phía server

- Chỉ dùng HTTPS/TLS; kiểm tra chứng thư và hostname.
- Secret Manager / Edge Function secrets hoặc kho bí mật tương đương; không hard-code trong HTML, GitHub, log hay client storage.
- OAuth2 Authorization Code + PKCE cho ứng dụng người dùng khi phù hợp; client credential chỉ ở backend.
- Tài khoản dịch vụ riêng, least privilege, ưu tiên read-only.
- Allowlist host/egress và kiểm soát SSRF; không cho người dùng tùy ý gọi URL nội bộ từ server.
- RLS và authorization phía server; tách quyền xem cấu hình, thử kết nối, đồng bộ, phê duyệt và đọc audit.
- Idempotency key, external reference, checksum, version/ETag và conflict policy.
- Hàng đợi retry có backoff; không retry lệnh ghi không idempotent nếu chưa có đối soát.
- Log tối thiểu: correlation ID, connector ID, status, timing, action và error code; không log payload nhạy cảm.
- Có dry-run, sandbox, giới hạn số bản ghi, đối soát trước/sau, kill switch và rollback.
- Mỗi connector phải có test contract, test dữ liệu mẫu, kiểm tra quyền và hướng dẫn vận hành.

## Lộ trình mở rộng

1. Chuẩn hóa registry và metadata dùng chung (sau khi audit schema/RLS).
2. Xây dựng server-side Integration Gateway và secret management.
3. Phát triển adapter REST/OAuth2 và webhook cho nhà cung cấp có API.
4. Phát triển adapter SOAP/XML, SFTP, chữ ký số, IVAN và các hệ thống y tế theo tài liệu đối tác.
5. Bổ sung event queue, scheduler, idempotency, conflict resolution và reconciliation.
6. Xây dựng sandbox theo từng connector, contract tests, monitoring và approval gates.
7. Mở rộng connector marketplace theo nhu cầu từng tổ chức, ngành và nhà cung cấp.

## Nguyên tắc tương thích

- Không đổi/xóa route, hàm public, bảng hoặc luồng nghiệp vụ HR hiện có.
- Không tạo migration SQL ở giai đoạn giao diện này.
- Mọi thay đổi DB tương lai phải audit schema, grant, trigger, RPC và RLS trước; migration additive, có kiểm thử và rollback.
- Connector lỗi phải cô lập, không làm hỏng HR core hoặc các connector khác.


## Integration Gateway v0.2 — authenticated validation layer

A new Edge Function is maintained at `supabase/functions/integration-gateway/` and is deployed with **Verify JWT enabled**.

### Security model
- Validate the bearer token with Supabase Auth after the platform JWT check.
- Read only the caller's `profiles.role` using their user-scoped JWT and the existing self-read RLS policy.
- Require `profiles.role = 'hr'`; do not trust client-supplied role claims.
- Do not use `service_role`, write database rows, read other employee profiles, store credentials, or call external providers.

### API
- `health`: authenticated readiness and capability report.
- `validate_connector`: validates a strict allowlist of non-secret connector metadata.
- JSON-only requests are limited to 16 KB. CORS uses an exact origin allowlist.
- HTTP API endpoints must be HTTPS, use a public DNS hostname, and contain no URL userinfo or secret-like query parameters. IP literals and internal hostnames are rejected.

The HR Portal exposes **Check Gateway** and **Validate on Gateway** controls. This is metadata validation only; it does not test provider availability or enable data synchronization.

### Current limits
- No SQL migration, production schema/RLS/ACL change, or service-role usage.
- No external connector adapter, credential store, shared registry, queue, background schedule, retry, idempotency or reconciliation is enabled by this phase.
- SFTP/database/certificate configuration must be introduced only through a backend secret/configuration store after owner-approved provider access.


## Endpoint validation hardening — build 2026-12-24.14

The browser-side endpoint guard and the Integration Gateway now enforce the same metadata rules:
- HTTPS only; no URL username/password, fragments, or secret-like query parameter names.
- Fully qualified DNS hostnames only; IP-literal IPv4/IPv6 endpoints are rejected.
- Local and reserved suffixes such as \`.localhost\`, \`.local\`, \`.lan\`, \`.home\`, \`.internal\`, \`.test\`, \`.example\`, \`.invalid\` and \`.onion\` are rejected.
- DNS label syntax and hostname length are checked before a public GET probe.

This is input validation, not DNS resolution or proof that a hostname resolves to a public address. The browser probe remains unauthenticated, GET-only, cookie-free and time-bounded. Server-side outbound adapters still require independent egress allowlisting and SSRF defenses before any provider call is enabled.
