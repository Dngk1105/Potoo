# Worker xử lý hình (Python)

Máy làm việc của cụm: nhận việc từ server, vào room LiveKit, tách nền video của một người, phát lại track
`processed:{userId}` (640×720: nửa trên hình, nửa dưới mặt nạ). Giao thức: `docs/design/effect-worker.md`.

## Chạy trên Windows (bấm đúp)

Bấm đúp `start-worker.cmd`. Lần đầu nó cài thư viện, tải model và hỏi khoá `wk_...` của máy; các lần sau chạy luôn. Khoá lưu ở
`%USERPROFILE%\.potoo`, mã hoá theo tài khoản Windows. Thêm `-Main` để chạy cho production, `-NewKey` để nhập khoá khác.

## Chạy bằng Docker (một lệnh)

```powershell
docker build -t potoo-worker services/effect-worker; docker run --rm -e POTOO_URL=https://... -e WORKER_KEY=... potoo-worker
```

Biến môi trường: `POTOO_URL`, `WORKER_KEY` (bắt buộc), `WORKER_CAPACITY` (bỏ trống thì tự đo), `WORKER_FPS` (mặc định 15).
Không giữ khoá LiveKit, không mở cổng, không lưu gì trên máy.

## Chạy không Docker (dev)

```powershell
cd services/effect-worker
# đặt venv NGOÀI repo (ESLint của repo quét cả venv nếu để trong repo)
python -m venv $HOME\potoo-effect-venv; & $HOME\potoo-effect-venv\Scripts\pip install -r requirements-dev.txt
# model (không commit): tải từ Google MediaPipe vào models/selfie_segmenter.tflite
& $HOME\potoo-effect-venv\Scripts\python -m potoo_worker.main
& $HOME\potoo-effect-venv\Scripts\python -m pytest tests
```

## Công cụ đo (`tools/`)

Chỉ để đo trên LiveKit local, dùng khoá `devkey` của LiveKit local. Kết quả ở `docs/design/effect-worker.md`, mục 5.

- `fake_server.py ROOM USERS [port]`: server giả đúng giao thức (dùng khi API thật chưa có).
- `sender.py ROOM USER [fps] [giây]`: người gửi giả, mỗi khung có mã thời gian.
- `probe.py ROOM USERS GIÂY [--raw] [--save f.png]`: đo độ trễ, fps, khoảng đứt.
- `cpu.py MARKER GIÂY`: CPU và GPU.
