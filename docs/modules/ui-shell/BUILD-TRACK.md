# BUILD-TRACK: `ui-shell` (Gói 5)

**Quy ước:** `[ ]` chưa · `[~]` đang làm · `[x]` xong · `[!]` cần sửa lại (docs và code lệch nhau) · `—` không áp dụng

Nguồn mã việc: Google Sheet "Checklist khung". Sheet và file này lệch nhau thì file này đúng, rồi sửa sheet.

## 1. Trạng thái

| Mã | Việc | Trạng thái | File | Ghi chú |
|---|---|---|---|---|
| K5-01 | Thư viện component, token, design system | [x] | `core/ui/`, `app/globals.css`, `app/layout.tsx`, `docs/design/ui.md` | Quân. Đã chốt shadcn/ui + Tailwind 4 + Editorial Navy & Ice |
| K5-02 | Layout, navigation | [ ] | `app/layout.tsx` | |
| K5-03 | Đăng nhập, đăng ký, route guard | [ ] | `app/(auth)/` | Next 16: `middleware.ts` đổi tên thành `proxy.ts` |
| K5-04 | Sảnh tạo room, vào room | [ ] | `modules/room/` | |
| K5-05 | Trang `/dev/*` chạy bằng mock | [ ] | `app/dev/` | |
| K5-06 | Lobby | [ ] | `app/room/` | Dựng bằng mock `RoomPort` |
| K5-07 | Trang lỗi, hướng dẫn bật camera | [ ] | `app/not-found.tsx`, `app/error.tsx` | |
| K5-08 | Kiểm tra responsive mobile, laptop | [ ] | | |

## 2. Cần làm tiếp

1. [ ] Quân review chữ ký `core/contracts/` với Phú
2. [ ] K5-05 trang `/dev/*`: Dũng chờ cho K6-01
3. [x] Chốt các mục "Gói 5 tự quyết" trong `README.md` (đã ghi vào `docs/design/ui.md`)
4. [ ] K5-02 Layout, navigation

## 3. Nhật ký phiên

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
