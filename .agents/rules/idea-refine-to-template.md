---
trigger: always_on
---

# Lưu kết quả `/idea-refine` vào template và docs

- Khi kết thúc `/idea-refine` và người làm đã chốt phương án: **luôn ghi lại bản chốt** vào `docs/ideas/<tên-ý-tưởng>.md` (gồm Problem Statement, Recommended Direction, Key Assumptions, MVP Scope, Not Doing).
- Nếu kết quả `/idea-refine` ảnh hưởng màn hình hoặc đầu việc của một gói: cập nhật ngay vào `docs/modules/<tên>/screens.md` (theo chuẩn `docs/modules/_template/`). Điều đã chốt ghi thành lớp quyết định: `npm run memory -- add`.
- Trước khi sinh prompt hoặc bắt đầu code cho một gói, đọc các file liên quan trong `docs/ideas/` cùng với `screens.md`, và chạy `npm run memory -- find <chủ đề>` để không sót quyết định đã chốt.
- Viết file trong `docs/` theo `docs/writing-docs.md`, giữ đúng `term` trong `docs/glossary.yaml` và nạp skill `photobooth-vn`.
