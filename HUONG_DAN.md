# Hướng dẫn cho quản trị HR Portal

## A. Sao lưu dữ liệu (làm ngay, trước khi chạy SQL)
1. Đăng nhập tài khoản HR, chọn **Quản lý → Cài đặt → Sao lưu & khôi phục**.
2. Ô **1. Sao lưu**: để "Toàn bộ dữ liệu", bấm **Tải bản sao lưu** rồi đồng ý.
3. Đợi dòng chữ dưới cùng:
   - "✅ Đã tải đủ … bảng": xong.
   - "⚠️ Bản sao lưu CHƯA đầy đủ, lỗi ở: …": chụp lại danh sách bảng lỗi (thường là bảng chưa được tạo).
4. Cất file `hr-backup-….json` ở nơi riêng tư (file có lương và thông tin cá nhân).

Khôi phục: chọn file ở ô **2. Khôi phục**. App chỉ thêm dòng còn thiếu, không ghi đè.

## B. Chạy file SQL trên Supabase
Cách chạy mỗi file: vào supabase.com → chọn dự án → **SQL Editor** → **New query** → mở file trong repo, sao chép toàn bộ, dán vào → **Run**. Thấy "Success" là được. Nếu báo lỗi thì dừng, chụp lỗi lại, không chạy tiếp.

Không chạy lại các file 14–17.

| Thứ tự | File | Tác dụng | Thử lại sau khi chạy |
|---|---|---|---|
| 1 | `21_feature_toggle.sql` | Ẩn/hiện tính năng cho cả công ty | Cài đặt → Tính năng theo ngành → Lưu, mở máy khác kiểm tra |
| 2 | `18_qr_checkin.sql` | Chấm công bằng QR | HR mở trang Chấm công QR, nhân viên quét bằng điện thoại |
| 3 | `19_mfa_enforce.sql` | Database bắt buộc mã 2 lớp với người đã bật | Xem điều kiện bên dưới |
| Tùy chọn | `20_attendance_qr_only.sql` | Chỉ cho chấm công vào bằng QR | Chỉ chạy khi file 18 đã quét thử thành công |

**Trước khi chạy file 19:** vào trang Cá nhân, bật xác thực 2 lớp bằng ứng dụng Authenticator, đăng xuất rồi đăng nhập lại thành công. Sau đó mới chạy.

Mỗi file 18, 19, 20 có ghi lệnh hoàn tác ở đầu file.
