# Nhánh, môi trường và CI/CD

## 1. Ba nhánh

**Vấn đề:** 5 người code song song. Bản dùng để bảo vệ phải luôn chạy được, trong khi code mới vào liên tục.

**Cách xử lý:** code đi một chiều `dev` → `staging` → `main`.

| Nhánh | Việc | Nhận code từ | Luật |
|---|---|---|---|
| `feat/*` | Một tính năng | Rẽ từ `dev` | `git pull --rebase` từ `dev` trước khi merge |
| `dev` | Nhánh mặc định, tích hợp code chạy local | `feat/*` | Không `push --force` |
| `staging` | Chạy trên cloud thật | PR từ `dev` hoặc từ `fix/*`, CI xanh | Cấm push thẳng. Lỗi chỉ có trên staging: rẽ `fix/*` từ `staging`, PR vào `staging`, xong thì merge `staging` ngược về `dev` |
| `main` | Production, dùng để bảo vệ | PR từ `staging`, cả nhóm nghiệm thu | Cấm push thẳng |

Sửa `core/contracts/` thì báo nhóm trước khi merge.

## 2. Ba môi trường

**Vấn đề:** gói free của Supabase cho 2 project đang chạy. Dev mà dùng chung database cloud thì một người chạy
migration lỗi là cả nhóm hỏng.

**Cách xử lý:** dev chạy toàn bộ trên máy; cloud chỉ có staging và main.

| Môi trường | Nhánh | Supabase | LiveKit | Web |
|---|---|---|---|---|
| local | `dev`, `feat/*` | Docker, `supabase start` | `livekit-server --dev` | `next dev` |
| staging | `staging` | Project `potoo-staging` | LiveKit Cloud | Vercel preview |
| main | `main` | Project `potoo-main` | LiveKit Cloud | Vercel production |

- Hai project Supabase đặt ở region Singapore (`ap-southeast-1`), gói Free.
- LiveKit Cloud có 2 project `potoo-staging`, `potoo-main`, gói Build, key riêng từng project. Gói Build không chọn được region.
- LiveKit local: `npm run livekit` chạy image Docker `livekit/livekit-server` ở chế độ `--dev`, URL `ws://localhost:7880`, key `devkey` / secret `secret` (key mẫu công khai, chỉ dùng local). Tắt bằng `npm run livekit:stop`. Script đặt `LIVEKIT_CONFIG` để LiveKit gọi webhook về `http://host.docker.internal:3000/api/livekit/webhook`, nên web local phải chạy ở cổng 3000.
- Supabase CLI cài qua `devDependencies` của npm, ghim đúng version; máy dev và CI chạy `npx supabase`.
- `supabase/config.toml` đặt `project_id = "potoo"`: container và volume Docker local có tên theo key này, không theo tên thư mục clone.
- Web local mở ở `http://localhost:3000`, không dùng `127.0.0.1`: trình duyệt lưu cookie đăng nhập riêng cho từng host.
- Container `vector` của Supabase local cần Docker daemon mở `tcp://localhost:2375` trên Windows; không mở thì container khởi động lại liên tục, chỉ mất trang Logs của Studio local. Máy nào muốn tắt: đặt `SUPABASE_ANALYTICS_ENABLED=false` trong `.env.local`.

