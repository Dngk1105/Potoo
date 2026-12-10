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
Mất mạng tới server quá 5 giây thì cũng tự dừng. Rảnh thì hỏi theo `Retry-After`: server trả 1 giây khi đang có việc chạy
hoặc chờ (để nhận thay máy chết cho nhanh), 10 giây khi không có việc nào. Không có header thì 10 giây.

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

## Phía server (E6, đã làm)

- Tạo khoá cho một máy: `node scripts/create-worker-key.mjs <tên máy>`. In khoá đúng một lần; database chỉ giữ mã băm.
  Thu khoá: `update public.worker_machines set revoked_at = now() where name = '...'` (máy đó nhận 401 từ lời gọi kế tiếp).
- Lỗi chung: `{ "error": { "code", "message" } }`. `claim` trả 400 khi thân sai, 503 khi server chưa sẵn sàng (worker thử lại sau).
- `accessories` hiện luôn là `[]`: máy xem tự vẽ accessory. Worker chỉ cắt người ra khỏi nền.
- `renew` và `release` chỉ có tác dụng với máy đang giữ việc. Không cần gửi `running`; server tự đếm số việc của máy theo
  `capacity` ở lần `claim`.
- Token LiveKit sống 60 giây (chỉ kiểm lúc kết nối), `canPublishSources` chỉ có camera, không gửi được data, không sửa được
  thuộc tính. Identity là `worker:{jobId}`; webhook đuổi tên này nếu việc không có thật, sai room hoặc hết hạn.
- Cờ: `NEXT_PUBLIC_WORKER_ENABLED=1` bật tính năng (mặc định tắt). `WORKER_MAX_JOBS` là trần số việc chạy cùng lúc (mặc định 8).
- Hết người trong room (không tính worker) thì mọi việc của room bị xoá; worker nhận 410 ở lần `renew` kế tiếp và rời room.
