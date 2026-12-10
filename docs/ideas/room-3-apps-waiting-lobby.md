# Luồng chụp ảnh 1 chiều, phòng chờ Teams, Lobby 3 cột và tách 3 app

## Problem Statement

Làm thế nào để thiết kế lại luồng Chụp ảnh đi theo một chiều rõ ràng (`Tạo phòng → Cấu hình phòng → Lobby → Chụp ảnh → Kết thúc`), tách biệt 3 app (**Chụp ảnh**, **Thư viện ảnh**, **Chỉnh ảnh**), cho phép `member` kiểm tra camera/mic và đổi cam trước/sau ngay trong phòng chờ, đồng thời giữ nguyên DB và Route Handler của Gói 4?

## Recommended Direction

Giữ nguyên toàn bộ DB và Route Handler Gói 4, triển khai toàn bộ thay đổi trên tầng giao diện và điều phối của Gói 5 (`modules/room/`, `core/ui/`, `app/room/`):

1. **Trang vào phòng (`/room`):**
   - Bố cục dọc 1 cột đơn giản: thẻ **Tạo phòng** nằm trên, chữ **"hoặc"** ở giữa, thẻ **Vào phòng sẵn** (nhập PIN 6 số, UUID `roomId` hoặc link mời) nằm dưới.
   - Chưa cài đặt số phiên chụp ở màn này.
2. **Ẩn `AppShell`, chỉ giữ `StepBar` luồng chụp trên cùng & đi một chiều:**
   - Ngay khi vào luồng chụp ảnh (từ bước Cấu hình của `host` hoặc Phòng chờ của `member`), ẩn toàn bộ header `AppShell` (menu 3 app, avatar, toggle theme). Trên cùng chỉ hiển thị thanh `StepBar` của luồng chụp + nút **Rời phòng** rõ ràng (`POST /api/rooms/[roomId]/leave`).
   - Sau khi đã sang bước tiếp theo, **khóa không cho quay lại bước trước** (`StepBar` vô hiệu hóa các bước đã qua).
3. **Luồng `host`: Tạo phòng → Cấu hình → `Lobby` → Chụp → Kết thúc:**
   - **Bước 1 — Cấu hình phòng:** Chọn số người bắt buộc `x` (`1–4`), chọn `frame` trong bộ cố định `2, 3, 4, 6, 8` `slot` theo quy tắc `slot % x === 0` khi `x > 1` (`1` người chọn được tất cả), và chọn giới hạn số phiên (có giới hạn hoặc không giới hạn).
   - **Bước 2 — `Lobby` (tham khảo `wireframes-photobooth.html`):** Bố cục 3 cột trên laptop (Danh sách người & duyệt thành viên / Strip preview các `slot` + thông tin chia sẻ phòng gồm PIN, link mời và `RoomQrCode` đã sửa tương phản nền trắng/module đen để quét được / Trạng thái & cấu hình) + dock điều khiển cam/mic/đổi cam dưới cùng. `Host` duyệt Accept/Từ chối người chờ (từ chối gọi `POST /api/rooms/[roomId]/kick`), không accept quá `x` người. Chỉ mở nút **Bắt đầu chụp** khi có đủ đúng `x` người và tất cả đã bấm `Sẵn sàng`.
   - **Bước 3 — Chụp ảnh:** Cố định `số round = số slot`. Chụp xong 1 phiên tạo 1 `strip`: mỗi người tự chọn **Lưu để chỉnh sau** (lưu bản nháp vào Gallery) hoặc **Xóa / Bỏ qua** phía mình; `host` bấm **Chụp phiên tiếp** (nếu chưa chạm giới hạn phiên) hoặc **Kết thúc**.
   - **Bước 4 — Kết thúc:** Đóng luồng chụp, hiện lại `AppShell` với 3 app và mở sang **Thư viện ảnh** / **Chỉnh ảnh** để mỗi người tự chỉnh ảnh riêng.
4. **Luồng `member`: Vào phòng → Phòng chờ → `Lobby` → Chụp → Kết thúc:**
   - Sau `POST /api/rooms/join`, `member` vào màn **Phòng chờ** (kiểu Teams/Zoom): kiểm tra camera ngay, bật/tắt camera, bật/tắt micro, và đổi giữa cam trước/cam sau trên điện thoại trong lúc chờ `host` accept.
   - Sau khi được `host` accept qua `RoomBus`, chuyển vào `Lobby` bấm `Sẵn sàng` rồi chụp và kết thúc tương tự `host`.

## Key Assumptions to Validate

- [ ] Việc chọn cố định `x` người ở bước Cấu hình và bắt buộc đủ `x` người ở `Lobby` giúp đảm bảo quy tắc `slot % x === 0` mà không cần quay lại bước trước.
- [ ] Cơ chế phòng chờ UI qua `RoomBus` + `POST /api/rooms/[roomId]/kick` khi từ chối đáp ứng đủ luồng duyệt kiểu Teams trong phạm vi Gói 5.
- [ ] `RoomQrCode` với nền trắng cố định, module đen và quiet zone chuẩn quét được ổn định trên camera điện thoại ở cả Light/Dark mode.

## MVP Scope

- Sửa `/room` thành 1 thẻ Tạo phòng trên + chữ "hoặc" + 1 thẻ Vào phòng dưới; sửa `RoomQrCode` quét được thật.
- Ẩn header `AppShell` khi đang trong luồng chụp (`/room/[id]/lobby` và bước cấu hình), chỉ giữ `StepBar` trên cùng + nút `Rời phòng`; khóa điều hướng lùi về bước đã qua.
- Màn **Cấu hình phòng** cho `host` (chọn `x` người `1–4`, `frame` `2/3/4/6/8` lọc `slot % x === 0`, giới hạn số phiên).
- Màn **Phòng chờ** cho `member` có preview camera, bật/tắt cam, mic và đổi cam trước/cam sau trên điện thoại.
- Màn **`Lobby` 3 cột** theo `wireframes-photobooth.html` (hiển thị PIN/QR/link, duyệt thành viên, khóa đủ `x` người sẵn sàng mới chụp).
- Luồng chụp `round = số slot`, mỗi phiên tự chọn Lưu bản nháp vào Gallery hoặc Xóa, `host` chuyển phiên tiếp / Kết thúc để mở lại 3 app và chỉnh ảnh riêng.

## Not Doing (and Why)

- **Chỉnh ảnh chung realtime (`edit-shared-strip`)** — người dùng chốt bỏ chỉnh chung, mỗi người tự chỉnh ảnh riêng sau khi kết thúc.
- **Sửa DB/API Gói 4 cho hàng đợi `pending` ở `room_members`** — giữ nguyên Route Handler và migration Gói 4 để không chặn tiến độ Gói 5.
- **Cho phép quay lại bước trước trong luồng chụp** — người dùng chốt luồng đi một chiều để tránh lệch state giữa các thành viên.
