# BUILD-TRACK: `infra` (Gói 1)

**Quy ước:** `[ ]` chưa · `[~]` đang làm · `[x]` xong · `[!]` cần sửa lại (docs và code lệch nhau) · `—` không áp dụng

Nguồn mã việc: Google Sheet "Checklist khung". Sheet và file này lệch nhau thì file này đúng, rồi sửa sheet.

## 1. Trạng thái

### Bước 1: Thiết kế chung

| Mã | Việc | Trạng thái | File | Ghi chú |
|---|---|---|---|---|
| K0-01 | Tech stack, thư mục | [x] | `docs/architecture.md` | Dũng chốt 2026-11-26 |
| K0-02 | Vai trò, visibility | [x] | `docs/design/permissions.md` | Chỉ có user; strip chỉ owner xem được |
| K0-03 | Bảng quyền thao tác | [x] | `docs/design/permissions.md` | |
| K0-04 | Schema database | [x] | `docs/design/database.md` | Bảng hiện tại ghi trong `docs/design/database.md` |
| K0-05 | Port, plugin interface | [x] | `docs/design/contracts.md` | Mock chỉ còn `MediaSource` |
| K0-06 | Message realtime, kênh RoomBus | [x] | `docs/design/realtime.md` | Phương án lai. Bỏ `ROOM_STATE`, `KICKED`, `READY`; thêm `ROOM_CHANGED`, `PRESENCE` |
| K0-07 | FrameManifest, đường dẫn Storage | [x] | `docs/design/contracts.md`, `docs/design/database.md` | |
| K0-08 | Luật nhánh Git | [x] | `docs/design/environments.md` | Dùng file thiết kế thay `CONTRIBUTING.md` |

### Bước 2: Mở repo

| Mã | Việc | Trạng thái | File | Ghi chú |
|---|---|---|---|---|
| K0-09 | Khởi tạo Next.js + TypeScript | [x] | `package.json`, `.nvmrc` | Node 24, npm, Next 16.4.6, TypeScript 6.0, ESLint 9 |
| K0-10 | Cây thư mục `app/`, `core/`, `modules/`, `supabase/` | [x] | `docs/architecture.md` | Module hiện tại ghi trong `docs/architecture.md` |
| K0-11 | ESLint, Prettier, boundaries | [x] | `eslint.config.mjs`, `.prettierrc.json` | Boundaries theo bảng Thư mục; thử 3 import sai đều bị chặn. Prettier bỏ qua `.md`, `.yaml` |
| K0-12 | 3 nhánh, branch protection | [x] | `github.com/Dngk1105/Potoo` | Nhánh mặc định `dev` (kiểm bằng `git ls-remote --symref`). Ruleset: `main`, `staging` chặn xoá, chặn force push, bắt PR; `dev` chặn xoá, chặn force push (Dũng tạo trên web) |
| K0-13 | Push khung, cả nhóm clone chạy được | [x] | `README.md` | Clone mới trên máy Dũng chạy đủ README. Dũng chốt 2026-11-26 |

### Gói 1: Hạ tầng và CI/CD

| Mã | Việc | Trạng thái | File | Ghi chú |
|---|---|---|---|---|
| K1-01 | Lefthook | [x] | `lefthook.yml`, `vitest.config.mts` | Pre-commit: Prettier file đã stage. Pre-push: lint, typecheck, format, test. Thêm Vitest 5 |
| K1-02 | GitHub Actions CI | [x] | `.github/workflows/ci.yml` | PR vào `dev`, `staging` và push lên `dev`: lint, typecheck, format, test, build. Lần chạy đầu xanh. Job `database`: `db:check`, `supabase db reset`, `npm run test:rls` ở PR vào `dev` và push lên `dev`. `db diff` chạy trong `migrate.yml`. Báo nhóm chat: mục 4 |
| K1-03 | Vercel | [x] | `vercel.json` | `potoo-app.vercel.app` (`main`), `potoo-staging.vercel.app` (`staging`). Chỉ 2 nhánh này deploy. Biến preview chỉ gán nhánh `staging` |
| K1-04 | Supabase staging và main | [x] | `supabase/config.toml` | `potoo-staging`, `potoo-main`, Singapore. CLI 3.2.0 qua npm. `project_id = "potoo"` |
| K1-05 | LiveKit Cloud | [x] | `package.json` (`npm run livekit`) | 2 project Cloud gói Build; local chạy image Docker 1.13.11 `--dev`. Bỏ prefix tên room |
| K1-06 | Migration tự động | [x] | `.github/workflows/migrate.yml`, `keep-alive.yml` | Push lên `staging`, `main` chạy `db push --remote` rồi kiểm drift. Keep alive hằng ngày 08:23 (giờ VN) |
| K1-07 | Secret, `.env.example` | [x] | `.env.example` | 7 biến. GitHub environment `staging`, `main` (`SUPABASE_DB_URL`); Vercel Production và Preview `staging` |

### Cụm 1 & 2: Kiểm thử tích hợp

