# BUILD-TRACK: `ui-shell` (Gói 5)

**Quy ước:** `[ ]` chưa · `[~]` đang làm · `[x]` xong · `[!]` cần sửa lại (docs và code lệch nhau) · `—` không áp dụng

Nguồn mã việc: Google Sheet "Checklist khung". Sheet và file này lệch nhau thì file này đúng, rồi sửa sheet.

## 1. Trạng thái

| Mã | Việc | Trạng thái | File | Ghi chú |
|---|---|---|---|---|
| K5-01 | Thư viện component, token, design system | [x] | `core/ui/`, `app/globals.css`, `app/layout.tsx`, `docs/design/ui.md` | Quân. Đã chốt shadcn/ui + Tailwind 4 + Editorial Navy & Ice |
| K5-02 | Layout, navigation | [x] | `core/ui/theme.tsx`, `core/ui/app-shell.tsx`, `core/ui/index.ts`, `app/layout.tsx` | Quân. Đã dựng ThemeProvider, ThemeToggle, AppShell (Header, Mobile Drawer, Avatar menu, Footer) |
| K5-03 | Đăng nhập, đăng ký, route guard | [x] | `app/(auth)/`, `app/auth-port.ts`, `app/auth-shell.tsx`, `app/layout.tsx`, `proxy.ts`, `proxy.test.ts`, `docs/modules/ui-shell/screens.md` | Quân. Đã dựng `/login`, `/register` validate `react-hook-form` + `zod` nối `AuthPort`, nối `AuthShell` vào `AppShell` và mở rộng auth guard trong `proxy.ts` |
| K5-04 | Sảnh tạo room, vào room | [ ] | `modules/room/` | |
| K5-05 | Trang `/dev/*` chạy bằng mock | [x] | `app/dev/` (`layout.tsx`, `page.tsx`, `[module]/page.tsx`, `_lib/`, `_components/`, `dev-sandbox.test.tsx`) | Quân. Đã dựng Dev Sandbox `/dev`, `/dev/ui`, `/dev/room` (BroadcastChannel + `createMockMediaSource`), `/dev/canvas`, `/dev/filter` và guard ẩn trên `production` |
| K5-06 | Lobby | [ ] | `app/room/` | Dựng bằng mock `RoomPort` |
| K5-07 | Trang lỗi, hướng dẫn bật camera | [ ] | `app/not-found.tsx`, `app/error.tsx` | |
| K5-08 | Kiểm tra responsive mobile, laptop | [ ] | | |

## 2. Cần làm tiếp

1. [ ] Quân review chữ ký `core/contracts/` với Phú
2. [x] K5-05 trang `/dev/*`: Dũng chờ cho K6-01
3. [x] Chốt các mục "Gói 5 tự quyết" trong `README.md` (đã ghi vào `docs/design/ui.md`)
4. [x] K5-02 Layout, navigation
5. [x] K5-03 Đăng nhập, đăng ký, route guard (`app/(auth)/`, `proxy.ts`)
6. [ ] K5-04 Sảnh tạo room, vào room (`modules/room/`)

## 3. Nhật ký phiên

### 2026-11-28 (23:52): K5-05 Trang `/dev/*` chạy bằng mock

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Tạo environment guard ẩn `/dev/*` trên `production` (`app/dev/layout.tsx`, `app/dev/_lib/dev-guard.ts`) | [x] |
| Tạo trang danh mục `/dev` (`app/dev/page.tsx`) và route `/dev/[module]` (`app/dev/[module]/page.tsx`) | [x] |
| Xây dựng sandbox `ui`, `room` (nối `createMockRealtime` + `createMockMediaSource`), `canvas`, `filter` | [x] |
| Viết unit test Vitest cho guard môi trường và các sandbox `/dev/*` (`app/dev/dev-sandbox.test.tsx`) | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: pass không lỗi (exit 0), tuân thủ `eslint-plugin-boundaries`
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `42 passed | 4 skipped (46)` test files, `387 passed | 4 skipped (391)` tests (gồm 11 tests mới trong `app/dev/dev-sandbox.test.tsx`, 4.32s)
- `npm run build`: `✓ Compiled successfully in 2.0s`, `Finished TypeScript in 4.7s`, `✓ Generating static pages using 15 workers (15/15) in 1093ms`, sinh route động `/dev` (`ƒ`) và `/dev/[module]` (`◐`) (exit 0)

**Cần follow-up:** cập nhật trạng thái `K5-05` trên Google Sheet "Checklist khung".

