# Route Handler: `server-api`

Luật quyền: `docs/design/permissions.md`. Luồng realtime: `docs/design/realtime.md`. Route không thay thế RLS.

## Quy ước chung

- Trừ webhook, worker và `/api/health`, caller phải đăng nhập Supabase. Server lấy user từ cookie hoặc bearer token; không nhận `user_id`, role hay quyền từ body.
- Đăng nhập bằng cookie: request ghi phải có `Origin` trùng origin của app, sai thì 403.
- Body là JSON, trường `camelCase`. Không nhận trường lạ ở route của room và strip.
- Lỗi trả `{"error":{"code":"...","message":"..."}}`. `message` không chứa secret. Response có token hoặc signed URL không được cache.
- Key secret Supabase chỉ ở server. Route dùng key này tự kiểm tra quyền; thao tác nhiều dòng chạy trong hàm SQL.
- DB đã ghi mà LiveKit lỗi: route trả 503, client tải lại state rồi gọi lại. Các lệnh gọi lại được.
- Route không gửi `ROOM_CHANGED`; client vừa gọi thành công tự gửi qua `RoomBus`.

| Mã | Code | Khi |
|---|---|---|
| 400 | `INVALID_REQUEST` | Body, UUID hoặc trường sai |
| 401 | `UNAUTHENTICATED` | Chưa đăng nhập |
| 403 | `FORBIDDEN` | Không đủ quyền |
| 404 | `NOT_FOUND` | Không tồn tại, hoặc cần che sự tồn tại |
| 409 | `CONFLICT` | State không cho phép |
| 503 | `SERVICE_UNAVAILABLE` | DB, Storage hoặc LiveKit không sẵn sàng |

## Room

| Method, path | Ai được gọi | Body | Ghi chú |
|---|---|---|---|
| `POST /api/rooms` | user | `name?`, `settings?` (`approveJoins`, `countdownSeconds`, `maxSessions`) | 201 `{ roomId, pin }`. Hết sức chứa: 202 `{ position }`, client gọi lại để giữ chỗ trong hàng |
| `POST /api/rooms/peek` | user | `roomId` hoặc `pin` | Thông tin cho màn prejoin. Không vào room |
| `POST /api/rooms/join` | user | `roomId` hoặc `pin`, `displayName?` | 200 vào thẳng; 202 chờ host duyệt; 409 `ROOM_FULL`; 429 `RATE_LIMITED` |
| `PATCH /api/rooms/{id}` | host | Một hoặc nhiều: `name`, `settings`, `themeId`, `frameId`, `mode`, `stripDraft`, `locked` | `settings` thay toàn bộ, tối đa 16 KiB |
| `POST /api/rooms/{id}/requests` | host | `userId`, `admit` | Duyệt hoặc từ chối người chờ |
| `POST /api/rooms/{id}/kick`, `/block` | host | `userId` | Ghi DB rồi gọi `RemoveParticipant` |
| `POST /api/rooms/{id}/host` | host | `userId` | Chuyển host cho người đang kết nối |
| `POST /api/rooms/{id}/leave` | member | `{}` | host phải chuyển host trước, không thì 409 |
| `POST /api/rooms/{id}/end` | host | `{}` | Room `ended`, gọi `DeleteRoom` |
| `POST /api/rooms/{id}/livekit-token` | member | `{}` | Room `open` hoặc `locked`. 200 `{ url, token, role }`. Token sống 5 phút |
| `GET`, `POST /api/rooms/{id}/processing` | member | `enabled` | Xem, bật, tắt worker xử lý video của mình. 409 `DISABLED` hoặc `FULL` |
| `PUT /api/rooms/{id}/slots` | host | `slots` | Không còn màn nào gọi; chỗ đổi slot nằm trong `stripDraft` |

## Session và shot

