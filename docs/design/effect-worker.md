# Cụm worker xử lý hình

Cụm máy tách nền video trong call thay cho máy người dùng. Mặc định tắt; tắt thì mỗi máy tự tách nền.
Code worker: `services/effect-worker/` (Python). Code server: `app/api/worker/`, `server/worker/`.

## 1. Chia việc

**Vấn đề:** máy yếu tách nền 4 người thì giật. Máy xử lý có thể tắt bất kỳ lúc nào, người dùng không được thấy gián đoạn lâu.

**Cách xử lý:** mỗi người bật xử lý trên server là một việc (`worker_jobs`). Worker tự hỏi việc, giữ việc theo hạn 5 giây.

1. Người dùng bật "Xử lý ảnh trên server" và đồng ý gửi video.
2. Server tạo một việc. Hết suất (`WORKER_MAX_JOBS`, mặc định 8) thì từ chối; máy người dùng tự xử lý.
3. Worker rảnh nhận việc, vào room LiveKit, lấy video của người đó, phát lại kèm mặt nạ.
4. Worker gia hạn mỗi 2 giây. Quá hạn 5 giây thì worker khác nhận được việc.
5. Máy xem không thấy khung hình mới trong 3 giây thì quay về tự tách nền.

| Tính trong suốt | Làm bằng |
|---|---|
| Vị trí | Máy xem chỉ biết track `processed:{userId}`, không biết máy nào phát |
| Lỗi | Hạn 5 giây; máy chết thì máy khác nhận |
| Quy mô | Worker tự tìm đến; thêm bớt máy không sửa cấu hình server |
| Khác biệt | Worker tự đo lúc bật để biết lo được mấy người, tối đa 4 người mỗi tiến trình |

## 2. Giao thức HTTP

Mọi lời gọi có `Authorization: Bearer <khoá của máy>`. Mỗi máy một khoá; database chỉ lưu mã băm SHA-256.

| Lời gọi | Gửi | Nhận |
|---|---|---|
| `POST /api/worker/claim` | `{ version: 1, capacity }` | 200 `{ job }`. 204 không có việc, kèm `Retry-After`. 400 thân sai, 401 sai khoá, 426 worker quá cũ, 503 server chưa sẵn sàng |
| `POST /api/worker/jobs/{id}/renew` | `{}` | 200 `{ leaseExpiresAt }`. 410 việc đã mất: dừng và rời room |
| `POST /api/worker/jobs/{id}/release` | `{ reason }` | 204 |

- `job` gồm `id`, `roomId`, `userId`, `livekitUrl`, `token`, `leaseSeconds`, `accessories`. `accessories` luôn rỗng: máy xem tự vẽ.
- `Retry-After` là 1 giây khi đang có việc nào đó trong hệ thống, 10 giây khi không có.
- Worker mất mạng tới server quá 5 giây thì tự dừng.

## 3. Trong room LiveKit

| | Giá trị |
|---|---|
| Identity | `worker:{jobId}` |
| Nghe | Chỉ camera của `{userId}`; không nghe mic |
| Phát | Track video `processed:{userId}`, 640×720: nửa trên là hình, nửa dưới là mặt nạ (trắng là người) |
| Token | Sống 60 giây, chỉ phát camera, không gửi data, không sửa attribute |

- WebRTC không truyền được nền trong suốt, nên mặt nạ gửi kèm trong cùng khung hình.
- Worker không giữ khoá LiveKit. Webhook đuổi `worker:{jobId}` khi việc không có thật, sai room hoặc hết hạn.
- Máy xem chỉ nhận hình `processed:{userId}` từ worker mà token ghi đúng `userId` đó, nên worker không giả hình người khác được.
- **Giới hạn:** token của worker xem được mọi người trong room, kể cả người không bật tính năng. Code worker chỉ lấy video của
  `{userId}`, nhưng server không chặn. Vì vậy chỉ cấp khoá cho máy của nhóm.
- Worker không tính là người: không hiện trong lưới, không giữ room mở. Room hết người thì mọi việc của room bị xoá.

## 4. Vận hành

| Việc | Cách làm |
|---|---|
| Bật tính năng | `NEXT_PUBLIC_WORKER_ENABLED=1` |
| Tạo khoá cho máy | `node scripts/create-worker-key.mjs <tên máy>`. Khoá hiện một lần |
| Thu khoá | Đặt `worker_machines.revoked_at`. Lần gọi kế tiếp của máy đó nhận 401; server đuổi nó khỏi room và trả việc |
| Chạy worker | Docker image trong `services/effect-worker/`, biến `POTOO_URL`, `WORKER_KEY`; `WORKER_CAPACITY`, `WORKER_FPS` không bắt buộc |
| Xem cụm | Trang `/cluster`: máy đang bật, số việc, việc đang chờ máy |

Worker chỉ gọi ra ngoài, không mở cổng, không lưu gì trên máy.

## 5. Số đo

Đo ngày 2026-12-10, LiveKit local, CPU 16 luồng, cam giả. Chưa đo GPU, LiveKit Cloud và viền cắt với người thật.

| Phép đo | Kết quả |
|---|---|
| Độ trễ khung vào tới khung ra, 1 người, 15 fps | p50 47 ms; không qua worker 18 ms |
| Một worker, 4 người, 24 fps | Đủ 24 fps mỗi người, p50 63 ms |
| Một worker, 6–8 người, 15 fps | Tụt còn khoảng 7 fps |
| Rút máy đang làm, máy khác nhận | 3,5–5,6 giây (8 lần) |
| Rút máy duy nhất, máy xem tự tách nền | 3,5–3,6 giây (2 lần) |
