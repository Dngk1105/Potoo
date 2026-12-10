# Danh sách việc đưa lên staging rồi main (F3)

Viết ngày 2026-12-10. Chỉ ghi **tên** biến, không ghi giá trị. Chưa bước nào được chạy trên cloud: mọi cột "Xong khi" là điều cần kiểm, chưa phải kết quả đã kiểm.

Thứ tự: staging trước, thấy ổn rồi mới làm lại từng bước trên main. Người làm mặc định là Dũng (giữ tài khoản cloud); Quân, nhóm chỉ làm bước nói rõ.

## A. Trước khi đụng cloud

| # | Việc | Ai | Xong khi | Lùi lại |
|---|---|---|---|---|
| A1 | Báo cả nhóm: nhánh `feat/photobooth-core` sắp vào `dev`. Quân chép tay phần sửa `room-lobby-flow.tsx` sang chỗ mới (file đó bị bỏ) | Dũng | Quân nhắn đã xong | Hoãn gộp |
| A2 | Xoá mục "Nhánh `feat/photobooth-core`" trong `AGENTS.md` khi gộp vào `dev` | Dũng | Mục đã biến mất khỏi `AGENTS.md` | Hoàn tác commit |
| A3 | `npm run check`, `npm run test:rls`, `npx playwright test` xanh trên máy | Dũng | Cả ba xanh (hai file `four-users.sql`, `k406-k407-lifecycle.sql` đỏ sẵn do dữ liệu cũ) | Sửa rồi chạy lại |
| A4 | `node scripts/check-migrations.mjs origin/dev` | Dũng | Không báo lỗi | Đổi tên hoặc tạo migration mới, không sửa file đã push |

## B. Cơ sở dữ liệu (Supabase)

Migration của nhánh này: từ `20261210090000_c2_room.sql` đến `20261210220300_fix_e_processing_stop.sql` (15 file, xem `ls supabase/migrations`). CI `Migrate` tự đẩy khi push vào `staging` hoặc `main`.

| # | Việc | Ai | Xong khi | Lùi lại |
|---|---|---|---|---|
| B1 | **Sao lưu trước** (dump project `potoo-staging`, rồi `potoo-main`) | Dũng | Có file dump | Không lùi được migration, chỉ khôi phục từ dump |
| B2 | Push vào `staging`, xem job `Migrate` xanh | Dũng | Job xanh, bước "schema bằng migrations" không báo lệch | Khôi phục dump; migration đã lên không sửa được |
| B3 | Chạy `npm run gen:types` trỏ tới staging, thấy `git diff` rỗng | Dũng | Không đổi file types | Tạo migration mới để sửa |
| B4 | Lặp B1–B3 cho `main` | Dũng | Như trên | Như trên |

**Việc sẽ xoá dữ liệu thật** (migration C2–C4):

- Job dọn hằng ngày xoá strip chưa lưu và shot thừa của room đã kết thúc quá 24 giờ. Room kết thúc trước đó được tính lại từ lúc chạy migration, nên lần chạy đầu có thể xoá nhiều.
- Migration C4 làm `shots.session_id`, `shots.user_id` được rỗng và bỏ khoá ngoại: xoá tài khoản không xoá strip nữa.
- Bước xoá file trong job hằng ngày tự bỏ qua nếu thiếu secret GitHub (xem mục D).

Trước B4 hãy hỏi cả nhóm có ai cần giữ ảnh cũ ở `main` không.

## C. Biến môi trường (Vercel, từng môi trường Preview và Production)

