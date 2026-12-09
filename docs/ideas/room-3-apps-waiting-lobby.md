# Tách 3 app, gộp form tạo phòng, phòng chờ duyệt và chỉnh ảnh riêng

## Problem Statement

Làm thế nào để đơn giản hóa luồng tạo/vào `room` thành một form duy nhất (tối đa 4 người), bổ sung phòng chờ duyệt kiểu Teams/Zoom và quy tắc `frame` `2, 3, 4, 6, 8`, đồng thời tách rõ 3 khu vực **Chụp ảnh**, **Thư viện ảnh**, **Chỉnh ảnh** mà vẫn giữ nguyên DB và Route Handler của Gói 4?

## Recommended Direction

Giữ nguyên toàn bộ DB và Route Handler Gói 4, triển khai toàn bộ thay đổi trên tầng giao diện và điều phối của Gói 5 (`modules/room/`, `core/ui/`, `app/room/`):

1. **Tách 3 app trên `AppShell`:** **Chụp ảnh** (`/room`), **Thư viện ảnh** (`/gallery`), **Chỉnh ảnh** (`/studio`). Khi user đã vào luồng chụp ảnh (`/room/[id]/lobby`), khóa điều hướng 2 app còn lại (`Thư viện ảnh`, `Chỉnh ảnh`) và cung cấp nút **Rời phòng** rõ ràng (`POST /api/rooms/[roomId]/leave`) để thoát luồng chụp và mở khóa lại.
2. **Gộp form tạo/vào phòng + sửa `RoomQrCode`:** Gộp 3 tab chế độ cũ ở `ArchiveLobbyHub` thành 1 form tạo phòng duy nhất (tối đa 4 người) và 1 form vào phòng (PIN 6 số, UUID `roomId`, hoặc link mời). Sửa `RoomQrCode` bảo đảm nền trắng, module đen tương phản cao và quiet zone chuẩn để quét được trên điện thoại.
3. **Phòng chờ duyệt (`Waiting Room`) & `Lobby`:**
   - Member vào room qua `POST /api/rooms/join` đứng ở màn **Phòng chờ** (kiểu Teams/Zoom) gửi yêu cầu qua `RoomBus`, chưa vào thẳng `lobby` và chưa bật cam cho tới khi `host` bấm **Accept**. Nếu `host` từ chối, gọi `POST /api/rooms/[roomId]/kick`.
   - `Host` thấy thông báo member chờ duyệt trong `lobby`, bấm **Accept** để member vào `lobby` kiểm tra camera/micro và bấm `READY`.
4. **Chọn `frame` & chụp theo `round`:**
   - Khi mọi người trong `lobby` đã sẵn sàng, `host` chọn `frame` trong bộ cố định `2, 3, 4, 6, 8` `slot` theo quy tắc: với `x` người (`1 <= x <= 4`), chỉ chọn được `frame` có `slot % x === 0` khi `x > 1` (1 người chọn được cả `2, 3, 4, 6, 8`).
   - Cố định số `round` chụp = số `slot` của `frame` đã chọn; `host` đồng bộ `frame` qua `RoomBus`.
5. **Kết thúc phiên & Chỉnh ảnh riêng:**
   - Chụp xong 1 phiên tạo thành 1 `strip`. Tại mỗi phiên, user chọn **Xóa luôn** hoặc **Lưu để chỉnh sau** (lưu `personal` `strip` / project nháp vào Gallery). Giới hạn số phiên trong 1 `room` cấu hình được qua biến cài đặt (giới hạn hoặc không giới hạn).
   - Bấm **Kết thúc** để đóng luồng chụp, mở khóa 3 app và chuyển sang **Thư viện ảnh** / **Chỉnh ảnh** để mỗi người tự chỉnh ảnh riêng (frame, filter, sticker/trang trí) rồi **Xuất ảnh** (có xác nhận nếu không lưu sửa tiếp) hoặc **Lưu để sửa**.

## Key Assumptions to Validate

- [ ] Cơ chế phòng chờ UI qua `RoomBus` + `POST /api/rooms/[roomId]/kick` khi từ chối đáp ứng đủ nhu cầu kiểm soát người lạ trong phạm vi Gói 5 mà không cần bảng `join_requests` ở Gói 4.
- [ ] Quy tắc `slot % x === 0` cho `x > 1` với tập `{2, 3, 4, 6, 8}` (`2 -> 2,4,6,8`; `3 -> 3,6`; `4 -> 4,8`; `1 -> tất cả`) trực quan và dễ hiểu trên UI chọn `frame`.
- [ ] Việc khóa 2 app còn lại khi đang trong `/room/[id]/lobby` kèm nút **Rời phòng** giúp người dùng không bấm nhầm mất kết nối LiveKit giữa chừng.

## MVP Scope

- Gộp `ArchiveLobbyHub` thành 1 form tạo phòng (tối đa 4 người) + 1 form vào phòng; sửa `RoomQrCode` quét được thật.
- Cập nhật `AppShell` phân 3 app (**Chụp ảnh**, **Thư viện ảnh**, **Chỉnh ảnh**) và khóa 2 app kia khi đang ở trong luồng chụp ảnh.
- Thêm màn **Phòng chờ** (Teams/Zoom style) cho member và bảng duyệt Accept/Từ chối cho `host` trong `lobby`.
- Cố định 5 preset `frame` (`2, 3, 4, 6, 8` `slot`), lọc theo `slot % x === 0` (`x > 1`), số `round = số slot`, cấu hình giới hạn số phiên trong `room`.
- Luồng sau khi chụp 1 phiên: chọn `Xóa luôn` hoặc `Lưu để chỉnh sau` trong Gallery; `Kết thúc` để mở khóa app và chỉnh ảnh riêng.

## Not Doing (and Why)

- **Chỉnh ảnh chung realtime (`edit-shared-strip`)** — người dùng chốt bỏ chỉnh chung, mỗi người tự chỉnh ảnh riêng sau khi kết thúc phiên chụp.
- **Sửa DB/API Gói 4 cho hàng đợi `pending` ở `room_members`** — giữ nguyên Route Handler và migration của Gói 4 để không chặn tiến độ Gói 5.
