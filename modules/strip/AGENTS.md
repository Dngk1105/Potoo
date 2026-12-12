# modules/strip

Tầng: dưới năng lực. Luật và dữ liệu của strip: `StripDoc`, frame hợp lệ, round, slot, vẽ ra ảnh. Các module khác được import.

- Được import: Core. Không import `booth`, `lobby`, `gallery`, `studio`.
- Người khác chỉ import qua `index.ts`.
- Luật import một chiều: `eslint.config.mjs`. Chi tiết: mục "Thư mục" trong `docs/architecture.md`.
- Thiết kế: `docs/design/strip.md`.
