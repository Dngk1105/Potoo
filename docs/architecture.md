# Kiến trúc tổng thể

Web photobooth cho nhóm tối đa 4 người: host tạo room, member vào bằng link, QR hoặc PIN. Cả room video call qua LiveKit, chụp
cùng countdown; một session ra một strip. Mỗi người lưu strip về gallery của mình và chỉnh trong studio. Một bản code chạy trên
điện thoại và laptop.

## Một buổi chụp

| Bước | Route | Chuyện xảy ra |
|---|---|---|
| Đăng nhập | `/login` | Chỉ Google; máy dev có thêm 4 tài khoản mẫu |
| Tạo hoặc vào room | `/room`, `/room/{id}` | Đặt tên, thử cam và mic. Mặc định host duyệt người vào |
| Lobby | `/room/{id}/lobby` | Host chọn theme, frame, mode. Mỗi người chọn filter, accessory rồi READY |
| Booth | `/room/{id}/booth` | Chụp liền các round. Đủ shot thì database tạo strip |
| Gallery của room | `/room/{id}/gallery` | Xem strip của room, lưu riêng |
| Gallery, studio cá nhân | `/gallery`, `/studio` | Xem, chỉnh, tải PNG strip đã lưu |

Lobby, booth, gallery, studio của room dùng chung một layout giữ kết nối LiveKit, nên chuyển màn không rớt call. Chuyển màn bằng
`Link` hoặc `router.push`; tải lại cả trang là rớt call.

## Tech stack

| Lớp | Dùng | Việc |
|---|---|---|
| Web + API | Next.js App Router, TypeScript | Routing, Route Handler cho API đặc quyền |
| Giao diện | Tailwind 4, `shadcn/ui` | Component, responsive |
| Backend | Supabase: Auth, Postgres, Storage | Đăng nhập Google, RLS, lưu ảnh |
| Video call | LiveKit Cloud; local dùng `livekit-server --dev` | Video booth, event trong room |
| Camera | MediaPipe chạy trong trình duyệt | Tách nền, dò mặt |
| Ảnh strip | Canvas 2D | Vẽ strip, xuất PNG |
| Worker | Python, MediaPipe, Docker; bật tắt được | Tách nền thay máy người dùng |
| Chất lượng | ESLint + `eslint-plugin-boundaries`, Prettier, Lefthook, Vitest, Playwright, GitHub Actions | |

### Version

| Thành phần | Version | Ràng buộc |
|---|---|---|
| Node | 24 LTS (`.nvmrc`, `engines.node`) | Vercel hỗ trợ 22, 24, 26 |
| Package manager | npm (đi kèm Node 24) | Chỉ commit `package-lock.json`. Từ npm 12, install script của dependency chỉ chạy khi có trong `allowScripts` của `package.json`; hiện chỉ duyệt `lefthook` (cài git hook). Nâng version `lefthook` thì chạy lại `npm install-scripts approve lefthook` |
| Next.js | 16.4.6, React 19.3 | `middleware.ts` đổi tên thành `proxy.ts` từ Next 16 |
| TypeScript | 6.0.x | `typescript-eslint` chỉ hỗ trợ TypeScript dưới 6.1. Chưa lên TypeScript 7 |
| ESLint | 9.x | `eslint-plugin-react`, `jsx-a11y`, `import` trong `eslint-config-next` chưa hỗ trợ ESLint 10 |
| Tailwind | 4.3 | |
| LiveKit server local | 1.13.11 (image Docker, script `npm run livekit`) | Chỉ chạy local; staging và main dùng LiveKit Cloud |
| Supabase CLI | 3.2.0 (`devDependencies`) | Lệnh ghi lên cloud phải có `--remote`; thiếu thì chạy vào database local. Trong CI thêm `--yes` |

`npm run typecheck` chạy `next typegen` trước `tsc`: type như `LayoutProps` do Next sinh ra, thiếu thì `tsc` báo lỗi.

## Thư mục