### 2026-11-28 (23:37): K5-03 Đăng nhập, đăng ký và route guard

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Cài `react-hook-form`, `@hookform/resolvers`, `zod` cho form validation | [x] |
| Dựng trang `/login` và `/register` trong `app/(auth)/` nối qua `AuthPort`, kết nối `AuthShell` vào `AppShell` | [x] |
| Mở rộng auth guard trong `proxy.ts` và bổ sung test trong `proxy.test.ts` | [x] |
| Cập nhật `docs/modules/ui-shell/screens.md` và viết unit test Vitest cho auth form (`app/(auth)/auth-forms.test.tsx`) | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: pass không lỗi (exit 0), tuân thủ `eslint-plugin-boundaries`
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `41 passed | 4 skipped (45)` test files, `376 passed | 4 skipped (380)` tests (gồm 19 tests trong `proxy.test.ts` và 10 tests trong `app/(auth)/auth-forms.test.tsx`, 4.47s)
- `npm run build`: `✓ Compiled successfully in 1841ms`, `Finished TypeScript in 4.7s`, `✓ Generating static pages using 15 workers (13/13) in 787ms`, sinh static `/login`, `/register` và `Proxy (Middleware)` (exit 0)

**Cần follow-up:** cập nhật trạng thái `K5-03` trên Google Sheet "Checklist khung".

### 2026-11-28 (23:02): K5-02 Layout và navigation shell

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Xây dựng `ThemeProvider` và `ThemeToggle` hỗ trợ light/dark trong `core/ui/theme.tsx` | [x] |
| Xây dựng `AppShell` (Sticky Header, Mobile Navigation Drawer, User Profile Avatar menu, Footer) trong `core/ui/app-shell.tsx` | [x] |
| Tích hợp `THEME_INIT_SCRIPT`, `ThemeProvider` và `AppShell` vào `app/layout.tsx` | [x] |
| Cập nhật `docs/design/ui.md`, `docs/modules/ui-shell/README.md` và viết unit test Vitest (`core/ui/app-shell.test.tsx`) | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: pass không lỗi (exit 0), tuân thủ `eslint-plugin-boundaries`
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `40 passed | 4 skipped (44)` test files, `348 passed | 4 skipped (352)` tests (gồm 10 tests mới trong `core/ui/app-shell.test.tsx`, 3.92s)
- `npm run build`: `✓ Compiled successfully in 4.0s`, `Finished TypeScript in 10.1s`, `✓ Generating static pages using 15 workers (11/11) in 747ms` (exit 0)

**Cần follow-up:** cập nhật trạng thái `K5-02` trên Google Sheet "Checklist khung"; truyền `user` và `onSignOut` thật vào `AppShell` khi làm `K5-03`.

### 2026-11-28 (18:21): K5-01 Design system và bộ component nền tảng

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Tạo `docs/design/ui.md` và liên kết trong `docs/architecture.md` | [x] |
| Cấu hình token màu light/dark (`app/globals.css`) và font (`app/layout.tsx`) | [x] |
| Xây dựng 8 component nền tảng và `cn()` trong `core/ui/`, export qua `core/ui/index.ts` | [x] |
| Viết unit test Vitest cho `core/ui/` (`core/ui/index.test.tsx`) | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: pass không lỗi (exit 0), tuân thủ `eslint-plugin-boundaries`
- `npm run typecheck`: `next typegen && tsc --noEmit` pass (exit 0)
- `npm test`: `6 passed (6)` test files, `54 passed (54)` tests (gồm 12 tests trong `core/ui/index.test.tsx`, 1.78s)
- `npm run build`: `✓ Compiled successfully in 2.0s`, `Finished TypeScript in 4.4s`, `✓ Generating static pages using 6 workers (5/5) in 1353ms` (exit 0)

**Cần follow-up:** cập nhật trạng thái `K5-01` trên Google Sheet "Checklist khung"; dựng trang duyệt component `/dev/ui` ở `K5-05`.

### 2026-11-19: Tạo khung

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| Tạo `docs/modules/ui-shell/` từ `_template/` | [x] |

**Kiểm chứng:** không có code.

**Cần follow-up:** người phụ trách Gói 5 điền mục 4 và README.

## 4. Phụ thuộc và câu hỏi đang chờ

| Ngày | Nội dung | Chờ ai |
|---|---|---|
| 2026-11-19 | File Figma có Variables light/dark, text style, component có variant | Người thiết kế |

## Cập nhật thế nào

1. Bắt đầu phiên: đọc mục 1 và 2, chọn một việc `[ ]` hoặc `[!]`, đổi thành `[~]`.
2. Thêm mục mới vào đầu mục 3, ghi giờ bắt đầu và người / agent.
3. Xong việc: chạy lệnh kiểm chứng trong DoD, dán kết quả vào "Kiểm chứng". Chỉ đổi `[x]` khi kiểm chứng qua.
4. Cập nhật mục 2 và trạng thái trên Google Sheet.
5. Gặp điều chưa chốt: ghi vào mục 4, không tự chọn.
