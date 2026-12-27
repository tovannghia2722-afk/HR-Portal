-- KHÔNG CHẠY: Google Form tuyển dụng đang kết nối HR Portal (chủ dự án xác nhận 27/12/2026).
-- 28 (TÙY CHỌN): tắt nộp hồ sơ khi chưa đăng nhập.
-- CHỈ CHẠY nếu KHÔNG có trang web/form bên ngoài gửi hồ sơ ứng viên vào HR Portal. Nếu có, form đó sẽ ngừng hoạt động.
revoke execute on function public.submit_application(text,text,text,text,text,text,jsonb) from public, anon;

select case when has_function_privilege('anon', 'public.submit_application(text,text,text,text,text,text,jsonb)', 'execute')
  then 'VẪN CÒN MỞ' else 'đã tắt với người chưa đăng nhập' end as ket_qua;

-- Bật lại: grant execute on function public.submit_application(text,text,text,text,text,text,jsonb) to anon;