| Thư mục | Chứa gì | Được import |
|---|---|---|
| `app/` | Routing, Route Handler, ghép các module | Mọi thư mục dưới, qua `index.ts` |
| `server/` | Code chỉ chạy trên server, chia theo phần; mỗi phần có `index.ts`. Chỉ `app/` được import | Phần khác trong `server/`, `core/contracts/`, `core/config/`, `core/db/` |
| Màn hình: `modules/lobby`, `booth`, `gallery`, `studio` | Mỗi thư mục một màn | Năng lực, `strip`, `core/` |
| Năng lực: `modules/room`, `theme`, `effects`, `group-slot` | Phần nhiều màn cùng dùng | `strip`, `core/` |
| `modules/strip/` | Luật và cách vẽ strip | `core/` |
| `core/contracts/` | Port, FrameManifest, event realtime | Không import gì trong repo |
| `core/adapters/` | Adapter của từng port: `real/`, `mock/` | `core/contracts/`, `core/db/`, `core/config/` |
| `core/ui/` | Token, component dùng chung | `core/contracts/` |
| `core/i18n/` | Toàn bộ chữ UI tiếng Việt: một file `messages/<màn hình>.json` cho mỗi module, gộp trong `messages.ts`; `request.ts` chọn locale. ESLint chặn chữ cứng: `i18next/no-literal-string` cho chữ giữa thẻ, `no-restricted-syntax` cho chuỗi có dấu tiếng Việt trong prop, `toast` và hàm. Code không phải component dùng `translate.ts` | Không import gì trong repo |
| `core/auth/` | Hàm `can()`, chưa màn nào gọi | `core/contracts/` |
| `core/config/` | Đọc biến môi trường trên server | `core/contracts/` |
| `core/db/` | Type sinh từ DB, type `Db` của Supabase client | `core/contracts/` |
| `core/vision/` | Nạp MediaPipe | Không import gì trong repo |
| `services/effect-worker/` | Worker Python | Không import gì, nói chuyện qua API |
| `supabase/` | Migration, seed, `config.toml` | |
| `e2e/`, `tests/rls/` | Test Playwright, test RLS | |

| Phần của `server/` | Việc |
|---|---|
| `http` | `withRouteAuth` kiểm tra đăng nhập, đọc body, trả lỗi |
| `db` | Nơi duy nhất tạo Supabase client dùng secret key |
| `livekit` | Cấp token, gọi LiveKit server API, xử lý webhook |
| `start-shot` | Cấp, ký, xác minh `START_SHOT` |
| `performance` | Xác định môi trường và đo thời gian xử lý, database, Storage cho request được chọn |
| `rooms`, `strips` | Lệnh kick, block, chuyển host; danh sách strip |
| `worker` | Xác thực máy worker |

| Module | Việc |
|---|---|
| `room` | Tạo và vào room, kết nối LiveKit, cam và mic, PRESENCE |
| `lobby` | Chọn theme, frame, mode; strip nháp; READY; người trong room |
| `booth` | Chạy session: round, countdown, chụp, upload shot, xem strip vừa ra |
| `gallery` | Strip của room, strip đã lưu |
| `studio` | Chỉnh strip nháp và strip đã lưu |
| `strip` | `StripDoc`, frame hợp lệ, số round, vẽ strip, gọi API strip |
| `theme` | Theme, frame, âm thanh, upload frame |
| `effects` | Filter, accessory, dò mặt, bật xử lý ảnh trên server |
| `group-slot` | Mode chung một slot: tách nền, cảnh chung |

- Import một chiều: `app` → màn hình → năng lực → `strip` → `core`. Hai màn không import nhau, hai năng lực không import nhau; hai bên cùng cần thì ghép ở `app/` hoặc đưa xuống `strip`, `core`.
- Mỗi module export ra ngoài qua `index.ts`. `eslint-plugin-boundaries` chặn import sâu và import ngược tầng. Luật nằm trong `eslint.config.mjs`; đổi bảng này thì đổi luật cùng commit.
- Trong module: `logic/` là hàm thuần có test, `data/` gọi API, `state/` là hook và store, `ui/` là component.
  Import trong module chỉ đi xuống: `ui/` → `state/` → `data/`, `logic/`; `logic/` không import tầng nào khác. Gốc module chỉ có `index.ts`. ESLint chặn cả hai luật.
  Ngoại lệ: `modules/group-slot/vision/` chứa pipeline MediaPipe chạy trong Web Worker (`segment.worker.ts`), không chuyển vào `logic/`.
