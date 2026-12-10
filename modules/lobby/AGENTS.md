# modules/lobby

Tầng: Màn hình. Lobby: lưới video, READY, đổi frame, danh sách người.

- Được import: Năng lực (`room`, `strip`, `theme`, `effects`, `group-slot`) và core. Không import màn khác, nối bằng đường dẫn.
- Người khác chỉ import qua `index.ts`.
- Luật import một chiều: `eslint.config.mjs`. Chi tiết: mục "Thư mục" trong `docs/architecture.md`.
