# Database và Storage

Supabase Postgres giữ mọi state cần lưu: user, room, session, shot, strip, asset. Supabase Storage giữ file ảnh. Quyền đọc ghi
chặn bằng RLS; luật quyền mô tả trong file thiết kế về vai trò và quyền.

## 1. Bảng

**Vấn đề:** 5 người viết code trên cùng schema. Bảng hoặc cột mơ hồ thì mỗi người hiểu một kiểu.

**Cách xử lý:** mỗi thông tin nằm ở đúng một bảng.

| Bảng | Cột chính | Ghi chú |
|---|---|---|
| `profiles` | `id`, `username`, `display_name`, `avatar_url` | `id` trùng `auth.users.id`; trigger tạo dòng khi đăng ký |
| `rooms` | `host_id`, `pin`, `status` (`open`, `locked`, `editing`, `ended`), `name`, `theme_id`, `frame_id`, `mode`, `strip_draft`, `booth_version`, `settings`, `ended_at` | `pin` 6 số, không trùng giữa các room chưa `ended`. `booth_version` tăng khi đổi theme, frame hoặc mode. `settings`: `approveJoins`, `countdownSeconds`, `maxSessions` |
| `room_members` | `room_id`, `user_id`, `display_name`, `kicked_at`, `disconnected_at` | Tối đa 4 dòng chưa bị block. `created_at` là lúc vào room; dùng để chọn host mới. `kicked_at` là block; kick thường xoá dòng. Không có cột role |
| `room_requests` | `room_id`, `user_id`, `display_name`, `seen_at` | Người đang chờ host duyệt |
| `room_queue` | `user_id`, `joined_at`, `seen_at` | Hàng đợi tạo room khi hết sức chứa |
| `sessions` | `room_id`, `frame_id`, `mode`, `rounds`, `strip_draft`, `status` (`running`, `done`, `cancelled`), `started_at`, `ended_at` | Một room có nhiều session, một lúc chỉ một session `running` |
| `session_members` | `session_id`, `user_id` | Người chụp, chốt lúc bắt đầu session |
| `shots` | `session_id`, `user_id`, `round`, `attempt`, `storage_path`, `look` | `attempt` là lần thử của round. `look`: filter, accessory, khuôn mặt lúc chụp |
| `strips` | `session_id`, `kind` (`shared`, `personal`), `created_by`, `canvas_json`, `source_strip_id`, `theme_id`, `export_path`, `share_token` | `shared`: database tạo khi đủ shot. `personal`: bản lưu riêng, `source_strip_id` trỏ tới bản gốc. `theme_id`: trigger chép theme của room lúc tạo; bản `personal` chép của bản gốc |
| `strip_shots` | `strip_id`, `shot_id` | Shot dùng trong strip |
| `strip_owners` | `strip_id`, `user_id`, `visibility`, `hidden_at` | Người xem được strip |
| `assets` | `owner_id`, `kind` (`frame`, `theme`, `sticker`, `filter`, `accessory`), `name`, `storage_path`, `manifest`, `visibility` (`private`, `public`), `deleted_at` | `owner_id` null: asset có sẵn của hệ thống |
| `worker_machines` | `name`, `key_hash`, `capacity`, `version`, `last_seen_at`, `revoked_at` | Máy của cụm worker. Chỉ server đọc |
| `worker_jobs` | `room_id`, `user_id`, `machine_id`, `lease_expires_at` | Việc xử lý video của một người. Chỉ server đọc |
| `friendships`, `reactions`, `comments` | | Chưa có màn hình |

`rooms.frame_id` và `sessions.frame_id` trỏ tới `assets` có `kind = 'frame'`; `rooms.theme_id` trỏ tới `kind = 'theme'`.

Bảng nội bộ, client không đọc, không ghi:

| Bảng | Giữ gì |
|---|---|
| `k407_shot_state`, `k407_shot_events`, `k407_shot_claims` | Session đang chọn, event `START_SHOT` đã cấp và claim, để chống replay |
| `k405_pin_failures` | Lần nhập PIN sai, để chặn đoán PIN |
| `performance_metrics` | Số đo hiệu năng theo tên và môi trường, không lưu ID user, room hoặc session |
| `performance_request_timings` | Thời gian và kết quả của request thuộc luồng đã chọn, không lưu ID user, room hoặc session |
| `performance_metric_quotas` | ID user và số lần gửi trong cửa sổ giới hạn tần suất, giữ riêng khỏi số đo |
| `performance_rounds` | Mã giả danh để tránh đếm trùng round, cùng trạng thái quan sát và đối soát; quản trị có dữ liệu gốc có thể đối chiếu mã |