- MediaPipe chạy trong Web Worker: tách nền ở `modules/group-slot/vision/segment.worker.ts`, dò mặt ở `modules/effects/state/face.worker.ts`.
  Worker không chạy được thì trang tự làm, chậm hơn nhiều. Khung chung ghi nơi đang tách nền ở `data-cut-place` (`worker` hoặc `page`).
  Máy yếu (4 người cần trên 120 ms mỗi lượt) thì hình không chờ mặt nạ, model chạy tối đa 40% thời gian; đổi lại viền trễ khi mọi người cử động.
  Mở trang với `?diag=1` để hiện số đo của máy đó ở góc màn hình, `?diag=0` để tắt.
- Lỗi ESLint cũ nằm trong `eslint-suppressions.json`; code mới phải sạch. `npm run check` chạy lint, kiểu và test.
- Lỗi giao diện chặn ở 3 lớp: skill `photobooth-code` (luật viết), ESLint `jsx-a11y` (từng file), Playwright (trang thật). Mọi test trong `e2e/` đỏ khi trang có lỗi console, lỗi JS hoặc vi phạm WCAG A, AA; luật nằm trong `e2e/page-health.ts`.
- Prettier format code (`npm run format`). File `.md`, `.yaml` không qua Prettier: Prettier dàn lại bảng làm lệch cột chữ tiếng Việt.
- LiveKit, webcam, Auth, Storage: gọi qua port. Đọc bảng: hàm truy vấn trong module.

## Kiểm tra quyền ở 3 lớp

| Lớp | Cách chặn |
|---|---|
| Database | RLS gọi hàm SQL dùng chung (ví dụ `can_view_strip()`) |
| Server và booth | Route Handler kiểm tra quyền trước khi ghi; token LiveKit mang role |
| Giao diện | Ẩn hoặc hiện nút theo `isHost` của `useRoom()` và `mine` của strip; chỉ để hiển thị, không thay hai lớp trên |

Đổi luật quyền thì chạy lại test RLS.

## Gặp vấn đề thì đọc file nào

Mỗi file tự đứng được; chỉ mở file khớp với vấn đề.

| Gặp vấn đề | Đọc |
|---|---|
| Nhánh `dev`/`staging`/`main`, môi trường local/staging/main, CI/CD, deploy, migration lên cloud, header bảo mật, sao lưu, biến môi trường, secret | [design/environments.md](design/environments.md) |
| Member vào sau thấy sai state, host mất mạng, kick, chuyển host, READY, `START_SHOT`, thiếu shot, chụp lại round, giới hạn gói free của LiveKit | [design/realtime.md](design/realtime.md) |
| Ai được làm gì, host và member, ai xem được strip, kick và block, ba lớp kiểm tra quyền, test RLS | [design/permissions.md](design/permissions.md) |
| Mode, số round, frame hợp lệ, `StripDoc`, cách vẽ strip, mode chung một slot, lưu riêng | [design/strip.md](design/strip.md) |
| Cụm worker tách nền, giao thức worker, trang `/cluster` | [design/effect-worker.md](design/effect-worker.md) |
| Bảng, cột, kiểu dữ liệu, asset do user upload, đường dẫn Storage, dọn shot, Storage sắp đầy, viết hoặc đổi migration | [design/database.md](design/database.md) |
| Cái gì đi qua port, viết adapter, FrameManifest, sửa `core/contracts/` | [design/contracts.md](design/contracts.md) |
| Sửa chữ hiển thị, thêm chữ mới, test lấy chữ từ đâu | `core/i18n/messages/<màn hình>.json`; component gọi `useTranslations("<màn hình>.<khu vực>")`; test e2e dùng `t()` từ `e2e/vi.ts`, test Vitest dùng `renderWithIntl` từ `core/i18n/test-utils.tsx` |
| Thư viện component `shadcn/ui`, token màu light/dark, font chữ, ánh xạ Figma → `core/ui/`, luật viết UI | [design/ui.md](design/ui.md) |
| Việc và tiến độ của từng gói | [modules/](modules/) |
| Thuật ngữ | [glossary.yaml](glossary.yaml) |
| Viết hoặc sửa docs | [writing-docs.md](writing-docs.md) |
