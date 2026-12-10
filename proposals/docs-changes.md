# Sổ ghi chỗ code lệch `docs/`

Không sửa `docs/` trên nhánh này. Mỗi chỗ lệch ghi một dòng. Sửa `docs/` thật ở F6, sau khi nhóm đồng ý.

| Ngày | Chỗ trong docs | Code hiện tại | Việc |
|---|---|---|---|
| 2026-12-10 | `docs/design/contracts.md` có `AuthPort.signUp` | Đã xoá `signUp`, `SignUpInput`, `SignUpResult` (A3) | Bỏ khỏi contracts |
| 2026-12-10 | `docs/modules/ui-shell/screens.md` có màn đăng ký email | Đã xoá `/register`; đăng nhập chỉ Google, máy dev có thêm 4 nút tài khoản mẫu | Sửa screens |
| 2026-12-10 | `docs/architecture.md` có `modules/social` | Đã xoá (A4); bảng database giữ nguyên | Bỏ khỏi bảng module |
| 2026-12-10 | `docs/modules/infra`, `ui-shell` ghi `/dev/room` | Đã xoá trang này (A2) | Bỏ khỏi BUILD-TRACK |
| 2026-12-10 | `docs/architecture.md`, `docs/glossary.yaml`, `screens.md` có "chỉnh ảnh chung", room tới 8 người | Nhóm chốt max 4 người, 1 session = 1 strip, bỏ chỉnh chung (`ux-flow.md`) | Viết lại theo `ux-flow.md` |
| 2026-12-10 | `docs/architecture.md` bảng thư mục | Thêm `modules/strip`, `lobby`, `theme`, `effects`, `group-slot`; luật import theo tầng trong `eslint.config.mjs` | Cập nhật bảng và luật import |
| 2026-12-10 | `AGENTS.md` | Thêm mục "Kiểm tra trước khi commit" (`npm run check`) | Giữ lại khi gộp |
| 2026-12-10 | `docs/design/permissions.md`, quyền xem strip theo `private`, `session`, `friends`, `link` | Chỉ người có mặt trong strip xem được; `strip_owners.visibility` không còn mở thêm quyền (C4) | Viết lại bảng quyền |
| 2026-12-10 | `docs/design/permissions.md`, `docs/modules/server-api/api.md` có API chia sẻ link | Hai API chia sẻ trả 403 `SHARING_DISABLED` (C4) | Ghi là chưa mở |
| 2026-12-10 | `docs/design/database.md`, `realtime.md` | Thêm `session_members`, `sessions.status`, số lần thử; kick khác block; xoá room không xoá strip; job dọn 24 giờ (C2–C4) | Viết lại theo migration |
| 2026-12-10 | `docs/design/contracts.md`, `realtime.md` | Thêm gói tin `PRESENCE`, `RoomPort.remoteAudioTracks()` (C5) | Thêm vào contracts |
| 2026-12-10 | `docs/design/realtime.md`, `contracts.md` | Bỏ gói tin `READY`; thêm `NUDGE`, `START_SHOT.attempt`, `START_SHOT.retry`, `RoomPort.wasReplaced()` (C7, C8, C10) | Thêm vào contracts |
| 2026-12-10 | `docs/design/environments.md`, `contracts.md`, `docs/modules/contracts/README.md` | Xoá mock realtime và biến `REALTIME_ADAPTER`, chỉ còn `MEDIA_ADAPTER` (C11) | Bỏ phần mock realtime |
| 2026-12-10 | `docs/modules/server-api/api.md` | Thêm `POST /api/rooms/{id}/sessions`, `POST /api/rooms/{id}/block`; `shots` nhận `attempt`; `start-shot` nhận `retry` (C7, C8) | Thêm vào bảng API |
| 2026-12-10 | `docs/design/realtime.md` mục 3 | Host rớt mạng: chờ 20 giây rồi mới chuyển host và xoá người đó khỏi room (C10) | Viết lại mục 3 |
