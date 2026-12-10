# Đồng bộ và phân quyền ở Tab `02 Chụp ảnh` (`booth` trong `lobby`)

> Ý tưởng cũ, không còn khớp code từ 2026-12-10. Thiết kế hiện tại: `docs/architecture.md`.

## Problem Statement

Làm sao để Tab `02 Chụp ảnh` đồng bộ đúng luồng camera, trạng thái `READY`, `mode` của `room` và giữ quyền kiểm soát `slot` của `host` trên cả `mock` và `real` LiveKit?

## Recommended Direction

Chọn **Hướng A (Chuẩn `RoomPort` + LiveKit)**:

- Kết nối `roomPort.publishTrack(track)` và `roomPort.remoteTracks()` / `onRemoteTracksChanged()` để stream video thật giữa các người dùng khi chạy LiveKit (`REALTIME_ADAPTER=real` + `npm run livekit`).
- Đồng bộ trạng thái phụ trợ (`camEnabledByIdentity`, `readyByIdentity`, `roomMode`) qua `mock-room-store.ts` / `RoomBus` để chế độ `mock` chạy nhẹ, không truyền video giả qua `BroadcastChannel`, và hiển thị đúng trạng thái khi `member` vào sau.

## Key Assumptions to Validate

- [ ] Khi bật `npm run livekit` với `REALTIME_ADAPTER=real`, 2 tab thấy được `RemoteMediaTrack` của nhau.
- [ ] `member` vào `room` sau khi các `member` khác đã `READY` thấy ngay trạng thái `Đã READY`.
- [ ] `member` tắt camera không chiếm ô nào trên lưới chụp chung nhưng vẫn hiện trong danh sách thành viên.

## MVP Scope

1. Nối `publishTrack` và `remoteTracks` cho màn `booth`; đồng bộ `camEnabledByIdentity`.
2. Lọc lưới camera đối xứng theo **số người đang bật camera** (`host` bắt buộc bật cam; `member` tắt cam không chiếm ô trên lưới và không ghép vào `shot`/`strip`).
3. Lưu `readyByIdentity` trong `mock-room-store.ts` và tự phát lại `READY` khi `onParticipantsChanged` có thành viên mới vào.
4. Đồng bộ `roomMode` (`solo` | `couple` | `group`) từ dữ liệu `room` để tag hiển thị đúng `Chụp nhóm - member`.
5. Đưa thông báo lỗi camera/micro (`CameraPermissionGuide`) vào `Dialog` có nút đóng (`×` / `Đóng`), không render inline chiếm chỗ trang.
6. Bỏ hoàn toàn nút xóa từng `slot` bất kỳ ở mọi nơi; chỉ giữ cho `host` nút **Hoàn tác ảnh vừa chụp** (1 lần cho `shot` cuối) và nút **Chụp lại tất cả** (mở `Dialog` xác nhận trước khi xóa).

## Not Doing (and Why)

- Không truyền ảnh/video giả qua `BroadcastChannel` trong chế độ `mock` — tránh tốn CPU khi mở nhiều tab trên một máy; test video nhiều người dùng LiveKit local (`npm run livekit`).