| Method, path | Ai được gọi | Body | Ghi chú |
|---|---|---|---|
| `POST /api/rooms/{id}/sessions` | host | `boothVersion`, `memberIds` | 201 `{ sessionId }`. 409 `STALE` (booth hoặc người đã đổi), `INVALID_DRAFT` (frame không hợp số người), `SESSION_LIMIT` |
| `POST /api/sessions/{id}/end` | host | `{}` | Kết thúc, tức huỷ session đang chạy |
| `POST /api/sessions/{id}/shots` | Người chụp | `round`, `attempt`, `look?` | Gọi sau khi upload file. Gọi lại trả cùng shot. 409 `CONFLICT` chưa thấy file, `STALE` round đã chụp lại |
| `POST /api/rooms/{id}/start-shot` | host | `sessionId`, `requestId`, `round`, `delayMs`, `retry?` | Xem `shot-events.md` |
| `POST /api/rooms/{id}/start-shot/verify` | member | `envelope`, `claimRequestId` | Xem `shot-events.md` |
| `PUT /api/rooms/{id}/shot-session` | host | `sessionId` hoặc null | Không còn màn nào gọi; bắt đầu session tự chọn session |
| `GET /api/start-shot-public-key` | user | | Public key kiểm chữ ký `START_SHOT` |

Không có route tạo strip: database tạo strip khi nhận đủ shot.

## Hiệu năng

| Method, path | Ai được gọi | Body | Ghi chú |
|---|---|---|---|
| `POST /api/performance` | user | `name`, `value` | Ghi một số đo được phép. Tối đa 512 byte; 204 khi đã ghi |
| `POST /api/performance/request` | user | `operation`, `outcome`, `clientTotalMs` và thời gian các phần được đo nếu có | Ghi thời gian của request thuộc luồng đã chọn. Tối đa 1024 byte; 204 khi đã ghi |

Hai route kiểm tra tên và giá trị, lấy môi trường từ server và dùng chung giới hạn 120 số đo mỗi user mỗi phút; vượt giới hạn trả 429 `RATE_LIMITED`. Body không nhận ID user, room hoặc session, URL, IP hay nội dung lỗi. Số đo do client gửi không phải bằng chứng kiểm toán phía server. Client gửi best-effort: lỗi gửi không chặn thao tác chính.

## Strip

| Method, path | Ai được gọi | Ghi chú |
|---|---|---|
| `GET /api/strips?roomId=` | Người từng ở room | Strip của room. Strip không có mặt caller trả `mine: false`, không kèm nội dung. `stripId` lọc một strip; `size=full` trả ảnh gốc thay ảnh nhỏ |
| `GET /api/strips` | user | Strip đã lưu riêng của caller |
| `POST /api/strips/{id}/save` | owner | Tạo bản personal. Lưu hai lần trả cùng bản |
| `PATCH /api/strips/{id}` | Người lưu strip personal; owner của strip shared | `canvasJson`, `exported`. Từ chối `canvasJson` quá 256 KB hoặc có số vô lý |
| `PATCH /api/strips/{id}/owner` | owner | `visibility`, `hidden` của chính caller. Chưa có màn nào dùng |
| `POST /api/strips/{id}/share`, `POST /api/strips/open` | | Luôn trả 403 `SHARING_DISABLED` |

## Worker

Giao thức: `docs/design/effect-worker.md`.

| Method, path | Ai được gọi |
|---|---|
| `POST /api/worker/claim`, `/api/worker/jobs/{id}/renew`, `/api/worker/jobs/{id}/release` | Worker có khoá |
| `GET /api/cluster` | user, khi `NEXT_PUBLIC_WORKER_ENABLED=1`; không thì 404. Không trả mã room, mã user, khoá |

## `POST /api/livekit/webhook`

Chữ ký LiveKit sai hoặc thiếu: 401. Lỗi tạm thời: 503 để LiveKit gọi lại; mọi bước gọi lại được.

| Event | Server làm |
|---|---|
| `participant_joined` | Đuổi người không còn là member, bị block hoặc room `ended`; đặt lại `role` theo DB; xoá `disconnected_at`. Worker: kiểm tra theo việc đang giữ |
| `participant_left` | Ghi `disconnected_at`. Sau 20 giây, ai vẫn vắng thì xoá khỏi room, chuyển host nếu cần. Room không còn ai thì xoá việc của worker |
| `room_finished` | Room `ended`, kết thúc mọi session |

Cả room cùng mất mạng thì không ai bị xoá sau 20 giây; room đợi 5 phút rồi mới kết thúc.
