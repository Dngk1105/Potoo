# Giao thức giữa server và worker

Dùng chung cho `services/effect-worker` (Python) và `app/api/worker` (Next.js). Đổi gì thì sửa file này trước.
Dựa trên `architecture.md` mục 6. E6 mặc định **tắt** cho tới khi Dũng quyết ở D5.

## Gọi HTTP

Mọi lời gọi có `Authorization: Bearer <khoá của máy>`. Mỗi máy một khoá; database chỉ lưu mã băm SHA-256.

| Lời gọi | Gửi | Nhận |
|---|---|---|
| `POST /api/worker/claim` | `{ version: 1, capacity, running: jobId[] }` | 200 `{ job }`; 204 khi không có việc, kèm `Retry-After` (giây); 401 sai khoá; 426 phiên bản cũ |
| `POST /api/worker/jobs/{id}/renew` | `{}` | 200 `{ leaseExpiresAt }`; 410 việc đã bị lấy lại hoặc đã tắt |
| `POST /api/worker/jobs/{id}/release` | `{ reason }` | 204 |

`job = { id, roomId, userId, livekitUrl, token, leaseSeconds: 5, accessories: string[] }`

Worker gia hạn mỗi 2 giây. Quá 5 giây không gia hạn thì máy khác nhận được việc đó. Nhận 410 thì dừng ngay và rời room.
Mất mạng tới server quá 5 giây thì cũng tự dừng. Rảnh thì hỏi theo `Retry-After`, mặc định 10 giây.

## Trong room LiveKit

| | Giá trị |
|---|---|
| Identity | `worker:{jobId}` |
| Nghe | Chỉ video camera của `{userId}`. Không nghe tiếng |
| Phát | Một track video tên `processed:{userId}` |
| Khung hình | Rộng 640, cao 720: nửa trên là hình 640×360, nửa dưới là mặt nạ đen trắng 640×360 (trắng là người) |

Token do server cấp: đúng room, được nghe, được phát video, hết hạn ngắn. Worker không giữ khoá LiveKit.

## Biến môi trường của worker

`POTOO_URL`, `WORKER_KEY`, `WORKER_CAPACITY` (bỏ trống thì tự đo lúc bật).
