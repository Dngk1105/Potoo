# modules/gallery

Tầng: Màn hình. Gallery: strip của room và strip đã lưu của mỗi người.

- Được import: Năng lực (`room`, `strip`, `theme`, `effects`, `group-slot`) và core. Không import màn khác, nối bằng đường dẫn.
- Người khác chỉ import qua `index.ts`.
- Luật import một chiều: `eslint.config.mjs`. Chi tiết: mục "Thư mục" trong `docs/architecture.md`.
- Thư mục đang phẳng, chưa chia `logic/`, `ui/`. Thêm file mới thì đặt theo khuôn 4 tầng.