- Điện thoại cùng Wi-Fi: trình duyệt chỉ mở camera trên HTTPS, nên `npm run dev:phone` gộp web, Supabase và LiveKit vào một địa chỉ `https://<IP của máy>:3443` (`scripts/phone-gateway.mjs`). Lệnh này chạy bản build, vì bản dev quá nặng cho điện thoại; sửa code thì chạy lại. Chứng chỉ tự ký nằm trong `.phone/`, không commit. Hình và tiếng đi thẳng tới LiveKit qua cổng TCP 7881, UDP 7882. Chỉ dùng để thử, không dùng cho staging, main.
- Máy không có webcam: đặt `MEDIA_ADAPTER=mock` trong `.env.local` để dùng video mẫu.
- Máy dev không trỏ vào database staging. Dùng chung thì migration đang làm dở của một người làm hỏng database của cả nhóm và lệch lịch sử migration của nhánh `staging`.
- Biến môi trường preview của Vercel chỉ gán cho nhánh `staging`. Nhánh khác không deploy lên cloud.
- Vercel project `potoo` (gói Hobby): production `https://potoo-app.vercel.app` (nhánh `main`), staging `https://potoo-staging.vercel.app` (nhánh `staging`). `vercel.json` tắt deploy mọi nhánh trừ `main`, `staging`. Staging tắt Vercel Authentication: ai có link cũng mở được. Hàm API chạy ở vùng `sin1` (Singapore), cùng nơi với Supabase; vùng mặc định của Vercel ở Mỹ làm mỗi lượt gọi database đi nửa vòng trái đất.
- Project Supabase free tạm dừng sau 7 ngày không có request. Job GitHub Actions hằng ngày dọn strip, shot hết hạn trên staging và main; job này cũng giữ hai project không bị tạm dừng.

## 3. Database local giống nhau trên mọi máy

**Vấn đề:** 5 database local dễ lệch nhau: có người sửa bảng bằng Supabase Studio, có người chưa chạy migration mới, mỗi máy có dữ liệu khác nhau.

**Cách xử lý:**

1. Schema chỉ đổi qua file trong `supabase/migrations/`. Không sửa bảng bằng Supabase Studio.
2. `supabase/seed.sql` chứa dữ liệu mẫu chung: 4 user, bạn bè, room, strip, asset có sẵn.
3. Pull `dev` xong thì chạy `supabase db reset`: dựng lại schema và nạp seed.
4. Lỡ sửa bảng bằng Supabase Studio: chạy `supabase db diff -f <tên>` để chuyển thay đổi thành file migration.
5. Workflow migration chạy `supabase db diff --remote` ngay sau `db push` trên staging và main; có khác biệt nghĩa là có người sửa tay trên cloud, workflow báo đỏ. Không chạy ở PR: PR không đọc được secret của GitHub environment `staging`.
6. Cần dữ liệu giống staging: `supabase db dump --data-only` từ staging rồi nạp vào local. Không ghi gì lên staging.

Lệnh local:

| Lệnh | Việc |
|---|---|
| `npm run db:start` | Bật Supabase local |
| `npm run db:reset` | Dựng lại schema từ `supabase/migrations/`, nạp seed. Xoá hết dữ liệu local |
| `npm run db:new -- <tên>` | Tạo file migration có timestamp hiện tại |
| `npm run db:check` | Kiểm migration so với `origin/dev` |

**Tránh xung đột version migration:**

1. Tạo migration bằng `npm run db:new -- <tên>`, không tự đặt tên file.
2. Trước khi push: `git fetch origin dev`, rồi rebase hoặc merge `dev` vào nhánh của mình.
3. Migration của mình phải có timestamp mới hơn mọi migration trên `dev`. Cũ hơn thì `db push` lên staging từ chối. Sửa: tạo file mới bằng `npm run db:new`, chuyển SQL sang, xoá file cũ.
4. Không sửa, không xoá migration đã có trên `dev`.
5. `npm run db:check` kiểm 3 luật trên. Lefthook chạy lệnh này ở pre-push khi có file migration; CI chạy ở mọi PR.

## 4. CI/CD

**Vấn đề:** lỗi lint, type, quyền phát hiện muộn thì khó tìm ai gây ra. Migration chạy tay lên cloud dễ quên hoặc chạy sai project.

**Cách xử lý:** kiểm tra ở máy trước khi push, rồi GitHub Actions kiểm tra lại và tự chạy migration.

