---
id: 20261212-1543-dung-worker-khong-lach-test
chu_de: agent/khong-lach
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [AGENTS.md]
tags: [agent]
test_giu: []
---
Luật hiện giờ: Agent không được lách lint, test hay hook (sửa test cho qua, tắt rule, --no-verify). Thấy test có vấn đề thì báo điều phối. Chỉ model cấp cao sửa test.
Thay đổi: …
Giữ nguyên: …
Vì sao: Bộ kiểm chỉ có giá trị khi model yếu không vượt qua nó bằng cách sửa chính bộ kiểm.
Lời gốc: "Không được tìm cách lách luật, test,...Nếu model thấy test có vấn đề thì báo lại cho điều phối, kiểm tra vừa sửa chỉ thực hiện trên model cấp cao"
Đã thử, bỏ: …
