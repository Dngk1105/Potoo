# Route API

Mẫu: `app/api/rooms/join/route.ts`, test `app/api/rooms/route.test.ts`.

## Hợp đồng

1. Bọc handler bằng `withRouteAuth` từ `@/server/http`. Route công khai phải được ghi rõ lý do trong comment.
2. Body đọc bằng `jsonObject(request)`, kiểm bằng `z.strictObject`. Sai thì `error(400, "INVALID_REQUEST", ...)` trước khi chạm DB.
3. `userId` và vai trò lấy từ `user` của `withRouteAuth`, không lấy từ body.
4. Ghi DB qua một RPC (`createAdminClient().rpc(...)`). Lỗi DB hoặc kết quả sai dạng thì 503.
5. Mã lỗi nghiệp vụ map qua bảng `FAILURES: Record<string, [status, message]>`, không dùng ternary lồng.
6. Test mock `@/server/http/route-auth` và `rpc`; có ca body sai (không gọi `rpc`), ca thành công, mỗi mã lỗi trong `FAILURES`.

## Đừng làm

- Tin `roomId`, `userId`, `role` do máy người dùng gửi.
- Gọi nhiều câu SQL rời nhau cho một thao tác cần nguyên tử: viết RPC.
