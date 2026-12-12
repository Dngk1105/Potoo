---
id: 20261212-1650-dung-thang-do-muc-ra
chu_de: agent/thang-do
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [.agents/skills/photobooth-orchestrate/SKILL.md]
tags: [agent]
test_giu: []
---
Luật hiện giờ: Mức rà chọn theo cờ trước khi làm (cung, vung-chung, nhieu-file, khong-dao-nguoc, moi-la, mo-ho) và tín hiệu sau khi làm (vòng sửa, test đỏ lặp, diff). Mức 0 chỉ máy kiểm; mức 1 một reviewer; mức 2 hai reviewer rà mù: không biết mục đích, tự suy ra, điều phối đối chiếu đặc tả. Số đo ghi bằng npm run memory -- event.
Thay đổi: Thay "Sonnet rà theo rủi ro" bằng thang đo cụ thể.
Giữ nguyên: Không dựa vào điểm tự tin model tự khai.
Vì sao: Nghiên cứu cho thấy tự khai độ tự tin là tín hiệu yếu; nâng cấp nên dựa vào bằng chứng thất bại.
Lời gốc: "Tôi nhận ra cần một thang đo mức độ khó, chắc chắn, và độ tự tin khi hoàn thành của một worker." / "rà mù ở đây tức là reviewer không chắc các file sửa mục đích là gì, tự suy ra mục đích và điều phối xác nhận"
Đã thử, bỏ: Chỉ dùng điểm tự chấm.
