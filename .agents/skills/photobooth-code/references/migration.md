# Migration và RLS

Mẫu: `supabase/migrations/20261210210000_e6_worker.sql`, test RLS `tests/rls/strip-visibility.sql`.

## Hợp đồng

1. Tạo file mới bằng `npm run db:new <tên>`. Không sửa migration đã push.
2. Bảng mới: `enable row level security` và policy ngay trong cùng file.
3. Mỗi policy có test trong `tests/rls/`, chạy bằng `npm run test:rls`.
4. RPC ghi dữ liệu nhận `p_actor` từ server, kiểm quyền bên trong hàm.
5. Xong thì `npm run gen:types`, rồi `npm run db:check`.

## Đừng làm

- Tắt RLS hoặc cấp quyền rộng cho `anon` để test qua.