| Mã | Việc | Trạng thái | File | Ghi chú |
|---|---|---|---|---|
| K6-01 | Hai tab `/dev/room` qua mock bus | [x] | Đã xoá 2026-12-10 cùng `/dev/room` | 2026-11-29: participants, `READY`, `START_SHOT`, countdown 3 s và `SHOT_UPLOADED` đồng bộ hai tab |
| K6-02 | Đổi `REALTIME_ADAPTER`, `MEDIA_ADAPTER` không sửa UI | [ ] | `core/adapters/index.ts` | Chờ K3-06 |
| K6-03 | Clone mới chạy một lệnh | [ ] | `README.md` | |
| K6-04 | Migration tự chạy lên `staging` | [x] | `.github/workflows/migrate.yml` | PR #13 đưa 9 migration mới lên staging; Migrate #6 xanh, gồm `db push` và kiểm tra lệch schema |
| K6-05 | Đăng ký, đăng nhập thật trên demo | [x] | | Staging 2026-11-29: Google và email đều qua. Cần SMTP riêng trước khi mở cho người ngoài |
| K6-06 | Cấp token LiveKit trên link preview | [~] | `app/api/rooms/[roomId]/livekit-token/route.ts` | Staging: token 200, nối LiveKit Cloud được. Còn 2 máy thấy nhau (chờ K5-04, K5-06) |

Việc thiếu so với sheet: Google OAuth, báo CI đỏ, giữ project Supabase không bị tạm dừng (đã làm, xem nhật ký 2026-11-20); job dọn shot (chờ bảng `shots` của Gói 2).

## 2. Cần làm tiếp

1. [ ] K6-06: hai máy thấy video nhau trên staging, chờ UI lobby (K5-04, K5-06)
2. [ ] Đưa `feat/photobooth-core` vào `dev` rồi `staging`: sao lưu database trước, vì job dọn mới xoá strip chưa lưu của room kết thúc quá 24 giờ. Thêm secret `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY` vào GitHub environment `staging`, `main`. Tắt đăng nhập email trên Supabase staging, main
3. [ ] Chụp thử bằng 2 điện thoại và 1 laptop thật, có iPhone
4. [ ] Trước khi merge lên `main`: cấp 2 key `START_SHOT_*` cho Vercel Production, đăng ký webhook LiveKit Cloud project main
5. [ ] Cấu hình SMTP riêng cho Supabase staging và main
6. [ ] Xem Keep alive chạy theo lịch lần đầu (08:23 giờ VN)
7. [ ] 4 bạn còn lại bật thông báo Actions trên GitHub (`README.md` mục Làm việc)

## 3. Nhật ký phiên

### 2026-12-11: Nới luật sửa chéo gói

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| `AGENTS.md`, `docs/modules/README.md`, `docs/writing-docs.md`: ai cũng được sửa gói của người khác, không cần xin phép; mỗi gói có người chịu trách nhiệm chính | [x] |

**Kiểm chứng:** `npm run docs:check` qua.

**Cần follow-up:** không có.

### 2026-12-11: Chữ UI chuyển sang `next-intl`

**Người / agent:** Dũng / Claude (Haiku làm song song phần chuyển chữ và sửa test, Claude rà từng diff)

| Việc | Trạng thái |
|---|---|
| `core/i18n/`: `request.ts`, `messages.ts`, `global.d.ts` (key sai là lỗi `tsc`), `test-utils.tsx`, 6 file `messages/*.json` (526 chuỗi) | [x] |
| `app/**`, `core/ui/**`, `modules/**` (`.tsx`): chữ trong JSX và prop chuyển sang `useTranslations`; `e2e/**` và test Vitest lấy chữ từ `t()` / `tr()` | [x] |
| `eslint.config.mjs`: `i18next/no-literal-string` (`jsx-text-only`), bỏ qua test, `app/dev`, `app/privacy` | [x] |
| `scripts/check-e2e-selectors.mjs`: `data-slot` trong `e2e/` phải còn trong code; nằm trong `npm run check`, pre-push, CI | [x] |
| Chữ trong file `.ts` (catalog, poses, lỗi từ mã lỗi, `when`, `time-left`, `again`, `upload-frame`, auth) | [x] chuyển sang messages, gọi bằng `translate` trong `core/i18n/translate.ts` (cố định locale `vi`) |
| `metadata` của các trang, tên mặc định ở `room-info.ts` và `auth-shell.tsx`, 5 hằng cũ trong `core/ui` | [x] chuyển hoặc gỡ |
| Lint `no-restricted-syntax` chặn chuỗi có dấu tiếng Việt trong code (prop, `toast`, hàm), ngoài test, `app/dev`, `app/privacy`, `core/i18n` | [x] |
| `app/privacy` (văn bản pháp lý) | [ ] để ngoài lint; khi có ngôn ngữ thứ hai thì tách một file mỗi locale |

**Kiểm chứng:** `npm run check` qua (728 test, 0 lỗi lint, 1 cảnh báo cũ ở `core/ui/app-shell.tsx`), `format:check`, `docs:check` qua. `next build` qua trên bản copy. Playwright cả bộ trên bản build, cổng 3100: 24 qua, 3 bỏ qua, 2 đỏ (`booth.spec.ts`, `leave.spec.ts`) vì agent siết assertion từ chuỗi con thành cả câu trong khi tên người trong test có hậu tố `(member)`; sửa lại, chạy lại 2 test: 2/2 qua. Cổng 3100 vì cổng 3000 do server khác giữ, nên webhook LiveKit không trỏ tới bản này.