Sơ đồ (file nguồn draw.io kèm PNG): `docs/design/diagrams/trien-khai.drawio` vẽ hạ tầng lúc chạy, `docs/design/diagrams/duong-di-cua-ma.drawio` vẽ
đường đi từ `dev` lên `main`. Sửa file `.drawio` thì xuất lại PNG cùng tên.

| Khi | Ở đâu | Chạy gì |
|---|---|---|
| Trước khi commit | Máy dev, Lefthook | Prettier format và ESLint trên file đã stage |
| Trước khi push | Máy dev, Lefthook | lint, typecheck, format, test; `db:check` khi có file migration |
| PR vào `dev`, `staging`, `main` | GitHub Actions | Job `check`: lint, typecheck, format, Vitest, build. Job `database`: `db:check`, `supabase db reset`, test RLS. Job `e2e` (chỉ PR vào `staging`, `main`): Playwright chạy `entry`, `lobby`, `booth`, `states` trên bản build, với Supabase và LiveKit trong runner; test đỏ cả khi trang có lỗi console, lỗi JS hoặc vi phạm WCAG A, AA |
| Push thẳng lên `dev` | GitHub Actions | Như PR; `db:check` so với commit trước lần push |
| Mọi lần chạy CI | GitHub Actions, job `gate` | Mỗi tree code chỉ kiểm một lần trên đường `feat/*` → `dev` → `staging` → `main`. Tree sắp kiểm trùng tree của commit đã có CI xanh (commit đó, cha hoặc ông của nó) thì bỏ `check`, `docs`, `database`; lần xanh đó có `e2e` xanh thì bỏ cả `e2e`. Với PR, tree là của commit merge thử nên `staging` có commit chưa về `dev` thì chạy đủ |
| Push lên `dev` | GitHub Actions, workflow `promote-staging.yml` | Mở hoặc dùng lại PR `dev` → `staging`, bật auto-merge kiểu merge commit; CI xanh thì GitHub tự merge. Token của GitHub App (secret `PROMOTE_APP_ID`, `PROMOTE_APP_PRIVATE_KEY`). Tắt: biến repo `PROMOTE_STAGING=off` |
| Merge vào `staging` | GitHub Actions, Vercel | Chạy migration lên project staging, kiểm drift; Vercel deploy preview |
| Merge vào `main` | GitHub Actions, Vercel | Chạy migration lên project main, kiểm drift; Vercel deploy production |
| 30 phút một lần | GitHub Actions, workflow `uptime.yml` | Gọi `/api/health` của staging và production, thử 3 lần cách nhau 1 phút; vẫn không trả 200 thì báo đỏ |
| Một job đỏ | GitHub | Email và GitHub Mobile cho người push hoặc mở PR; job `e2e` đỏ thì tải trace trong artifact `e2e-traces`; job theo lịch báo cho người sửa `cron` gần nhất |

Nhóm chat là Zalo hoặc Messenger; hai app này không có webhook cho nhóm, nên không gửi báo tự động vào nhóm. Mỗi
người bật GitHub → Settings → Notifications → Actions, chọn "Only notify for failed workflows". Thấy run đỏ trên
`staging` hoặc `main` thì nhắn vào nhóm.

Sau mỗi lần deploy, mở `/api/health` của môi trường đó (`https://potoo-staging.vercel.app/api/health`,
`https://potoo-app.vercel.app/api/health`). Trang gọi thử Supabase và LiveKit bằng biến của chính môi trường, trả `ok`
hoặc lý do lỗi cho từng biến (`missing`, `wrong-environment`, `rejected`, `unreachable`), không trả giá trị. Trang kiểm cả
hai khoá `START_SHOT`: thiếu khoá thì mọi thứ vẫn chạy, chỉ bấm chụp là hỏng. Sửa biến
trên Vercel xong phải Redeploy mới có tác dụng.

Migration và deploy chạy song song, nên mỗi migration phải tương thích với code cũ: đổi tên cột thì thêm cột mới, copy
dữ liệu, sửa code, rồi mới drop cột cũ ở migration sau.

