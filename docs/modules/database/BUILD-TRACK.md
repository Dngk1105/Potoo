# BUILD-TRACK: `database` (Gói 2)

**Quy ước:** `[ ]` chưa · `[~]` đang làm · `[x]` xong · `[!]` cần sửa lại (docs và code lệch nhau) · `—` không áp dụng

Nguồn mã việc: Google Sheet "Checklist khung". Sheet và file này lệch nhau thì file này đúng, rồi sửa sheet.

## 1. Trạng thái

| Mã | Việc | Trạng thái | File | Ghi chú |
|---|---|---|---|---|
| K2-01 | Migration 11 bảng | [x] | `supabase/migrations/` | Dũng. Dùng `supabase migration new` để có timestamp thật |
| K2-02 | Hàm SQL dùng chung | [x] | `supabase/migrations/` | Dũng |
| K2-03 | RLS trên mọi bảng, policy Storage | [x] | `supabase/migrations/` | Dũng. Mặc định chặn hết |
| K2-04 | `seed.sql` 4 user mẫu | [x] | `supabase/seed.sql` | My. An host, Bình member, Chi bạn của host, Duy người lạ (host room 2). Mật khẩu local `Password123!` |
| K2-05 | Test RLS 4 user | [x] | `tests/rls/four-users.sql`, `scripts/run-rls-tests.mjs` | My. SQL thuần, chạy bằng `npm run test:rls` |
| K2-06 | Sinh type từ DB | [x] | `core/db/types.ts`, `scripts/generate-types.mjs` | My. Chạy `npm run gen:types` khi có migration mới |

K2-07 (API cấp token LiveKit) đã chuyển sang Gói 4.

## 2. Cần làm tiếp

1. [x] K2-01..K2-03 (Dũng): nhánh `feat/database-schema`, chờ review
2. [x] K2-04 seed, K2-05 test RLS đầy đủ, K2-06 sinh type (My): nhánh `feat/database-seed-tests`, chờ review
3. [x] Chốt 4 user mẫu và công cụ test RLS (mục 4)
4. [x] Thêm `npm run test:rls` vào job `database` của CI (Gói 1, commit `0f3344c`)

## 3. Nhật ký phiên

### 2026-11-29: Review K2-04 đến K2-06 (PR #14)

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| Review `seed.sql`: 4 user đủ vai (host, member, bạn của host, người lạ), 5 strip phủ đủ visibility | [x] |
| Review `tests/rls/` và `scripts/run-rls-tests.mjs` | [x] |
| Review `scripts/generate-types.mjs`, `core/db/types.ts` | [x] |
| Sheet: K2-04 đến K2-06 chuyển Hoàn thành, sửa đường dẫn file | [x] |

**Kiểm chứng:** `supabase db reset` nạp seed sạch. `npm run test:rls`: 6/6 file qua. File test cố ý `raise exception`: runner báo FAIL, exit 1, nên test không pass giả. Chạy lại `npm run gen:types` không đổi `core/db/types.ts`.

**Cần follow-up:** không.

### 2026-11-29: K2-04 đến K2-06

**Người / agent:** My / Claude

| Việc | Trạng thái |
|---|---|
| `supabase/seed.sql`: 4 user (An host, Bình member, Chi bạn, Duy người lạ), 2 room, 2 session, 5 shot, 5 strip phủ đủ mức visibility, 3 asset, friendship, reaction, comment | [x] |
| `tests/rls/four-users.sql`: khoảng 190 ca (hàm dùng chung, ma trận strip, đọc theo user, Storage, ghi trái phép, anon, member bị kick) | [x] |
| `scripts/run-rls-tests.mjs`: chạy mọi `tests/rls/*.sql` trong transaction rồi rollback, qua `docker exec` | [x] |
| `scripts/generate-types.mjs`, `core/db/index.ts` export `Database` | [x] |

**Kiểm chứng:** `supabase db reset` nạp seed không lỗi. `npm run test:rls`: 6/6 file PASS. Cố ý thêm policy `using (true)` trên `strips` thì `four-users.sql` và `strip-visibility.sql` FAIL; gỡ policy thì PASS lại. `lint`, `typecheck` sạch; `npm test`: 387 passed, 4 skipped.

**Cần follow-up:** các câu hỏi mới ở mục 4; thêm `test:rls` vào CI.

### 2026-11-26: K2-01 đến K2-03

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| `20261126154249_schema_tables.sql`: 11 bảng, index, `pin` unique khi room chưa `ended` | [x] |
| `20261126154252_shared_functions.sql`: trigger `profiles`, `is_room_host`, `is_room_member`, `is_session_member`, `are_friends`, `is_strip_owner`, `can_view_strip`, `can_use_asset`, `try_uuid` | [x] |
| `20261126154256_rls_policies.sql`: RLS 11 bảng, bucket private `media`, policy Storage | [x] |

**Kiểm chứng:** `supabase db reset` áp 3 migration không lỗi. Smoke test SQL (rollback): trigger tạo 4 `profiles`; strip shared (host `friends`, member `session`): member thấy 1, bạn của host thấy 0, người lạ thấy 0; đổi member sang `friends` và kết bạn: bạn thấy 1.

**Cần follow-up:** chốt các câu hỏi mới ở mục 4.

### 2026-11-19: Tạo khung

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| Tạo `docs/modules/database/` từ `_template/` | [x] |

**Kiểm chứng:** không có code.

**Cần follow-up:** người phụ trách Gói 2 điền mục 4.

## 4. Phụ thuộc và câu hỏi đang chờ

| Ngày | Nội dung | Chờ ai |
|---|---|---|
| 2026-11-29 | Member bị kick mất cả strip chung của chính mình (mọi owner phải cho phép, owner kia chỉ cho `session` hoặc `friends`). Muốn giữ như vậy không | Cả nhóm |
| 2026-11-29 | `can_view_strip(strip, user)` và các hàm `is_*` cho client truyền user bất kỳ, thăm dò được quyền của người khác | Dũng |
| 2026-11-29 | Document còn nhắc trạng thái bạn bè `blocked`, schema chưa có | Cả nhóm |
| 2026-11-29 | Thêm `npm run test:rls` vào job `database` của CI. Xong 2026-11-29 (`0f3344c`) | Gói 1 |
| 2026-11-19 | `supabase/config.toml` và job CI chạy Supabase | Gói 1 |
| 2026-11-26 | Tên bucket Storage: đang dùng một bucket `media` | Cả nhóm |
| 2026-11-26 | `reactions.type` chỉ cho `heart`; cần thêm loại khác không | Cả nhóm |
| 2026-11-26 | Vào room bằng PIN, chuyển host, mở link: RLS không cho, đi qua Route Handler dùng key secret | Gói 4 |

## Cập nhật thế nào

1. Bắt đầu phiên: đọc mục 1 và 2, chọn một việc `[ ]` hoặc `[!]`, đổi thành `[~]`.
2. Thêm mục mới vào đầu mục 3, ghi giờ bắt đầu và người / agent.
3. Xong việc: chạy lệnh kiểm chứng trong DoD, dán kết quả vào "Kiểm chứng". Chỉ đổi `[x]` khi kiểm chứng qua.
4. Cập nhật mục 2 và trạng thái trên Google Sheet.
5. Gặp điều chưa chốt: ghi vào mục 4, không tự chọn.
