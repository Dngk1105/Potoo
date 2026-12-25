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
| Lỗi | Hạn 5 giây; máy chết thì máy khác nhận. Máy mạng yếu hoặc chậm tự nhả việc |
| Quy mô | Worker tự tìm đến; thêm bớt máy không sửa cấu hình server |
| Khác biệt | Worker tự đo lúc bật để biết lo được mấy người, tối đa 4 người mỗi tiến trình |

### Nhiều máy cùng chạy

**Vấn đề:** máy mạng yếu vẫn gia hạn được, vì lời gọi gia hạn rất nhỏ, nên giữ việc trong khi video giật.

**Cách xử lý:** worker tự theo dõi từng việc và nhả khi gặp một trong ba điều:

| Dấu hiệu | Ngưỡng |
|---|---|
| LiveKit báo đường truyền của chính worker là kém | Liên tục 4 giây |
| Gia hạn chậm trên 1,5 giây hoặc lỗi | Hai lần liền |
| Xử lý dưới nửa số hình cần làm | Trong 4 giây, khi người đó gửi từ 8 hình/giây |

- Nhả xong thì nghỉ 30 giây, tái phạm thì nghỉ gấp đôi, tối đa 4 phút. Trong lúc nghỉ, `/cluster` ghi sức chứa 0.
- Người dùng gửi ít hình vì mạng của họ yếu thì worker giữ việc, vì đổi máy cũng không khá hơn.
- Máy đang có việc hỏi chậm hơn 1 giây cho mỗi việc đang giữ, nên máy rảnh nhận trước.
- Không còn máy nào khoẻ thì máy xem tự tách nền.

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

Băng thông không phụ thuộc số máy worker: mỗi người luôn có đúng một luồng `processed`, dù một hay năm máy làm. Worker xin lớp
360p của camera và phát tối đa 800 kbps. Room 4 người, trần lý thuyết: khoảng 18 Mbps khi mọi người bật worker, 4 Mbps khi không.

| | Giá trị |
|---|---|
| Identity | `worker:{jobId}` |
| Nghe | Chỉ camera của `{userId}`; không nghe mic |
| Phát | Track video `processed:{userId}`, 640×720: nửa trên là hình, nửa dưới là mặt nạ (trắng là người) |
| Token | Sống 60 giây, chỉ phát camera, không gửi data, không sửa attribute |

- WebRTC không truyền được nền trong suốt, nên mặt nạ gửi kèm trong cùng khung hình.
- Máy xem ghép hình với mặt nạ bằng WebGL (`modules/group-slot/vision/matte.ts`), không đọc điểm ảnh về CPU. Không có WebGL thì ghép bằng CPU.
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
| Thêm máy | Mỗi máy một khoá, chạy cùng lệnh trên. Không sửa server; máy mới tự nhận việc trong tối đa 10 giây |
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