### Header bảo mật

`security-headers.ts` đặt CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` cho mọi đường dẫn.
CSP chỉ mở Supabase và LiveKit của môi trường, `*.livekit.cloud`, nơi chứa model MediaPipe và ảnh đại diện Google. Thêm dịch vụ
ngoài thì thêm vào file này, nếu không trình duyệt chặn. `script-src` giữ `'unsafe-inline'`: trang được dựng sẵn lúc build nên
không có nonce riêng cho từng request.

### Sao lưu và khôi phục

Gói Free của Supabase không có sao lưu tự động. Trước khi merge vào `main` có migration, người giữ `SUPABASE_DB_URL` chạy
`pg_dump -Fc -n public -n auth -n storage -n supabase_migrations "$SUPABASE_DB_URL" -f main.dump`, giữ file trên máy cá nhân. File có
email và đường dẫn ảnh của người dùng: không commit, không đưa vào artifact của GitHub Actions vì repo công khai. Bản dump không
chứa file ảnh trong Storage. Khôi phục bằng `pg_restore --no-owner` vào project trống, rồi đếm lại `rooms`, `strips`, `shots`.

### Đưa `staging` lên `main`

1. Tạo bộ khoá riêng cho main: `START_SHOT_SIGNING_KEY`, `START_SHOT_ED25519_PRIVATE_KEY`; đặt vào Vercel, môi trường Production, bật Sensitive.
2. Đặt `CONTACT_EMAIL` ở cùng chỗ.
3. Đăng ký webhook `https://potoo-app.vercel.app/api/livekit/webhook` trong project LiveKit `potoo-main`.
4. Mở PR `staging` → `main`, chờ CI xanh và cả nhóm nghiệm thu, rồi merge kiểu merge commit.
5. Xem workflow Migrate xanh, mở `/api/health` của production: `ok` phải là `true`.
6. Chụp thử một strip bằng hai tài khoản Google. Deploy hỏng thì bấm Instant Rollback trên Vercel; database chỉ sửa bằng migration mới.

## 5. Biến môi trường và secret

**Vấn đề:** biến có prefix `NEXT_PUBLIC_` được đóng gói vào JavaScript gửi cho trình duyệt. Secret đặt nhầm prefix là lộ cho mọi người dùng.

**Cách xử lý:**

- `.env.example` liệt kê đủ tên biến, không có giá trị. Mỗi máy dev có một file `.env.local` ở gốc repo chứa mọi biến local; Next.js và Supabase CLI cùng đọc file này. File `.env.local` không commit.

