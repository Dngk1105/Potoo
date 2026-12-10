# Đo cụm máy (D2, D3, D4)

Đo ngày 2026-12-10 trên máy dev (CPU 16 luồng, RTX 4060 Laptop 8 GB, Windows 11), LiveKit local v1.13.11, Python 3.14 venv.
Code và công cụ đo: `services/effect-worker/` (`tools/`). Người gửi là hình vẽ tự sinh, **chưa kiểm viền với người thật**.
Worker chạy bằng MediaPipe selfie segmenter (model `float16`, CPU/XNNPACK). **Chưa đo GPU**: MediaPipe Python trên Windows
không có GPU delegate; đường ONNX Runtime + DirectML chưa làm.

## Số đo

| # | Phép đo | Kết quả | Chắc chắn |
|---|---|---|---|
| D2 | Độ trễ khung vào → khung ra, 1 người, 15 fps, qua LiveKit local | p50 **47 ms**, p95 ~55 ms. Không có worker (đọc thẳng track camera): 18 ms. Worker thêm ~30 ms | Đo thật (mã thời gian 32 bit nhúng trong khung, cùng một máy nên cùng đồng hồ) |
| D2 | CPU của worker, 1 người 15 fps | ~1,6% của cả máy (16 luồng), GPU 0% | Đo thật |
| D2 | Độ trễ qua LiveKit Cloud | Chưa đo | Cần secret, xem "Chờ Dũng" |
| D3 | Suy luận tách nền một khung 640×360 (ghép khung + mặt nạ) | ~8 ms một mình, 17–18 ms khi 4–16 luồng cùng chạy | Đo thật |
| D3 | Chỉ suy luận, không mạng, nhiều luồng trong một tiến trình, giữ đủ fps | 15 fps: **24 luồng** đủ, 32 luồng tụt còn 12,6. 24 fps: **16 luồng** đủ, 24 luồng tụt còn 16,8 | Đo thật, là trần lý thuyết (CPU 16 luồng) |
| D3 | Đủ đường: LiveKit + giải mã + mã hoá, 1 worker, người gửi và probe chạy cùng máy | 4 người 15 fps: 15 fps mỗi người, p50 80 ms. 4 người 24 fps: 24 fps mỗi người, p50 ~63 ms. 6 và 8 người 15 fps: tụt (~7 fps mỗi người, trễ 0,5–1,9 s) | Đo thật, nhưng 6–8 người có thể bị chính công cụ đo (8 người gửi giả, probe, đều Python trên cùng máy) làm nghẽn. CPU cả máy chỉ ~16%, nên nghẽn do một tiến trình Python (GIL) hoặc công cụ đo, không phải hết CPU |
| D3 | Máy CPU khác | Chưa đo | Xem "Chờ Dũng" |
| D4 | Hai worker, tắt ngang (taskkill /F cả cây tiến trình) worker đang giữ việc của `a` | Hình của `a` mất **6,1 giây** (6,4 giây tính từ lúc tắt). Hình của `b` do worker kia lo không bị đứt. Hạn 5 giây hết lúc ~163,5; worker còn lại nhận lúc 163,55; khung đầu tiên ra lúc 164,4 | Đo thật 1 lần, server giả (`tools/fake_server.py`, `Retry-After: 1`). Số cũ, xem bốn dòng dưới |
| D4 | Như trên, **app thật, API thật, trình duyệt thật** (Edge), khoảng trống giữa hai khung hình trên máy Bình | **3,5–5,6 giây** (8 lần: 5,2 · 5,0 · 3,5 · 4,6 · 5,6 · 4,3 · 4,5 · 4,2) | Đo thật, LiveKit local, cam giả. Dưới 3 giây đầu hình đứng, sau đó máy xem tự cắt nền |
| D4 | Tắt ngang worker duy nhất giữa session đang chụp: máy xem về đường cũ | **3,5 và 3,6 giây**, session vẫn ra đủ strip | Đo thật 2 lần |
| D4 | Worker rời room, tính tới lúc máy người khác hết thấy hình của nó | Bấm tắt 0,1–0,4 · mời ra 1,2–3,6 · rời room 1,4–2,5 · host giao rồi rời 1,9–4,4 giây (tính cả lúc host chuyển trang) | Đo thật 3–4 lần. Mời ra và rời room phải chờ lần gia hạn kế tiếp, tối đa 2–2,5 giây |

## Cách đo

