# Potoo (Phô tô bút)

Photobooth online cho nhóm tối đa 4 người: tạo room, video call, countdown chụp cùng lúc, ghép shot vào frame thành strip,
lưu vào gallery và chỉnh riêng trong studio. Một bản web chạy trên điện thoại và laptop.

## Có gì

| Phần | Làm được |
|---|---|
| Room | Tạo room, vào bằng PIN hoặc QR, host duyệt người vào, đổi camera trước/sau, giữ call qua mọi trang |
| Lobby, booth | Countdown chụp cùng lúc, chụp lần lượt từng người (turns mode), một slot ghép cả nhóm live, "Chụp tiếp" |
| Strip | Frame theo theme (sinh nhật, biển, Tết), host upload frame riêng, filter và accessory bám mặt |
| Gallery, studio | Gallery room và cá nhân, xuất PNG, gửi, xoá, sửa filter, sticker và font riêng |
| Giao diện | Bộ SnapPop: token, font Nunito, FX theo theme ba mức, ưu tiên điện thoại |
| Server worker | Worker Python cắt nền, `/cluster` xem máy và job; bật bằng feature flag |
| Đăng nhập | Chỉ Google; local có 4 tài khoản mẫu |
| Chữ trên UI | `next-intl`, mọi chữ nằm trong message files; lint chặn chữ viết cứng |

## Cần cài

| Công cụ | Version | Kiểm tra |
|---|---|---|
| Node.js | 24 LTS (ghi trong `.nvmrc`) | `node -v` ra `v24.x` |
| npm | Đi kèm Node 24 | `npm -v` |
| Git | Bản mới | `git --version` |

