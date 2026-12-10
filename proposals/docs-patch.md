# Đề xuất sửa `docs/` (F6)

Không sửa `docs/` ở nhánh này. Bảng dưới là câu mới đề xuất, để nhóm duyệt rồi sửa thật khi gộp. Nguồn: `docs-changes.md` (mỗi dòng đã đối chiếu với code lúc ghi), `grill-log.md`, `ux-flow.md`. Dòng đánh dấu (chưa kiểm lại) tôi chưa mở lại code trong đợt này.

## Bảng

| File trong `docs/` | Chỗ sai so với code | Câu mới đề xuất |
|---|---|---|
| `design/contracts.md` | Có `AuthPort.signUp`, `SignUpInput`, `SignUpResult`; code đã xoá (A3) | Bỏ ba mục này. Thêm: "`AuthPort` chỉ có đăng nhập Google; máy dev có thêm 4 tài khoản mẫu." |
| `modules/ui-shell/screens.md` | Có màn đăng ký email `/register` | Xoá màn này. "Đăng nhập chỉ bằng Google, không có tài khoản khách." |
| `architecture.md` (bảng module) | Có `modules/social`; code đã xoá (A4) | Bỏ dòng `social`; giữ nguyên bảng database. Thêm `strip`, `lobby`, `theme`, `effects`, `group-slot` |
| `architecture.md` (luật import) | Chưa có luật tầng | "Tầng: `app` → màn hình (`lobby`, `booth`, `gallery`, `studio`) → năng lực (`room`, `theme`, `effects`, `group-slot`) → `strip` → `core`. Hai module cùng tầng không import nhau. Chỉ import qua `index.ts`." (đúng với `eslint.config.mjs`) |
| `architecture.md`, `glossary.yaml`, `screens.md` | "Chỉnh ảnh chung", room tới 8 người | "Room tối đa 4 người. Một session ra một strip. Không chỉnh chung: mỗi người chỉnh bản đã lưu riêng trong studio." (theo `ux-flow.md`) |
| `modules/infra`, `ui-shell` BUILD-TRACK | Ghi trang `/dev/room`; đã xoá (A2) | Bỏ mọi nhắc tới `/dev/room` |
| `design/permissions.md` | Quyền xem strip theo `private`, `session`, `friends`, `link` | "Chỉ người có mặt trong strip xem được. `strip_owners.visibility` không mở thêm quyền." (C4) |
| `design/permissions.md`, `modules/server-api/api.md` | Có API chia sẻ link | "Hai API chia sẻ trả 403 `SHARING_DISABLED`; chưa mở." |
| `design/database.md`, `realtime.md` | Thiếu `session_members`, `sessions.status`, số lần thử; kick và block khác nhau; job dọn 24 giờ | Viết lại theo migration `20261210090000`–`20261210110000`: kick vẫn vào lại được, block thì không; xoá room không xoá strip; job dọn xoá strip chưa lưu và shot thừa của room kết thúc quá 24 giờ |
| `design/contracts.md`, `realtime.md` | Thiếu gói tin `PRESENCE`, `NUDGE`, `START_SHOT.attempt`, `START_SHOT.retry`; còn gói `READY`; thiếu `RoomPort.remoteAudioTracks()`, `RoomPort.wasReplaced()` | Thêm các gói và hàm này; bỏ `READY` (C5, C7, C8, C10) |
| `design/realtime.md` mục 3 | Host rớt mạng xử lý cũ | "Host rớt mạng: chờ 20 giây rồi mới chuyển host và xoá người đó khỏi room. Host F5 trong 20 giây vẫn là host. Worker `worker:{jobId}` không bị đuổi." (C10, gói B) |
| `design/environments.md`, `contracts.md`, `modules/contracts/README.md` | Còn mock realtime và biến `REALTIME_ADAPTER` | "Chỉ còn `MEDIA_ADAPTER`." Bỏ phần mock realtime (C11) |
| `modules/server-api/api.md` | Thiếu API mới | Thêm `POST /api/rooms/{id}/sessions`, `POST /api/rooms/{id}/block`, `GET`/`POST /api/rooms/{id}/processing`, `GET /api/cluster`; `shots` nhận `attempt`; `start-shot` nhận `retry` |
| `design/environments.md` (biến môi trường) | Thiếu biến mới | Thêm `ROOM_CAPACITY`, `SHOT_RETENTION_HOURS`, `NEXT_PUBLIC_WORKER_ENABLED`, `WORKER_MAX_JOBS`, `START_SHOT_SIGNING_KEY`, `START_SHOT_ED25519_PRIVATE_KEY` (tên đúng theo `process.env` trong code) |
| `design/database.md` | Chưa có `worker_machines`, `worker_jobs`, `rooms.mode`/`sessions.mode` giá trị `turns` (chụp lần lượt) | Thêm hai bảng (chỉ server đọc, RLS bật, không có quyền cho client), và ghi giá trị `turns` (chưa kiểm lại) |
| `AGENTS.md` | Mục "Kiểm tra trước khi commit" mới thêm | Giữ lại khi gộp; xoá mục "Nhánh `feat/photobooth-core`" |
| `design/database.md` mục shot | `shots.session_id`, `user_id` bắt buộc | "Hai cột này được rỗng sau khi xoá tài khoản; strip vẫn mở được." (C4) |

## Quy tắc khi sửa thật

1. Viết theo `docs/writing-docs.md`; thuật ngữ đúng `docs/glossary.yaml`.
2. Sửa `glossary.yaml` trước khi dùng từ mới (ví dụ `theme`, `READY`, `worker`).
3. Mỗi dòng bảng trên một commit nhỏ hoặc một nhóm file, để nhóm duyệt từng phần.