- **Độ trễ**: `tools/sender.py` vẽ người giả 640×360 và đóng mã thời gian (ms) thành 32 khối 16 px ở mép trên mỗi khung.
  `tools/probe.py` đọc track `processed:{user}`, giải mã mã trong nửa trên, lấy giờ hiện tại trừ đi. Cờ `--raw` đo thẳng track
  camera để biết mức nền của LiveKit.
- **Một worker**: `tools/fake_server.py ROOM USERS` (server giả đúng `worker-protocol.md`), rồi `python -m potoo_worker.main`
  với `POTOO_URL=http://127.0.0.1:8787 WORKER_KEY=w1 WORKER_CAPACITY=N`.
- **Sức chứa**: `tools/bench.py FPS N,N` (chỉ suy luận) và `tools/live.sh N FPS` (đủ đường).
- **Failover**: hai worker (`w1` sức chứa 1, `w2` sức chứa 2), mỗi người một việc, tắt `w1` khi `probe.py` đang chạy, đọc
  `probe-log.json` tìm khoảng đứt dài nhất của người đó.

## Điều thấy được

- Độ trễ ~50–80 ms, nhỏ hơn nhiều mức khó chịu khi tạo dáng. Phần lớn là LiveKit hai chiều (18 ms mỗi lượt đọc) cộng một lần mã hoá lại.
- Thời gian failover ≈ **hạn 5 giây + chờ nhận việc + vào room (~1 giây)**. Đây là giá của luật "hạn 5 giây". Worker rảnh
  hỏi lại sau 1 giây khi đang có việc (server trả `Retry-After: 1`), nên không phải chờ 10 giây. Riêng lần bật đầu tiên, lúc cả
  hệ thống chưa có việc nào, có thể chờ tới 10 giây mới thấy hình của worker.
- Một worker nhiều người: MediaPipe không phải điểm nghẽn, mà là bản thân tiến trình Python. Nếu D5 chọn làm E6, mỗi tiến
  trình lo ~4 người, muốn nhiều hơn thì chạy nhiều tiến trình/container trên một máy.
- Băng thông: mỗi người dùng một khung 640×720 mã hoá thêm, tốn băng thông LiveKit gấp đôi (đã nêu ở `architecture.md` 6.5).

## Lỗi chỉ lộ ra khi ghép thật (đã sửa)

- **Worker chết mà máy xem không biết.** Bản trước nhìn `video.currentTime`, nhưng với hình trực tiếp số này vẫn chạy khi không còn
  khung nào tới: hơn 8 giây vẫn giữ hình đứng. Nay đếm số khung đã hiện (`modules/group-slot/vision/live-cut.ts`).
- **Máy khoẻ không nhận được việc nào.** Không đặt `WORKER_CAPACITY` thì máy này tự đo ra hơn 64 người, server từ chối (400). Nay
  tối đa 4 người mỗi tiến trình, đúng số đo D3.

- **Docker image không chạy được**, thiếu `libEGL`. Nay build được (`python:3.12-slim`, 1,4 GB) và đã chạy thật một lần: tự đo 4 người,
  qua đủ tắt, mời ra, rời room.

## Chạy lại test

`node scripts/create-worker-key.mjs <tên>` hai lần, đặt `NEXT_PUBLIC_WORKER_ENABLED=1` trong `.env.local`, `E2E_WORKER_KEYS=<khoá 1>,<khoá 2>`,
`E2E_WORKER_PYTHON=<python.exe của venv>`, rồi `npx playwright test e2e/worker.spec.ts`. Thiếu các biến đó thì test tự bỏ qua. Đừng sửa code
lúc test chạy: dev server nạp lại trang, cả nhóm mất READY và test hỏng oan.

Docker với LiveKit local: thêm `--network container:potoo-livekit`, vì server đưa địa chỉ `localhost:7880`. LiveKit Cloud thì không cần.

## Đề xuất cho D5 (không tự quyết)

**Làm E6 như thiết kế.** Ghép thật đã chạy: hình của worker tới máy người khác ở lobby và booth, rút một máy thì máy khác nhận
sau 3,5–5,6 giây, worker chết hết thì về đường cũ sau 3,5 giây, strip luôn đủ. Test: `e2e/worker.spec.ts`.

Nhóm cần chấp nhận: hình của một người đứng khoảng 3 giây rồi đổi về cắt nền trên máy xem. Muốn ngắn hơn thì giảm hạn 5 giây, đổi
lại máy mạng yếu dễ bị lấy việc oan.

Còn hai điều chưa biết: độ trễ qua LiveKit Cloud, và viền cắt với người thật.

## Chưa làm

- GPU (ONNX Runtime + DirectML hoặc CUDA); số đo hiện chỉ có CPU.
- Viền thật với ảnh người thật.
