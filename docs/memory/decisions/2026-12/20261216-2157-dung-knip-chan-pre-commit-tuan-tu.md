---
id: 20261216-2157-dung-knip-chan-pre-commit-tuan-tu
chu_de: lint/knip-va-pre-commit
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [knip.json, lefthook.yml]
tags: []
test_giu: []
---
Luật hiện giờ: `knip` là cổng chặn ở job `check` của CI, ở pre-push và trong `npm run check`. Pre-commit chạy tuần tự (prettier rồi eslint), được phép quá 10 giây.
Thay đổi: Trước đây `knip` chỉ báo cáo (`continue-on-error`) và pre-commit chạy song song để giữ dưới 10 giây.
Giữ nguyên: Export cố ý giữ cho việc sau đánh dấu `/** @public */`.
Vì sao: Chạy song song có thể để eslint đọc file lúc prettier đang ghi; người làm ưu tiên không xung đột hơn tốc độ.
Lời gốc: "Cho phép nới ngưỡng 10s bạn ơi, tôi chỉ cần đảm bảo không có xung đột là được. thêm knip làm cổng chặn nhé"
Đã thử, bỏ: `parallel: true` ở pre-commit.
