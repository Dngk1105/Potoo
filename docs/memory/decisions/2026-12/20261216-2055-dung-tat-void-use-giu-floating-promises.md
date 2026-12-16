---
id: 20261216-2055-dung-tat-void-use-giu-floating-promises
chu_de: lint/promise
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [eslint.config.mjs, eslint.typed.config.mjs]
tags: []
test_giu: []
---
Luật hiện giờ: Tắt `sonarjs/void-use`. Bật `@typescript-eslint/no-floating-promises` trong `eslint.typed.config.mjs`, chạy bằng `npm run lint:typed` ở CI và pre-push, không chạy ở pre-commit.
Thay đổi: Trước đây `sonarjs/void-use` cấm `void`; giờ `void promise` là cách viết hợp lệ cho việc cố ý không chờ.
Giữ nguyên: Các chỗ đang dùng `void` có chủ đích.
Vì sao: Hai luật chọi nhau; luật type-aware chậm (khoảng 16 giây) nên không đưa vào pre-commit.
Lời gốc: "Tắt `sonarjs/void-use`, giữ `@typescript-eslint/no-floating-promises` (chỉ chạy trong CI để không làm chậm pre-commit; giữ nguyên các chỗ dùng `void` có chủ đích)."
Đã thử, bỏ: Giữ `void-use` và thay mọi `void` bằng `await`.
