# modules/group-slot

Tầng: Năng lực. Mode chung một slot: xếp chỗ đứng, cắt nền, vẽ cảnh chung.

- Được import: `strip`, core.
- Người khác chỉ import qua `index.ts`.
- Luật import một chiều: `eslint.config.mjs`. Chi tiết: mục "Thư mục" trong `docs/architecture.md`.
- `vision/` là ngoại lệ có chủ đích của khuôn 4 tầng: pipeline MediaPipe chạy trong Web Worker. Không chuyển vào `logic/`.
- Thiết kế: `docs/design/strip.md`.
