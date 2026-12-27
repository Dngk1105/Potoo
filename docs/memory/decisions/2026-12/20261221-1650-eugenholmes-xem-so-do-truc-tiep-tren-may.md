---
id: 20261221-1650-eugenholmes-xem-so-do-truc-tiep-tren-may
trang_thai: hieu-luc
nguoi_chot: eugenholmes
de_len: 20261220-1106-eugenholmes-don-moi-gio
nhan: bo-sung
---
Luật hiện giờ: Chỉ quản trị được xem số liệu hiệu năng lưu tập trung trên Supabase.
Thay đổi: Đề xuất cho user trong room mở bảng số đo trực tiếp trên máy, cập nhật mỗi 15 giây. Bảng gồm trạng thái kết nối, RTT tới LiveKit, bitrate, packet loss, jitter và FPS theo từng video nhận; FPS camera theo cấu hình track và FPS giao diện theo callback trình duyệt. Bảng chỉ giữ số đo tại máy đang xem, không gửi bảng cho member khác và không tạo thêm số đo lưu tập trung.
Giữ nguyên: Chỉ quản trị được xem số liệu đã lưu tập trung và dashboard tổng hợp. Việc thu số đo hiện có không thay đổi.
Vì sao: Người làm muốn user tự kiểm tra kết nối và FPS mà không mở quyền xem dữ liệu lưu tập trung.
Lời gốc: "dashboard hiển thị mạng và fps cho mọi user thì sao?"; "Chỉ trên máy (Đề xuất)"; "Cho xem số đo máy"
Đã thử, bỏ: Không mở số liệu tổng hợp toàn app cho mọi user.
