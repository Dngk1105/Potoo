---
id: 20261221-1712-eugenholmes-do-bon-luong-chinh
chu_de: hieu-nang/phan-ra-request
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: eugenholmes
ap_dung: [supabase/migrations/**, app/api/performance/**, server/**]
tags: []
test_giu: []
---
Luật hiện giờ: Các số đo client, server và phụ thuộc phần lớn được ghi rời, chưa phân rã theo cùng request.
Thay đổi: Đề xuất ghi bản ghi thời gian tối giản cho request thuộc bốn luồng: vào room, bắt đầu session và round, chụp và upload, xem strip. Mục tiêu là mọi request được chọn; việc ghi vẫn best-effort và có giới hạn tải. Bản ghi không chứa ID user, room, session, URL thật, IP, body hoặc nội dung lỗi.
Giữ nguyên: Chỉ quản trị xem số liệu lưu tập trung; dashboard chỉ hiển thị tổng hợp. Dữ liệu chi tiết được dọn sau 7 ngày theo job mỗi giờ; job trễ hoặc lỗi có thể xóa muộn hơn. Nhóm cần xác nhận privacy trước staging.
Vì sao: Người làm cần phân biệt thời gian client, server và phụ thuộc khi đo được trên cùng request.
Lời gốc: "Bản ghi tối giản (Đề xuất)"; "Vào room, Bắt đầu session, Chụp và upload, Xem strip"; "Mọi request chọn"
Đã thử, bỏ: Chỉ dùng số đo tổng hợp rời không đủ phân rã một request.