**Cần follow-up:** chữ còn cứng trong `.ts` (bảng trên). Skill `photobooth-code` chưa có luật "đổi chữ, `data-slot`, `aria-label` thì sửa `e2e/` cùng lúc".

### 2026-12-11: Ba lớp chặn lỗi giao diện

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| `e2e/page-health.ts`: mọi test e2e đỏ khi có lỗi console, lỗi JS, vi phạm WCAG A, AA | [x] |
| `e2e/states.spec.ts`: trạng thái đang tải, lỗi, rỗng của trang chủ, gallery, studio; thêm vào job `e2e` | [~] chưa chạy trên GitHub Actions |
| `eslint.config.mjs`: bật bộ luật `jsx-a11y` đề xuất | [x] |
| Skill `photobooth-code`: mục "Viết giao diện"; hook `.claude/hooks/require-skill.mjs` chặn Claude sửa code khi chưa nạp skill | [x] |

**Kiểm chứng:** `npm run check` qua (728 test, 0 lỗi lint), `format:check`, `docs:check` qua. Playwright cả bộ trên bản build: 25 qua, 3 test worker bỏ qua, `booth.spec.ts` đỏ một test vì có lần chạy e2e khác chồng lên; chạy lại 4 spec của CI: 13/13 qua (3,0 phút). Trả tạm lỗi nút lồng nút cũ: `states.spec.ts` đỏ với `nested-interactive`.

**Sửa theo:** lỗi hydration (React 418) ở `/open-in-browser` do layout gốc lấy script theme từ file `"use client"`; tách ra `app/theme-init-script.tsx`. 0/60 lượt lỗi, `states.spec.ts` 6/6 qua (phiên riêng chạy).

**Cần follow-up:** push nhánh để xem job `e2e` chạy với `states` lần đầu.

### 2026-12-11: Job `e2e` trong CI, gộp API strip, sửa docs

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| Job `e2e` trong `.github/workflows/ci.yml`: Playwright chạy `entry`, `lobby`, `booth` trên bản build | [~] chưa chạy trên GitHub Actions |
| Gộp hàm gọi API strip của gallery, studio, booth vào `modules/strip/data/strip-api.ts` | [x] |
| Sửa docs lệch code: `can()`, chu kỳ đọc lại DB, type `Database`, job CI | [x] |
| Gom code server từ `app/api/` sang `server/`, ESLint chặn `modules/` import `server/` | [x] |
| Gắn type `Database` vào mọi Supabase client (`Db` của `core/db/`) | [x] |

**Kiểm chứng:** bản build chạy ở cổng 3177 trên máy Dũng, toàn bộ Playwright: 20/20 qua (7,5 phút), 3 test worker bỏ qua vì tính năng tắt. Webhook của LiveKit local gọi về cổng 3000 nên code webhook mới chỉ qua test Vitest. lint 0 lỗi, `tsc` sạch, Vitest qua.

**Cần follow-up:** push nhánh để xem job `e2e` chạy lần đầu. Báo Quân: code gallery, studio, booth có đổi. Báo Bảo: code server chuyển sang `server/`.

### 2026-12-10: Gộp luồng photobooth mới, đồng bộ docs

**Người / agent:** Dũng / Claude, Gemini

Viết lại `docs/` theo code, thêm `docs/design/strip.md` và `docs/design/effect-worker.md`. Thêm Playwright (`e2e/`), `npm run check`, luật import một chiều, hook ESLint trước khi commit. Xoá `proposals/`. Thêm `npm run dev:phone` để thử trên điện thoại cùng Wi-Fi.

**Kiểm chứng:** `npm run check` qua (692 test, 0 lỗi lint). `npx playwright test`: 20/20 qua, 3 test worker bỏ qua vì tính năng tắt; chạy riêng qua 3/3. `npm run test:rls`: 17/19 file qua; `four-users.sql`, `k406-k407-lifecycle.sql` đỏ trên máy có dữ liệu cũ, chưa chạy lại trên database sạch.

**Cần follow-up:** xem mục 2.

### 2026-11-29: Script `dev:all` và `infra:stop`

**Người / agent:** Dũng / Antigravity

Thêm `scripts/dev-all.mjs`, script `dev:all` và `infra:stop` trong `package.json`, cập nhật bảng lệnh trong `README.md`. `npm run dev:all` bật Supabase, `potoo-livekit` và Next.js trong một terminal, rồi dừng LiveKit và Supabase khi tắt web.

**Kiểm chứng:** `npm run format:check`, `npm run lint`, `npm run typecheck`: qua; `npm test`: 46/50 file qua (429/433 test qua; 4 integration test local skip vì Supabase đang tắt); `npm run infra:stop`: qua (dừng `potoo-livekit` và Supabase `potoo`). `npm run dev:all` khởi động tới `Ready in 1075ms` trước chỉnh sửa cuối chuyển Next.js sang gọi thẳng `next/dist/bin/next`.

### 2026-11-29: Đóng K6-05