| Biến | Phía | Ghi chú |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Trình duyệt, server | |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Trình duyệt, server | Key `sb_publishable_...` |
| `SUPABASE_SECRET_KEY` | Server | Key `sb_secret_...`, bỏ qua RLS |
| `NEXT_PUBLIC_LIVEKIT_URL` | Trình duyệt | URL `wss://` của project LiveKit |
| `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | Server | Route Handler ký token vào room |
| `START_SHOT_SIGNING_KEY` | Server | 32 byte ngẫu nhiên mã hoá base64url; key riêng cho từng môi trường, Route Handler ký HMAC event |
| `START_SHOT_ED25519_PRIVATE_KEY` | Server | Ed25519 PKCS#8 DER mã hoá base64url; key riêng cho từng môi trường, Route Handler ký event |
| `MEDIA_ADAPTER` | Server | `real` hoặc `mock` cho `MediaSource`. Bỏ qua để dùng `real` |
| `ROOM_CAPACITY` | Server | Số room mở cùng lúc; hết chỗ thì xếp hàng. Để trống là không giới hạn |
| `CONTACT_EMAIL` | Server | Email chung nhận yêu cầu xoá dữ liệu, hiện ở `/privacy`. Phải có trước khi lên main; thiếu thì trang chỉ tới GitHub issue |
| `NEXT_PUBLIC_WORKER_ENABLED` | Server, trình duyệt | `1` để bật cụm worker và trang `/cluster`. Mặc định tắt |
| `WORKER_MAX_JOBS` | Server | Số việc worker chạy cùng lúc. Mặc định 8 |
| `SHOT_RETENTION_HOURS` | Server | Chỉ `/api/health` kiểm tra: local 5, staging và main 24. Job dọn luôn dùng 24 giờ |
| `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID`, `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` | Supabase CLI, chỉ local | Client `potoo-dev`. Staging, main điền trong Supabase Auth |
| `SUPABASE_ANALYTICS_ENABLED` | Supabase CLI, chỉ local | `false` để bỏ container `vector`, `analytics` |

- Chỉ URL, key public của Supabase và cờ bật tính năng được có prefix `NEXT_PUBLIC_`. Key secret của Supabase và `LIVEKIT_API_SECRET` chỉ dùng trong Route Handler.
- Server kiểm tra `MEDIA_ADAPTER` rồi truyền cấu hình đã kiểm tra sang client. Khởi động lại dev server sau khi đổi
  `.env.local`. Trên Vercel, deploy lại sau khi đổi cấu hình môi trường.
- Secret của staging và main lưu trong GitHub Actions secrets và Vercel, tách theo môi trường. `START_SHOT_SIGNING_KEY` và `START_SHOT_ED25519_PRIVATE_KEY`: staging đã cấp ngày 2026-11-29 (Vercel Preview nhánh `staging`); main chưa cấp, phải tạo bộ key riêng trước khi merge lên `main`.
- Webhook LiveKit Cloud: mỗi project đăng ký URL `https://<web>/api/livekit/webhook`, ký bằng đúng key đang gán cho `LIVEKIT_API_KEY` của môi trường đó; key khác thì route trả 401. Staging đã đăng ký ngày 2026-11-29 (`potoo-staging.vercel.app`); main chưa đăng ký.
- GitHub: 2 environment `staging`, `main`, mỗi environment chỉ cho nhánh cùng tên dùng. Mỗi environment cần thêm `NEXT_PUBLIC_SUPABASE_URL` và `SUPABASE_SECRET_KEY` để job dọn xoá được file. Secret `SUPABASE_DB_URL` là connection string Session pooler của project tương ứng (runner GitHub không có IPv6). Không dùng `SUPABASE_ACCESS_TOKEN`: token này có quyền trên mọi project của tài khoản.
- Vercel: 7 biến trong bảng dưới gán cho Production (giá trị main) và Preview nhánh `staging` (giá trị staging). Secret bật Sensitive.
- Google OAuth: mỗi môi trường khai báo redirect URL riêng trong Google Cloud Console và Supabase Auth.

| Môi trường | OAuth client (Google Cloud project `potoo`) | Redirect URL trong Google | Client ID, secret nằm ở |
|---|---|---|---|
| local | `potoo-dev` | `http://127.0.0.1:54321/auth/v1/callback` | `.env.local` của từng máy (không commit) |
| staging | `potoo-dev` | `https://<ref staging>.supabase.co/auth/v1/callback` | Supabase Auth của `potoo-staging` |
| main | `potoo-main` | `https://<ref main>.supabase.co/auth/v1/callback` | Supabase Auth của `potoo-main` |

- Máy dev chỉ giữ secret của `potoo-dev`. Secret của `potoo-main` chỉ nằm trong Supabase main.
- OAuth consent screen tên `Potoo`, scope `openid`, `email`, `profile`. Trạng thái In production: mọi tài khoản Google đăng nhập được. Home page `https://potoo-app.vercel.app`, privacy policy `https://potoo-app.vercel.app/privacy` (`app/privacy/page.tsx`), authorized domain `potoo-app.vercel.app` và 2 domain `<ref>.supabase.co`. Không đặt logo: có logo thì Google bắt duyệt thủ công.
