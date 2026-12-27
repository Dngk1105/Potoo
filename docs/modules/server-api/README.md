# Gói 4: Server API và adapter real

Người phụ trách: Bảo. Mã checklist: `K2-07`, `K4-01` đến `K4-08`.

| | |
|---|---|
| Route Handler | [`api.md`](api.md) |
| Báo cáo hiệu năng | [`performance.md`](performance.md) |
| Thiết kế liên quan | `docs/design/realtime.md`, `docs/design/permissions.md`, `docs/design/contracts.md`, `docs/design/environments.md` (mục 5) |

## Việc

1. Viết bảng luật `can()` khớp với hàm SQL của Gói 2.
2. Viết Route Handler cấp token LiveKit có attribute `role`.
3. Viết Route Handler của room: tạo, vào, duyệt, kick, block, đổi booth, chuyển host, bắt đầu session.
4. Viết Route Handler nhận webhook LiveKit: `participant_left` xoá người vắng quá 20 giây và chuyển host, `participant_joined` đuổi người không còn là member và đặt lại attribute `role` theo DB.
5. Viết adapter real: Supabase Auth, Supabase Storage (kèm hàng đợi upload IndexedDB), LiveKit `RoomPort`, LiveKit `RoomBus`, webcam `MediaSource`.

## Ràng buộc đã chốt

| Ràng buộc | Nguồn |
|---|---|
| Token cấp với `canUpdateOwnMetadata = false`; chỉ server đổi attribute bằng `UpdateParticipant` | `realtime.md` mục 2 |
| Không cấp token cho người không phải member, bị block, hoặc khi room `ended` | `realtime.md` mục 2 |
| Kick xoá membership, block ghi `kicked_at`; cả hai gọi `RemoveParticipant` | `realtime.md` mục 3 |
| Server không gửi `ROOM_CHANGED`; client vừa gọi lệnh thành công tự gửi qua `RoomBus` | `realtime.md` mục 3 |
| `START_SHOT` real phải được server xác minh chữ ký, state và claim | `realtime.md` mục 2 |
| Chỉ người có mặt trong strip xem được; chia sẻ link đang khoá | `permissions.md` mục 2 |
| Key secret Supabase và `LIVEKIT_API_SECRET` chỉ dùng trong Route Handler | `environments.md` mục 5 |
| `livekit-server --dev` ở local có cùng server API, gọi webhook về `localhost` được | `realtime.md` mục 7 |

## Sở hữu

| File, thư mục | Ghi chú |
|---|---|
| `app/api/` | Route Handler: nhận request, gọi `server/`, trả kết quả |
| `server/` | Code chỉ chạy trên server; bảng từng phần ở `docs/architecture.md` |
| `core/auth/` | Bảng luật `can()` |
| `core/adapters/real/` | Adapter real |

## Export qua `index.ts`

| Tên | Loại (component, hook, hàm) | Dùng bởi |
|---|---|---|
| `can()` | Hàm | Chưa màn nào gọi |
| Adapter real 5 port | Hàm | `core/adapters/index.ts` |

## Cần từ ai

| Cần | Từ | Để làm |
|---|---|---|
| `core/contracts/` | Gói 3 | Mọi adapter real |
| Type từ DB, hàm SQL | Gói 2 | Route Handler, `can()` |
| Biến môi trường Supabase, LiveKit | Gói 1 | Chạy trên staging |