**Người / agent:** Dũng / Claude

Đăng nhập Google trên `potoo-staging.vercel.app`: log Vercel có `/auth/callback` 307 rồi `/` 200. Đăng ký email: Dũng đăng ký tài khoản mới, nhận mail xác nhận và đăng nhập được.

**Ghi nhận:** đăng ký lại email đã gắn Google thì Supabase trả user giả (`identities` rỗng, `role` rỗng) và không gửi mail; đây là hành vi chống dò email. SMTP mặc định của Supabase chỉ gửi tới thành viên organization và giới hạn số mail mỗi giờ.

**Cần follow-up:** cấu hình SMTP riêng (Authentication → Emails → SMTP Settings) cho staging và main trước khi mở cho người ngoài.

### 2026-11-29: Đóng K6-04

**Người / agent:** Dũng / Claude

Migrate #6 (PR #13 vào `staging`, 2026-11-28 00:01) áp 9 migration mới (`git diff 8af5b87 163b705 -- supabase/migrations`: 9 file), tổng 12 migration trên staging. Bước "Check for schema drift" (`supabase db diff --remote`) qua. Từ đó đến `origin/staging` không có migration mới, nên Migrate không chạy lại ở PR #17 (đúng bộ lọc `paths`).

### 2026-11-29: K6-01 hai tab `/dev/room`

**Người / agent:** Dũng / Claude

Hai tab browser pane mở `http://localhost:3000/dev/room`, room `demo-room`: tab 1 `host-1` (host), tab 2 member.

**Kiểm chứng:** tab host thấy 2 participant ngay khi member join. Member gửi `READY`, host gửi `START_SHOT` round 1, `delayMs=3000`: cả hai tab ghi log cùng giây 18:00:48. Hết countdown, hai tab cùng gửi `SHOT_UPLOADED` lúc 18:00:51 (đúng 3 s). Nút Start Shot của member bị khoá vì `can("manage-room")` trả `false`.

### 2026-11-29: K6-06 trên staging

**Người / agent:** Dũng / Claude

Dũng đăng nhập `potoo-staging.vercel.app` trong browser pane. Claude tạo room bằng `POST /api/rooms`, gọi route token, rồi nối LiveKit Cloud bằng trang test loopback (token sống 5 phút, không rời máy).

**Kiểm chứng:** `POST /api/rooms` 201. Route token 200: `role=host`, TTL 300 s, `canPublishSources` camera và microphone, `canUpdateOwnMetadata=false`, URL `*.livekit.cloud`. `room.connect` thành công, `state=connected`, region Japan. Log Vercel: 4 `POST /api/livekit/webhook` trả 200 lúc 17:51–17:52 (giờ VN), khớp lúc vào và rời room.

**Cần follow-up:** test 2 máy khi có UI lobby. Room test `30ccdd02-…` còn `open` trên staging DB.