Số đo chi tiết và mã giả danh được dọn sau 7 ngày. Workflow dọn chạy mỗi giờ; nếu workflow lỗi hoặc trễ, dữ liệu có thể bị giữ lâu hơn. Client không được ghi trực tiếp; server và hàm database ghi số đo. Chỉ quản trị được xem dữ liệu hiệu năng lưu tập trung.

## 2. Luật chung của schema

- Mọi `id` dùng `uuid`.
- `status`, `kind`, `visibility`, `type` dùng `text` kèm `check`, không dùng enum của Postgres. Thêm giá trị mới chỉ cần sửa `check`.
- `settings`, `manifest`, `strip_draft`, `canvas_json`, `look` dùng `jsonb`.
- Mỗi khoá ngoại ghi rõ `on delete cascade` hoặc `on delete set null`.
- `canvas_json`, `strip_draft`, `manifest` có trường `version`, để đổi cấu trúc sau này không vỡ dữ liệu cũ.

## 3. Strip tách khỏi room

**Vấn đề:** room, session hoặc tài khoản bị xoá thì strip mọi người đã lưu không được mất theo.

**Cách xử lý:** khoá ngoại từ `shots`, `strips` tới `sessions`, `profiles` dùng `on delete set null`.

- Xoá room: strip personal và shot của nó còn nguyên.
- Xoá tài khoản: ảnh của người đó trong strip của người khác còn nguyên. `StripDoc` trỏ tới shot bằng `shotId`.

## 4. Asset

**Cách xử lý:** mọi thứ dùng để trang trí là một dòng trong `assets`.

| `kind` | `manifest` |
|---|---|
| `frame` | FrameManifest: kích thước canvas, danh sách slot |
| `theme` | Frame, cảnh nền, filter và accessory gợi ý, sticker, màu lobby và booth, dáng gợi ý, âm thanh, kiểu countdown, chữ in sẵn |
| `sticker` | Chưa dùng; sticker hiện nằm trong `public/stickers/` và trong theme |

- User chỉ upload được frame, và frame đó là `private`: chỉ dùng trong room của người upload.
- Filter và accessory có sẵn nằm trong code (`modules/effects`), không nằm trong `assets`.
- Xoá asset: đặt `deleted_at`. Strip chép lại manifest lúc chụp nên vẫn mở được.

## 5. Storage và dọn dẹp

| File | Đường dẫn trong bucket `media` |
|---|---|
| Shot | `sessions/{sessionId}/{round}-{attempt}/{userId}.jpg` |
| Mặt nạ của shot | Cạnh shot, đuôi `.mask.png` |
| Strip xuất ra | `strips/{stripId}.png` |
| Asset | `assets/{ownerId}/{assetId}.png` |

- Bucket là private. Client lấy ảnh bằng signed URL.
- Storage gói free: 1 GB mỗi project.

**Vấn đề:** Storage gói free có 1 GB, shot chiếm phần lớn. Strip đã lưu riêng vẫn cần shot gốc để chỉnh tiếp.

**Cách xử lý:** job GitHub Actions chạy mỗi ngày trên staging và main (`.github/workflows/keep-alive.yml`).

| Bước | Xoá gì |
|---|---|
| `k406_cleanup()` | Strip `shared` và shot không strip nào dùng, của room đã `ended` quá 24 giờ |
| `k407_cleanup()` | Event `START_SHOT` của session đã kết thúc quá 1 giờ |
| `scripts/cleanup-files.mjs` | File trong Storage không còn dòng nào trỏ tới, quá 24 giờ. Thiếu secret thì bước này tự bỏ qua |

File xoá qua Storage API, không xoá bằng SQL trên `storage.objects`: làm vậy chỉ mất dòng, file vẫn nằm trong bucket.

## 6. Migration

**Vấn đề:** migration chạy tự động lên staging và main. Sửa migration cũ hoặc đổi cột một bước thì làm hỏng dữ liệu
thật hoặc làm sập bản đang chạy.

**Cách xử lý:**

1. Migration đã push: không sửa. Muốn đổi thì tạo migration mới.
2. Đổi tên cột: thêm cột mới, copy dữ liệu, sửa code, rồi mới drop cột cũ ở migration sau.
3. Backup database main trước khi drop bảng hoặc cột.
4. Đóng băng migration lên main trước ngày bảo vệ.
