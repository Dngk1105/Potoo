# Việc cho Gemini, đợt cuối

Làm trên nhánh `feat/photobooth-core`. **Mọi luật trong `proposals/gemini-fix.md` vẫn áp dụng** (mục "Mỗi lỗi", "Cấm", "Lệnh"), trừ các chỗ
dưới đây nói khác.

## Làm cùng lúc với một phiên Claude

Phiên Claude đang chạy worker thật trên cùng thư mục này.

| Của Claude, **đừng sửa** | Của bạn |
|---|---|
| `services/`, `app/api/worker/`, `app/api/worker-*.ts`, `app/api/livekit*`, `app/api/rooms/[roomId]/processing/`, `core/adapters/real/realtime.ts`, `modules/group-slot/`, `modules/room/state/media-elements.ts`, `proposals/cluster-test.md`, `proposals/worker-protocol.md` | Các file nêu trong từng việc dưới đây |

- Commit đúng file của mình: `git commit -m "..." -- <file>`. File của bên kia báo đỏ thì chờ rồi chạy lại, không sửa hộ.
- `proposals/progress.md` hai bên cùng sửa: **bạn không sửa file này**, chỉ ghi vào `gemini-fix-report.md`.
- Migration của bạn (nếu cần) dùng tiền tố `2026121023xxxx`.
- Dev server cổng 3000 và Docker đang chạy sẵn. Không tắt, không khởi động lại, không chạy `next build`.

## Test: đổi so với lần trước

**Chỉ chạy test của file mình vừa sửa.** Không chạy toàn bộ Playwright: phiên Claude chạy một lần khi cả hai bên xong. Trước khi chạy một
file Playwright thì `mkdir .git/e2e.lock`; thất bại nghĩa là bên kia đang chạy, chờ rồi thử lại. Chạy xong `rmdir .git/e2e.lock`.

## Việc, theo thứ tự

### 1. Năm lỗi vặt: 21, 25, 28, 29, 31

Chi tiết ở `gemini-findings.md`, ghi chú ở bảng "Sửa sau" trong `gemini-triage.md`. Mỗi lỗi test đỏ trước rồi mới sửa.

- Lỗi 25 (iPhone không có tiếng): chưa chắc là lỗi. Chỉ thêm cách an toàn: trình duyệt chặn tiếng thì hiện nút "Bật tiếng". Ghi "chưa thử
  iPhone thật".
- Lỗi 28: server từ chối strip quá lớn hoặc có số vô lý (NaN, quá to). Strip đã lưu từ trước vẫn phải mở được.
- Lỗi nào sửa phải động vào file của Claude thì bỏ qua, ghi lý do.

### 2. Trang theo dõi cụm worker (E9)

Trang `/cluster`: máy nào đang bật, đang lo mấy việc, việc chuyển máy thì thấy được. Tự làm mới mỗi 2 giây.

- Đọc bảng `worker_machines`, `worker_jobs` ở server (`supabase/migrations/20261210210000_e6_worker.sql`). Client không đọc thẳng bảng.
- File mới: `app/cluster/page.tsx`, `app/api/cluster/route.ts`, phần giao diện đặt cạnh trang.
- Chỉ người đã đăng nhập xem được. Cờ `NEXT_PUBLIC_WORKER_ENABLED` tắt thì trang và API trả 404.
- Chỉ trả: tên máy, đang bật hay không (có `last_seen_at` trong 15 giây), sức chứa, số việc, và mã ngắn 4 ký tự của mỗi việc. **Không trả**
  mã băm khoá, tên người, mã room, mã user.
- Theo giao diện đang có, dùng component trong `core/ui`.
- Test API: chưa đăng nhập thì 401; tắt cờ thì 404; kết quả không chứa trường cấm.

### 3. Tài liệu chuẩn bị demo

Viết tiếng Việt, câu ngắn, theo `.agents/skills/photobooth-vn/SKILL.md`. Không chắc số nào thì ghi "ước tính" hoặc "chưa đo". Không sửa `docs/`.

| File | Nội dung |
|---|---|
| `proposals/main-checklist.md` (F3) | Từng bước đưa lên staging rồi main: migration, biến môi trường (chỉ ghi **tên** biến), webhook LiveKit, tắt đăng nhập email, việc sẽ xoá dữ liệu. Mỗi bước: ai làm, kiểm thế nào là xong, lùi lại thế nào. Nguồn: `plan.md` mục 8, mục "Chờ Dũng" trong `progress.md`, và tìm `process.env` trong code |
| `proposals/demo-script.md` (F5) | Kịch bản 5 phút, 3–4 người: phút nào ai bấm gì, nói gì. Kèm phương án khi mạng hỏng, máy hỏng cam, worker không chạy |
| `proposals/docs-patch.md` (F6) | Bảng: file trong `docs/`, chỗ nào sai so với code, câu mới đề xuất. Nguồn: `docs-changes.md`, `grill-log.md` |
| `scripts/measure-session.mjs` (F2) | Đo trên database local: dung lượng trung bình một shot, thời gian mỗi round (từ lúc phát lệnh tới shot cuối). Chỉ đọc. Chạy bằng `node scripts/measure-session.mjs`, dán kết quả thật vào `proposals/measure.md` |

## Báo cáo

Thêm mục "Đợt cuối" vào `proposals/gemini-fix-report.md`: mỗi việc một dòng gồm trạng thái, commit, test chứng minh, chưa kiểm được gì. Chưa chạy
thì ghi chưa chạy.