### 2026-11-29: CI chạy test RLS

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| `ci.yml` job `database`: thêm bước `npm run test:rls` sau `supabase db reset` | [x] |
| Cấp 2 key `START_SHOT_*` cho staging, đăng ký webhook LiveKit Cloud staging | [x] |
| `npm run livekit` đặt `LIVEKIT_CONFIG` để webhook gọi về web local cổng 3000 | [x] |
| Review K2-04 đến K2-06 của My (PR #14), cập nhật Sheet dòng K2-04 đến K2-06 thành Hoàn thành | [x] |

**Kiểm chứng:** local `supabase db reset` rồi `npm run test:rls`: 6/6 file qua. File test cố ý `raise exception`: runner báo FAIL, exit 1. `npm run gen:types` không làm đổi `core/db/types.ts`. Job CI chưa chạy trên GitHub.

### 2026-11-26: CI chạy migration, luật version migration

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| `ci.yml` thêm job `database`: `db:check`, `supabase start` (chỉ DB, auth, storage), `supabase db reset` | [x] |
| Push thẳng lên `dev` cũng chạy `db:check`, so với `github.event.before` | [x] |
| `scripts/check-migrations.mjs`: chặn sửa/xoá migration cũ, sai tên, timestamp cũ hơn `dev` | [x] |
| `package.json`: `db:start`, `db:stop`, `db:reset`, `db:new`, `db:check`; Lefthook pre-push chạy `db:check` | [x] |
| `environments.md` mục 3, 4: lệnh local, luật tránh xung đột version | [x] |

**Kiểm chứng:** `npm run db:check` trên nhánh: ok. Worktree thử: script báo đủ 3 lỗi (timestamp cũ, sửa migration cũ, sai tên). Local `supabase start -x ...` giống CI rồi `npm run db:reset`: áp 3 migration, xong. Job CI chưa chạy trên GitHub.

**Cần follow-up:** thêm bước test RLS vào job `database` khi có K2-05. Báo nhóm luật version migration mới.

### 2026-11-26: Phân công Giai đoạn 1, sửa sheet cho khớp docs

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| Phân công: Dũng K2-01 đến K2-03, K6; My K2-04 đến K2-06; Bảo Gói 4 trừ K4-01, K4-04; Phú K3, K4-01, K4-04; Quân Gói 5. Ghi vào sheet và `docs/modules/` | [x] |
| Sheet: K2-01, K2-03 thành 11 bảng; K2-04 bỏ 4 role; K2-06, K6-03 dùng `npm`; K6-02 dùng `REALTIME_ADAPTER`, `MEDIA_ADAPTER`; K4-03 bỏ screen share | [x] |
| Tab Tổng quan: bảng 5 gói lên đầu, trạng thái gói tính bằng công thức | [x] |
| Thêm bảng K6 vào file này | [x] |

**Kiểm chứng:** đọc lại `Checklist khung!A26:H67` và `Tổng quan công việc!A4:H23` qua Google Sheets connector: khớp nội dung đã ghi.

**Cần follow-up:** sheet chưa có mã việc cho real `MediaSource` (webcam). Việc cần tài khoản Supabase cloud, LiveKit Cloud, Vercel giao Dũng.

### 2026-11-26: Đóng K0-01 đến K0-08, K0-13

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| K0-01 đến K0-08, K0-13 đánh `[x]` cho khớp sheet (Dũng yêu cầu) | [x] |

**Kiểm chứng:** không có code. Đọc lại tab «Checklist khung»: K0-01 đến K0-13 «Hoàn thành», 25/62 việc.

**Cần follow-up:** sheet còn lệch docs ở K2-01, K2-03 (10 bảng), K2-04 (4 role), K2-06, K6-03 (`pnpm`), K6-02 (`NEXT_PUBLIC_USE_MOCK`), K4-03 (screen share); tab tổng quan ghi sai trạng thái gói K0, Gói 1, Gói 3.

### 2026-11-21: `/api/health`, kiểm lại staging và main sau khi Dũng đổi key

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| Kiểm từ ngoài: `/`, `/privacy` 200 trên cả 2; Google login staging client `potoo-dev`, main client `potoo-main`; URL LiveKit 200 / `rtc/validate` 401 | [x] |
| Keep alive chạy tay trên `staging`, `main` (07:43 UTC): xanh, `SUPABASE_DB_URL` đúng | [x] |
| `app/api/health/route.ts`: kiểm 6 mục bằng biến của môi trường, không trả giá trị, không thêm dependency (Dũng duyệt) | [x] |
| Chạy `/api/health` trên staging, main | [x] |

**Kiểm chứng:** `lint`, `typecheck`, `build` qua (`ƒ /api/health`). `next start` local: biến đúng → 6/6 `ok`, 200; `LIVEKIT_API_SECRET`, `SUPABASE_SECRET_KEY` sai → 2 mục `rejected`, 503; `SHOT_RETENTION_HOURS=24` ở local → `wrong-environment`.

Sau merge: `https://potoo-staging.vercel.app/api/health` (commit `38765e1`) và `https://potoo-app.vercel.app/api/health` (commit `803d5a1`): `ok: true`, 6/6 mục `ok`, 200. Biến Vercel Dũng vừa đổi đúng cả 2 môi trường.

**Cần follow-up:** không.

### 2026-11-21: Gộp biến local vào một file, đóng K0-09 đến K0-11

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| Biến local gộp vào `.env.local` ở gốc repo (Dũng chốt "một file"); bỏ `supabase/.env.local`. `.env.example` thêm 3 biến chỉ dùng local | [x] |
| `README.md`, `environments.md`, comment trong `config.toml` trỏ về `.env.local` | [x] |
| K0-09, K0-10, K0-11 đánh `[x]` (Dũng yêu cầu); K0-13 giữ `[~]` vì DoD cần 5 máy | [x] |

**Kiểm chứng:** Supabase CLI 3.2.0 trên bản copy `config.toml` (project_id khác): đặt giá trị sai `SUPABASE_API_PORT=notanumber` lần lượt vào `.env`, `.env.local`, `supabase/.env`, `supabase/.env.local`: cả 4 báo `CliConfigValueError`, tức CLI đọc cả `.env.local` gốc. Giá trị rỗng `SUPABASE_ANALYTICS_ENABLED=`: không lỗi. Chuyển 2 biến Google sang `.env.local` gốc, `supabase stop`/`start`: hash `client_id` ở `/auth/v1/authorize` vẫn `ff22e4ee` (client `potoo-dev`). K0-09: `npm run lint`, `typecheck`, `build` qua. K0-10: đủ thư mục theo bảng Thư mục, mỗi thư mục trong `core/`, `modules/` có `index.ts`. K0-11: đã kiểm 3 import sai bị chặn (nhật ký 2026-11-19).

**Cần follow-up:** K0-13 chờ 4 bạn clone thử.

### 2026-11-21: Trang `/privacy`, publish Google OAuth, dời lịch Keep alive

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| Keep alive chưa chạy theo lịch lần nào (0 run `schedule` lúc 05:59 UTC, lịch 02:00 UTC). Dời `cron` sang `23 1 * * *` (08:23 giờ VN): GitHub có thể bỏ job đặt đúng phút `:00` khi tải cao | [~] chờ lần chạy tới |
| `app/privacy/page.tsx`: trang chính sách quyền riêng tư tĩnh (Dũng duyệt nội dung) | [x] |
| PR `dev` → `staging` → `main` | [x] |
| Consent screen: home page, privacy link, authorized domain `potoo-app.vercel.app`; Publish app → In production (Dũng làm trên web) | [x] |

**Kiểm chứng:** `npm run lint`, `typecheck`, `build`: qua, `/privacy` là trang tĩnh. `next start` local: trang hiện đủ 6 mục. `https://potoo-staging.vercel.app/privacy` và `https://potoo-app.vercel.app/privacy`: 200. Migrate trên `main` run `44874212713`: Push migrations và Check for schema drift xanh. Đăng nhập Google qua Supabase `potoo-main` với `redirect_to=https://potoo-app.vercel.app/`, bằng tài khoản ngoài danh sách test user: quay về production (Dũng kiểm).

**Cần follow-up:** Keep alive theo lịch ngày 22/11. Vercel Project Settings đặt Node 26.x, build vẫn dùng 24.x theo `engines`; chỉnh về 24.x cho khớp.

### 2026-11-21: `allowScripts` cho Lefthook

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| Log Migrate trên runner (npm 11.19) cảnh báo `lefthook@2.2.2` chưa có trong `allowScripts`. npm 12 bỏ qua install script chưa duyệt, máy dev sẽ không có git hook mà không báo lỗi | [x] |
| `package.json`: `"allowScripts": { "lefthook@2.2.2": true }` (sinh bằng `npm install-scripts approve lefthook`) | [x] |
| `architecture.md` bảng Version: ghi luật `allowScripts` | [x] |

**Kiểm chứng:** `npm@11.19.1 install-scripts ls` và `npm@12.2.3 install-scripts ls`: "No packages with unreviewed install scripts". Clone mới, `npm@12.2.3 ci`: không có `allowScripts` thì `.git/hooks` trống; có `allowScripts` thì có `pre-commit`, `pre-push`. `prettier --check package.json`: qua.

**Cần follow-up:** không.

### 2026-11-21: Kiểm schema drift sau migration

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| `migrate.yml`: bước "Check for schema drift" chạy `supabase db diff --remote --output-format json` sau `db push`; `diff` khác rỗng thì exit 1 | [x] |
| `environments.md` mục 3 bước 5: drift kiểm trong workflow migration, không ở PR | [x] |
| Chạy trên `staging` | [x] |
| Chạy trên `main` | [ ] lần merge vào `main` tới |

**Kiểm chứng:** DB local sạch: `diff` rỗng, in "No schema drift.". Tạo tay `public.drift_test`: `diff` có `CREATE TABLE "public"."drift_test"`, nhánh exit 1. `db diff` luôn exit 0 nên phải đọc trường `diff`. `actionlint`: 0 lỗi; `prettier --check`: qua.

Merge vào `staging` (`3dc868d`): Migrate run `44872167077` xanh, bước "Check for schema drift" xanh trên `potoo-staging`: không báo khác biệt giả từ schema Supabase quản lý.

**Cần follow-up:** xem bước drift trên `main` ở lần merge tới.

### 2026-11-20: Báo CI đỏ

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| Nhóm chat là Zalo/Messenger, không có webhook nhóm: dùng email và GitHub Mobile của GitHub cho người push hoặc mở PR (Dũng chốt) | [x] |
| `environments.md` mục 4 sửa dòng "Một job đỏ"; `README.md` thêm bước bật thông báo và mục Supabase, LiveKit local | [x] |

**Kiểm chứng:** `npm run format:check`: qua. Chưa có run đỏ để thử thông báo.

**Cần follow-up:** 4 bạn còn lại bật thông báo Actions trên GitHub.

### 2026-11-20: K1-07, K1-03, K1-06, keep alive

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| GitHub environment `staging`, `main` (chỉ nhánh cùng tên), secret `SUPABASE_DB_URL` (Session pooler) (Dũng làm trên web) | [x] |
| Vercel project `potoo` Hobby: production theo `main`, domain `potoo-app.vercel.app`, `potoo-staging.vercel.app` gán nhánh `staging`; tắt Vercel Authentication; 7 biến cho Production và Preview `staging`, secret bật Sensitive (Dũng làm trên web) | [x] |
| `vercel.json`: `deploymentEnabled` chỉ `main`, `staging` | [x] |
| Supabase Auth: Site URL, Redirect URLs của staging, main theo domain Vercel (Dũng làm trên web) | [x] |
| `.github/workflows/migrate.yml`: push lên `staging`/`main` (đổi `supabase/migrations/**`) chạy `supabase db push --remote="$SUPABASE_DB_URL" --yes` | [x] |
| `.github/workflows/keep-alive.yml`: schedule trên `dev` dispatch lại workflow trên `staging`, `main`; job chạy `select now()` | [x] |
| PR `dev` → `staging` (#1), `staging` → `main` (#2) | [x] |

**Kiểm chứng:** `actionlint` 1.7.7: 0 lỗi; `npx supabase db push --remote=<DB local> --yes --dry-run`: `upToDate`. Push `dev` (`9bec49c`): CI xanh, Vercel không tạo deployment. Merge vào `staging` (`60d9eb3`): Vercel deploy xong, `https://potoo-staging.vercel.app` 200; Migrate run `44702277320` xanh; Keep alive dispatch tay trên `staging` run `44703139166` xanh. Đăng nhập Google qua `/auth/v1/authorize?provider=google&redirect_to=https://potoo-staging.vercel.app/`: quay về staging, user Google có trong Auth của `potoo-staging` (Dũng kiểm). Merge vào `main` (`3881b40`): Vercel deploy xong, `https://potoo-app.vercel.app` 200; Migrate xanh; Keep alive trên `main` run `44707680061` xanh.

**Cần follow-up:** chưa thấy lần chạy theo lịch đầu tiên (09:00 ngày mai). CI chạy `db diff --remote` chưa làm: PR không đọc được environment `staging`, cần chỗ chạy khác. Đăng nhập Google trên production chưa thử.

### 2026-11-20: Google OAuth

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| Google Cloud project `potoo`, consent screen `Potoo` (External, Testing, 5 test user), scope `openid`, `email`, `profile`; authorized domain là 2 domain `<ref>.supabase.co` (`supabase.co` là public suffix, Google không nhận) (Dũng làm trên web) | [x] |
| 2 OAuth client: `potoo-dev` (local, staging), `potoo-main` (main) | [x] |
| `supabase/config.toml`: `[auth.external.google]` đọc client từ `supabase/.env.local` | [x] |
| Bật Google trong Supabase Auth của `potoo-staging`, `potoo-main` (Dũng làm trên web) | [x] |
| Publish consent screen | [x] 2026-11-21 |

**Kiểm chứng:** `GET /auth/v1/authorize?provider=google` trên local, staging, main: cả 3 trả 302 tới `accounts.google.com` với `redirect_uri` đúng callback của từng môi trường; Google trả 302 tới `/v3/signin/identifier` (không có `redirect_uri_mismatch`, `invalid_client`). So hash `client_id`: local và staging giống nhau (`potoo-dev`), main khác. `supabase start` khi chưa có secret vẫn chạy.

**Cần follow-up:** đăng nhập trọn vòng (quay về app) kiểm sau K1-03; Site URL và redirect allowlist của Supabase cloud cần URL Vercel.

### 2026-11-20: K1-05 LiveKit, bắt đầu K1-07

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| LiveKit Cloud: 2 project gói Build, staging `wss://potoo-b619gqn3.livekit.cloud`, main `wss://potoo-main-sr9wj8yb.livekit.cloud` (Dũng tạo trên web) | [x] |
| Local: `npm run livekit` chạy `livekit/livekit-server:v1.13.11 --dev`, label `com.docker.compose.project=potoo`; `npm run livekit:stop` | [x] |
| `.env.example`: tên biến Supabase (key `sb_publishable_`, `sb_secret_`), LiveKit, `SHOT_RETENTION_HOURS`; bảng biến trong `environments.md` mục 5 | [x] |

**Kiểm chứng:** Local: `GET :7880` trả 200; `RoomServiceClient.createRoom` với `devkey` trả 200; 2 tab trình duyệt vào cùng room, publish video canvas, mỗi tab `subscribed video` của tab kia, ICE pair `succeeded`. Cloud: server test ký token bằng key của từng project (secret không in ra): staging và main đều `API OK`; 2 tab mỗi project `connected`, `subscribed video`, ICE pair `succeeded`. File chứa key đã xoá sau test. `npm run format:check`: qua.

**Cần follow-up:** project staging trên LiveKit đang tên `potoo`, đổi thành `potoo-staging`. Nạp key lên GitHub, Vercel (K1-07).

### 2026-11-20: K1-04 Supabase staging và main

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| Supabase CLI 3.2.0 trong `devDependencies`, ghim đúng version | [x] |
| `supabase init`: `project_id = "potoo"`, `site_url = "http://localhost:3000"`, redirect `http://localhost:3000/**` | [x] |
| Project `potoo-staging`, `potoo-main`: region Singapore, Data API bật, tự cấp quyền bảng mới (giống local), không bật RLS tự động, không nối GitHub (Dũng tạo trên web) | [x] |
| Docs: `environments.md` (tên project, region, CLI, `project_id`, `localhost`, tắt analytics), `architecture.md` bảng Version; `db diff --linked` đổi thành `--remote` | [x] |

**Kiểm chứng:** `npx supabase --version`: `3.2.0`. `npx supabase start`: 12 container nhóm `potoo` (label `com.docker.compose.project=potoo`), `GET :54321/auth/v1/health` trả 200. Container `vector` khởi động lại liên tục trên Windows (cần daemon `tcp://localhost:2375`); đặt `SUPABASE_ANALYTICS_ENABLED=false` trong `supabase/.env.local` thì không còn `vector`, `analytics`, Auth vẫn 200. `npx supabase projects list`: `potoo-staging` (`xpxvrglutvgmifydzauj`) và `potoo-main` (`ddqpfmknmumdpihaohil`) ở `ap-southeast-1`, `ACTIVE_HEALTHY`, Postgres 17.12 giống local. `GET https://<ref>.supabase.co/auth/v1/health` không có `apikey`: 401 cả hai.

**Cần follow-up:** `supabase/seed.sql` chưa có (`supabase start` báo không tìm thấy file). CI `db diff --remote` làm cùng K1-06.

### 2026-11-19: K1-02 GitHub Actions CI

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| `.github/workflows/ci.yml`: `actions/checkout@v7`, `actions/setup-node@v7` (Node theo `.nvmrc`, cache npm), `npm ci`, lint, typecheck, format, test, build | [x] |
| Chạy xanh trên GitHub | [x] |

**Kiểm chứng:** Prettier đọc được file YAML. Input `node-version-file`, `cache` có trong `action.yml` của `setup-node@v7`. Push `dev` (`2f5eb9a`): hook pre-push qua; run `44559122785` trên GitHub xanh cả 9 bước, chạy 37 giây.

**Cần follow-up:** thêm test RLS, `db diff`, báo nhóm chat khi đủ điều kiện (mục 4).

### 2026-11-19: K1-01 Lefthook, Vitest

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| Lefthook 2.2: pre-commit Prettier, pre-push lint/typecheck/format/test chạy song song | [x] |
| Vitest 5.1, alias `@` khớp `tsconfig.json`, script `npm test` | [x] |

**Kiểm chứng:** `lefthook run pre-push --force` trên code có import sai: `typecheck`, `format` báo lỗi, exit 1. Trên code sạch: 4 job qua. `lefthook run pre-commit` với file sai format đã stage: bản stage được format lại. Test mẫu import qua `@/core/config`: qua (đã xoá).

**Cần follow-up:** CI chạy cùng các lệnh này (K1-02).

### 2026-11-19: K0-12 repo GitHub, K0-13 README

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| Push `main`, `dev`, `staging` lên `github.com/Dngk1105/Potoo`; nhánh mặc định `dev`; ruleset | [x] |
| `README.md`: cần cài gì, chạy lần đầu, lệnh, cách làm nhánh | [x] |

**Kiểm chứng:** clone mới từ GitHub vào thư mục trống, ra nhánh `dev`. `npm ci`, `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build`: qua. `npm run dev`: `GET /` trả 200.

**Cần follow-up:** 4 bạn còn lại clone thử.

### 2026-11-19: K0-11 ESLint boundaries, Prettier

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| `eslint-plugin-boundaries` 7.4: 8 element theo bảng Thư mục, chỉ import qua `index.ts` | [x] |
| Prettier 3.10, `eslint-config-prettier`; script `format`, `format:check` | [x] |

**Kiểm chứng:** file mẫu import sâu `modules/room/internal`, `core/contracts` → `core/db`, `core/ui` → `core/auth`: 3 lỗi `boundaries/dependencies`. Import qua `index.ts` được phép: không lỗi. `npm run lint`, `typecheck`, `build`, `format:check`: qua.

**Cần follow-up:** Lefthook và CI chạy `format:check` (K1-01, K1-02).

### 2026-11-19: Khung docs, repo Next.js, cây thư mục

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| Viết `docs/` thay tab "Thiết kế chung" trên Google Docs; chốt vai trò, schema, RoomBus, contracts | [~] chờ review |
| Sửa Google Sheet cho khớp docs (27 dòng) | [x] |
| K0-09: Next.js 16.4.6, TypeScript 6.0, ESLint 9, Node 24, npm | [~] |
| K0-10: cây thư mục `core/`, `modules/`, `supabase/` | [~] |
| Khung `docs/modules/_template/` và bảng `docs/modules/README.md` | [x] |

**Kiểm chứng:** `npm run lint`, `npm run typecheck`, `npm run build`: qua.

**Cần follow-up:** chưa có remote GitHub nên chưa push.

## 4. Phụ thuộc và câu hỏi đang chờ

| Ngày | Nội dung | Chờ ai |
|---|---|---|
| 2026-11-19 | Review docs thiết kế chung | Cả nhóm |
| 2026-11-19 | Quyền admin GitHub, Vercel, Supabase, LiveKit Cloud, Google Cloud Console | Chủ tài khoản |
| 2026-11-19 | Gói 2 đến Gói 5 tạo thư mục trong `docs/modules/` từ `_template/` | Người phụ trách từng gói |
| 2026-11-19 | CI chạy test RLS: cần `supabase/config.toml` và test trong `tests/rls/` | Gói 2 |
| 2026-11-20 | Đề xuất thêm vào `database.md` mục 2: migration tạo bảng bật RLS ngay cho bảng đó (cloud không bật RLS tự động, giống local) | Gói 2, cả nhóm |
| 2026-11-20 | `supabase/seed.sql` (4 user, bạn bè, room, strip, asset) | Gói 2 |

## Cập nhật thế nào

1. Bắt đầu phiên: đọc mục 1 và 2, chọn một việc `[ ]` hoặc `[!]`, đổi thành `[~]`.
2. Thêm mục mới vào đầu mục 3, ghi giờ bắt đầu và người / agent.
3. Xong việc: chạy lệnh kiểm chứng trong DoD, dán kết quả vào "Kiểm chứng". Chỉ đổi `[x]` khi kiểm chứng qua.
4. Cập nhật mục 2 và trạng thái trên Google Sheet.
5. Gặp điều chưa chốt: ghi vào mục 4, không tự chọn.
