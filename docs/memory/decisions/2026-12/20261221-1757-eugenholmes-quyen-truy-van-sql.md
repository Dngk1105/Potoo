---
id: 20261221-1757-eugenholmes-quyen-truy-van-sql
trang_thai: hieu-luc
nguoi_chot: eugenholmes
de_len: 20261221-1625-eugenholmes-doi-chieu-uuid
nhan: doi-y
---
Luật hiện giờ: Server đối chiếu UUID user đăng nhập với danh sách cấu hình để cấp quyền xem dashboard hiệu năng.
Thay đổi: Không xây dashboard nên không dùng danh sách UUID riêng cho dashboard. Quản trị dùng truy vấn SQL trên project Supabase để lập báo cáo; cần rà phạm vi quyền thực tế trước staging.
Giữ nguyên: Chỉ quản trị được xem số liệu hiệu năng lưu tập trung. Không đưa dữ liệu hay secret của quản trị vào client.
Vì sao: Người làm chọn lưu log trên Supabase và xem báo cáo bằng SQL.
Lời gốc: "tính năng dashboard cho quản trị viên thay bằng cách ghi log"; "Supabase (Đề xuất)"; "Chạy SQL (Đề xuất)"
Đã thử, bỏ: Không dùng UUID allowlist riêng cho dashboard đã bỏ.
