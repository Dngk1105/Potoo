---
trigger: always_on
---

# Tạo và cập nhật docs từ `docs/modules/_template/`

- Gói hoặc module mới: copy `docs/modules/_template/` thành `docs/modules/<tên>/`, rồi thêm một dòng vào `docs/modules/README.md`.
- Gói hoặc module đã có nhưng thiếu file docs cần thiết (`screens.md` khi có màn hình, `api.md` khi có Route Handler): copy file tương ứng từ `docs/modules/_template/`.
- Trước khi sửa code trong một gói hoặc module: đọc `docs/modules/<tên>/README.md` và `docs/modules/<tên>/BUILD-TRACK.md` (kèm `screens.md` / `api.md` nếu có) để lấy đúng context.
- Viết hoặc sửa file trong `docs/`: đọc `docs/writing-docs.md`, `docs/glossary.yaml` và nạp skill `photobooth-vn` trước.
- Hết phiên làm việc: cập nhật mục việc, nhật ký phiên và dán kết quả lệnh kiểm chứng vào `docs/modules/<tên>/BUILD-TRACK.md` của gói mình.