| Tên biến | Dùng để | Bắt buộc | Ghi chú |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | địa chỉ project | có | khác nhau giữa staging và main |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | khoá công khai | có | |
| `SUPABASE_SECRET_KEY` | server gọi database | có | không bao giờ để `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_LIVEKIT_URL` | địa chỉ LiveKit | có | |
| `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | cấp token và nhận webhook | có | |
| `START_SHOT_SIGNING_KEY` | ký lệnh chụp | có | main chưa có: thiếu thì **không chụp được** |
| `START_SHOT_ED25519_PRIVATE_KEY` | ký lệnh chụp | có | như trên |
| `ROOM_CAPACITY` | số room mở cùng lúc | không | trống là không giới hạn; ước tính 15 room (60 người), chốt sau khi đo (`measure.md`) |
| `SHOT_RETENTION_HOURS` | giữ shot thừa bao lâu | không | `/api/health` đọc biến này |
| `NEXT_PUBLIC_WORKER_ENABLED` | bật cụm worker (`1`) | không | mặc định tắt; tắt thì app y như cũ, `/cluster` trả 404 |
| `WORKER_MAX_JOBS` | trần số việc worker cùng lúc | không | mặc định 8 |

Không đặt trên Vercel: `MEDIA_ADAPTER` (chỉ máy dev, để dùng video mẫu), các biến `LOCAL_SUPABASE_*`, `SUPABASE_DB_CONTAINER`.

| # | Việc | Ai | Xong khi | Lùi lại |
|---|---|---|---|---|
| C1 | Tạo khoá ký lệnh chụp cho main, đặt hai biến `START_SHOT_*` | Dũng | `/api/health` của main không báo thiếu khoá | Xoá biến; main không chụp được |
| C2 | Đặt các biến còn lại theo bảng, rồi redeploy | Dũng | `/api/health` xanh | Xoá biến, redeploy bản trước |
| C3 | Đặt secret `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY` trong environment `staging`, `main` trên GitHub | Dũng | Job dọn hằng ngày không còn ghi "bỏ qua xoá file" | Xoá secret |

## D. LiveKit

| # | Việc | Ai | Xong khi | Lùi lại |
|---|---|---|---|---|
| D1 | Đăng ký webhook trên LiveKit Cloud cho main, trỏ tới `/api/livekit/webhook` của domain main (staging đã có thì kiểm lại) | Dũng | Rớt mạng thử: người rớt bị loại sau ~20 giây, host chuyển được | Xoá webhook; rớt mạng không ai xử lý |
| D2 | Dùng đúng `LIVEKIT_API_KEY`/`SECRET` của project có webhook đó | Dũng | Webhook trả 200, không 401 | |

## E. Đăng nhập

| # | Việc | Ai | Xong khi | Lùi lại |
|---|---|---|---|---|
| E1 | **Tắt đăng nhập bằng email** trên Supabase staging và main (app chỉ còn Google) | Dũng | Màn đăng nhập chỉ có Google; gọi API đăng ký email bị từ chối | Bật lại ở Supabase Auth |
| E2 | Kiểm màn đồng ý Google còn đúng: domain, trang privacy `/privacy` | Dũng | Đăng nhập Google chạy trên domain main | |

## F. Worker thật (chỉ nếu demo dùng)

| # | Việc | Ai | Xong khi | Lùi lại |
|---|---|---|---|---|
| F1 | Cấp khoá riêng cho từng máy: `node scripts/create-worker-key.mjs <tên máy>` | Dũng | Mỗi máy có `WORKER_KEY` riêng, khoá chỉ hiện một lần | Đặt `revoked_at` cho máy đó |
| F2 | Đặt `NEXT_PUBLIC_WORKER_ENABLED=1` và `WORKER_MAX_JOBS` | Dũng | `/cluster` thấy máy bật | Bỏ biến, redeploy: app như cũ |
| F3 | Chạy máy worker (`POTOO_URL`, `WORKER_KEY`, `WORKER_CAPACITY`, `WORKER_FPS`) | người giữ máy | Máy hiện "Đang bật" ở `/cluster` | Tắt máy; việc tự chuyển hoặc người dùng tự xử lý |

Bản Docker của worker (`docker build -t potoo-worker services/effect-worker`) đã build và chạy thử một lần ở local; chưa thử với LiveKit Cloud.

## G. Trước demo

| # | Việc | Ai | Xong khi | Lùi lại |
|---|---|---|---|---|
| G1 | Chụp thử một buổi với người thật, 2 điện thoại + 1 laptop (C12) | cả nhóm | Có số đo mới trong `measure.md` | |
| G2 | Dọn kho ảnh Storage, xem dung lượng gói (một shot ~17 KB ở local, xem `measure.md`) | Dũng | Còn chỗ trống cho buổi demo | |
| G3 | Chạy kịch bản `demo-script.md` một lần đủ người | cả nhóm | Không bước nào kẹt | |
