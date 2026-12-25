# Vai trò và quyền

## 1. Vai trò

**Vấn đề:** cùng một người có quyền khác nhau tuỳ đang ở room nào và đang xem strip nào.

**Cách xử lý:** không có vai trò hệ thống; mọi tài khoản là user. Quyền tính theo quan hệ với room, strip hoặc asset.
Số liệu hiệu năng lưu tập trung chỉ dành cho quản trị. Quản trị dùng truy vấn SQL trên project Supabase; quyền truy cập thực tế phải được kiểm tra trước staging.

| Phạm vi | Vai trò | Xác định bằng |
|---|---|---|
| Room | host | `rooms.host_id` |
| Room | member | Dòng trong `room_members`, `kicked_at` null |
| Session | Người chụp | Dòng trong `session_members`, ghi lúc bắt đầu session |
| Strip | owner | Dòng trong `strip_owners`: người có mặt trong strip; strip personal chỉ có người lưu |
| Asset | owner | `assets.owner_id`; asset có sẵn của hệ thống có `owner_id` null |

## 2. Ai xem được strip

**Vấn đề:** strip có mặt nhiều người. Một người mở công khai thì lộ mặt những người khác.

**Cách xử lý:** chỉ owner xem, chỉnh, lưu và tải được strip. RLS gọi hàm SQL `can_view_strip()`;
Route Handler kiểm tra cùng luật trên `strip_owners`.

- Member vào room sau thấy là có strip đó, không xem được ảnh.
- Rời room sớm, room kết thúc hoặc xoá room: owner vẫn xem được strip còn tồn tại.
- `strip_owners.visibility` còn trong database nhưng không mở thêm quyền.
- Chia sẻ link đang khoá: hai API chia sẻ trả 403 `SHARING_DISABLED`. Mở lại cần mọi owner đồng ý; chưa thiết kế.

## 3. Vào room, kick và block

| Việc | Kết quả |
|---|---|
| Vào room | Có link hoặc PIN, room `open`, chưa đủ 4 người, chưa bị block |
| Duyệt người vào | Settings của room, mặc định bật: người mới chờ host duyệt |
| Kick | Xoá dòng `room_members`. Vào lại được |
| Block | Ghi `room_members.kicked_at`. Không vào lại được |
| Sai PIN | 10 lần trong 1 phút thì bị chặn (429) |
| Hết sức chứa hệ thống | Người tạo room xếp hàng theo `ROOM_CAPACITY` |

## 4. Bảng quyền

| Việc | Ai được làm |
|---|---|
| Tạo room | Mọi user |
| Duyệt người vào, kick, block, chuyển host, đổi settings, kết thúc room | host |
| Chọn theme, frame, mode; đổi chỗ slot; xếp chỗ đứng; trang trí strip nháp | host |
| Chọn filter, accessory của mình; READY | Người đó |
| Bắt đầu session, chụp lại round lỗi, huỷ session | host |
| Đi chụp | Người trong `session_members`, còn trong room |
| Xem, lưu riêng, tải strip | owner của strip |
| Chỉnh strip đã lưu | Người lưu |
| Upload frame | Mọi user; frame là `private` |
| Dùng asset | Asset `public`; owner của asset; member của room hoặc session đang dùng asset đó làm frame |
| Bật xử lý ảnh trên server | Từng người, chỉ cho video của mình |
| Xem số liệu hiệu năng tập trung | Quản trị qua project Supabase |
| Xem trang `/cluster` | Mọi user đã đăng nhập, khi tính năng worker bật |

Host rời room phải giao host cho người khác hoặc đóng room. Member rời giữa session thì session bị huỷ.

Bảng `friendships`, `reactions`, `comments` có RLS nhưng chưa có màn hình.

## 5. Ba lớp kiểm tra

**Vấn đề:** chỉ ẩn nút trên giao diện thì member gọi thẳng API hoặc database là vượt được.

**Cách xử lý:**

| Lớp | Chặn bằng |
|---|---|
| Database | RLS gọi hàm SQL dùng chung (`can_view_strip()`, `is_room_host()`...) |
| Server và booth | Route Handler và hàm SQL kiểm tra quyền trước khi ghi; participant attribute `role` do server đặt |
| Giao diện | `isHost` của `useRoom()` (so `rooms.host_id`) và `mine` của strip để ẩn hoặc hiện nút |

- Client không ghi thẳng room, member, strip; phải qua Route Handler.
- Bảng luật `can()` trong `core/auth/` chưa màn nào gọi.
- Đổi luật quyền thì chạy lại `npm run test:rls`. CI chạy ở mọi PR vào `dev`.
- `node tests/attack-scenario.mjs` đóng vai người lạ và member gian lận, gọi thẳng API, database, Storage trên máy local. Mỗi đòn có một lần đối chứng bởi người có quyền. Sơ đồ: `docs/design/diagrams/kich-ban-tan-cong.drawio`.
- Signed URL mở được trong 1 giờ bởi bất kỳ ai có link, kể cả khi không đăng nhập. Kịch bản trên ghi nhận đây là rủi ro đã biết.