Máy đang có Node khác 24: cài [fnm](https://github.com/Schniz/fnm) hoặc [nvm-windows](https://github.com/coreybutler/nvm-windows),
rồi chạy `fnm use` (hoặc `nvm use 24`) trong thư mục repo.

Chạy database và video call trên máy thì cần thêm [Docker Desktop](https://www.docker.com/products/docker-desktop/), xem mục
"Supabase và LiveKit local".

## Chạy lần đầu

1. Clone repo. Nhánh mặc định là `dev`:

   ```powershell
   git clone https://github.com/Dngk1105/Potoo.git
   ```

2. Vào thư mục và cài package đúng theo `package-lock.json`:

   ```powershell
   cd Potoo
   npm ci
   ```

3. Cấu hình theo mục "Supabase và LiveKit local", rồi bật mọi thứ:

   ```powershell
   npm run dev:all
   ```

4. Mở `http://localhost:3000`. Đăng nhập bằng một trong 4 tài khoản mẫu.

## Supabase và LiveKit local

1. Mở Docker Desktop, chờ "Engine running".
2. Chạy Supabase local. Lần đầu tải image mất 5–15 phút:

   ```powershell
   npx supabase start
   ```

3. Chạy LiveKit local:

   ```powershell
   npm run livekit
   ```

   LiveKit gọi webhook về `http://localhost:3000/api/livekit/webhook`, nên chạy web ở cổng 3000.

4. Copy `.env.example` thành `.env.local` ở gốc repo. Mọi biến local nằm trong file này; Next.js và Supabase CLI
   cùng đọc nó. Điền:
   - Supabase: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` lấy từ
     `npx supabase status` (dòng `API_URL`, `PUBLISHABLE_KEY`, `SECRET_KEY`).
   - LiveKit: `NEXT_PUBLIC_LIVEKIT_URL=ws://localhost:7880`, `LIVEKIT_API_KEY=devkey`, `LIVEKIT_API_SECRET=secret`.
   - `SHOT_RETENTION_HOURS=5`.
   - Google: xin Dũng Client ID và secret của OAuth client `potoo-dev` (gửi riêng, không dán vào nhóm chat), điền
     `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID`, `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`, rồi chạy `npx supabase stop` và
     `npx supabase start`.
5. Xong việc: `npx supabase stop` và `npm run livekit:stop` để trả RAM. Dữ liệu local vẫn giữ.

Trên Windows, container `supabase_vector_potoo` khởi động lại liên tục là bình thường. Muốn tắt: thêm
`SUPABASE_ANALYTICS_ENABLED=false` vào `.env.local`.

## Thử trên điện thoại cùng Wi-Fi

1. Tắt `npm run dev:all` nếu đang chạy, rồi chạy:

   ```powershell
   npm run dev:phone
   ```

2. Lần đầu trên Windows, mở PowerShell bằng quyền admin và cho phép điện thoại trong cùng mạng gọi vào:

   ```powershell
   New-NetFirewallRule -DisplayName "Potoo phone TCP" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3443,7881 -RemoteAddress LocalSubnet
   New-NetFirewallRule -DisplayName "Potoo phone UDP" -Direction Inbound -Action Allow -Protocol UDP -LocalPort 7882 -RemoteAddress LocalSubnet
   ```

3. Mở địa chỉ in ra trong terminal (`https://<IP của máy>:3443`) trên cả điện thoại và máy tính. Trình duyệt cảnh báo chứng chỉ: chọn
   Nâng cao, rồi tiếp tục.
4. Đăng nhập bằng tài khoản mẫu, mỗi máy một tài khoản. Google không nhận địa chỉ mạng nội bộ.

Script chọn sai địa chỉ mạng: đặt `PHONE_HOST=<IP>` rồi chạy lại. Wi-Fi công cộng thường chặn các máy gọi nhau; khi đó phát
hotspot từ điện thoại.

## Lệnh

| Lệnh | Việc |
|---|---|
| `npm run dev` | Chạy web ở `localhost:3000` |
| `npm run dev:all` | Bật Supabase, LiveKit và web; `Ctrl+C` để tắt cả 3 |
| `npm run dev:phone` | Như `dev:all`, thêm địa chỉ HTTPS để điện thoại cùng Wi-Fi mở được |
| `npm run infra:stop` | Tắt LiveKit và Supabase local |
| `npm run build` | Build production |
| `npm run lint` | ESLint, gồm luật ranh giới thư mục |
| `npm run typecheck` | Sinh type của Next rồi chạy `tsc` |
| `npm run format` | Format code bằng Prettier |
| `npm run format:check` | Kiểm tra format, không sửa file |
| `npm test` | Chạy test Vitest |
| `npm run check` | `lint`, `typecheck`, `check:selectors`, `test` trong một lệnh |
| `npm run test:rls` | Test RLS trên Supabase local |
| `npm run e2e` | Test Playwright; cần `npm run dev:all` đang chạy |
| `npm run e2e:local` | Build, chạy web ở cổng 3000, chạy spec khớp thay đổi, rồi tắt |
| `npm run db:reset` | Dựng lại database local từ migration |
| `npm run db:new` | Tạo migration mới |
| `npm run gen:types` | Sinh type Supabase |
| `npm run docs:check` | Kiểm docs nhắc đúng đường dẫn có thật |
| `npm run memory -- why <file>` | Xem quyết định đã chốt liên quan tới file |

Lefthook tự cài git hook khi chạy `npm ci`; không có thì chạy `npx lefthook install`.

| Hook | Chạy |
|---|---|
| Trước khi commit | Prettier format và ESLint trên file đã stage |
| Trước khi push | `lint`, `typecheck`, `format:check`, `test`; một lệnh lỗi thì push bị chặn |

## Làm việc

1. Rẽ nhánh từ `dev`: `git switch -c feat/<tên-việc>`.
2. Commit theo dạng `feat(room): ...`, `fix(studio): ...`.
3. Trước khi merge vào `dev`: `git pull --rebase origin dev`, chạy `npm run check`, rồi mở PR vào `dev`.
4. Không push thẳng `staging`, `main`; không `push --force`.
5. Bật báo CI đỏ một lần: github.com → Settings → Notifications → Actions, tick Email và "Only notify for failed
   workflows". GitHub báo cho người push hoặc mở PR; thấy run đỏ trên `staging`, `main` thì nhắn vào nhóm.

## Đọc gì

| Cần | Đọc |
|---|---|
| Luật cho người và agent | [`AGENTS.md`](AGENTS.md) |
| Toàn cảnh kiến trúc, gặp vấn đề thì đọc file nào | [`docs/architecture.md`](docs/architecture.md) |
| Gói việc, người phụ trách, tiến độ | [`docs/modules/README.md`](docs/modules/README.md) |
| Nhánh, môi trường, CI/CD | [`docs/design/environments.md`](docs/design/environments.md) |
| Quyết định đã chốt | [`docs/memory/README.md`](docs/memory/README.md) |
