# modules/booth

Tầng: Màn hình. Booth: chạy session, round, countdown, chụp, upload shot, xem strip vừa ra.

- Được import: Năng lực (`room`, `strip`, `theme`, `effects`, `group-slot`) và core. Không import màn khác, nối bằng đường dẫn.
- Người khác chỉ import qua `index.ts`.
- Luật import một chiều: `eslint.config.mjs`. Chi tiết: mục "Thư mục" trong `docs/architecture.md`.
- Thiết kế: `docs/design/realtime.md`, `docs/design/strip.md`.
