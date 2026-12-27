# Sửa lỗi stream LiveKit và chia `slot` màn chụp `booth`

> Ý tưởng cũ, không còn khớp code từ 2026-12-10. Thiết kế hiện tại: `docs/architecture.md`.

## Problem Statement

Làm sao để sửa lỗi stream video LiveKit và ổn định cơ chế chia `slot` trên màn chụp `booth` để mọi `member` bật camera đều thấy đúng luồng video và `slot` của nhau (cả khi test nhiều thiết bị lẫn test nhiều tab trên cùng 1 máy)?

## Recommended Direction

Chọn **Hướng 2 (Sửa chuẩn LiveKit track lifecycle + Virtual Cam khi test 1 máy)**:

- Sửa triệt để luồng publish/subscribe và gắn video trong `core/adapters/real/realtime.ts`, `modules/room/room-lobby-flow.tsx` và `modules/room/booth-step.tsx`: lọc đúng video track, bắt đủ sự kiện LiveKit (`TrackPublished`, `TrackUnpublished`, `TrackMuted`, `TrackUnmuted`), gỡ/dọn publication cũ khi tắt camera, giữ `RemoteParticipantVideo` ổn định theo `trackId`, và tự publish lại khi `join()` xong hoặc `Reconnected`.
- Bổ sung chế độ **Camera giả lập (Test)** dùng `<canvas>.captureStream(15)` tạo `MediaStreamTrack` thật và gọi `publishTrack` qua LiveKit khi test nhiều tab trên 1 máy (webcam vật lý bị lock hoặc muốn test nhanh nhiều `slot`).
- Giữ nguyên luật: `member` tắt camera không chiếm `slot` nào trên lưới; `core/contracts/` giữ nguyên không sửa để tránh ảnh hưởng gói khác.

## Key Assumptions to Validate

- [ ] Khi `host` và nhiều `member` bật camera (thật hoặc giả lập), mọi tab đều thấy đủ `slot` đối xứng và video stream của nhau qua LiveKit.
- [ ] Tắt camera rồi bật lại không bị kẹt publication cũ hoặc mất `remoteTracks` ở các tab khác.
- [ ] Khi dùng Camera giả lập (Test), `captureCompositeShot` chụp được khung hình từ `<video>` của cả `host` và các `member` để ghép `shot`/`strip`.

## MVP Scope

1. Cập nhật `core/adapters/real/realtime.ts`: lọc `publication.kind === Track.Kind.Video` trong `remoteTracks()`, lắng nghe thêm `TrackPublished`, `TrackUnpublished`, `TrackMuted`, `TrackUnmuted`, `LocalTrackPublished`, `LocalTrackUnpublished`.
2. Cập nhật `modules/room/room-lobby-flow.tsx`:
   - Khi `stopCamera()` chạy ở chế độ `real`, dừng track local và gỡ track khỏi LiveKit `localParticipant` (hoặc reset sạch publication mà không cần sửa `core/contracts/` nếu xử lý qua adapter/helper, hoặc kiểm tra cách gỡ an toàn).
   - Đảm bảo `publishTrack` chạy lại khi `join()` xong hoặc `Reconnected` nếu camera đang bật.
   - Bổ sung action bật **Camera giả lập (Test)** dùng `<canvas>.captureStream(15)` (chỉ hiện trong dev/test hoặc khi gặp lỗi camera `in-use`/`not-found` ở môi trường dev) để tạo `MediaStream` và `publishTrack` qua LiveKit như webcam thật.
3. Cập nhật `modules/room/booth-step.tsx`: ổn định `RemoteParticipantVideo` theo `track.trackId` (tránh `detach`/`attach` liên tục khi `syncRemoteTracks()` trả về wrapper object mới) và gọi `play()` an toàn.

## Not Doing (and Why)

- Không thay đổi `core/contracts/` (`RoomPort`, `RoomBus`) — thuộc phạm vi dùng chung cả nhóm, tránh xung đột với các gói khác.
- Không bỏ luật `member` tắt cam chiếm 0 `slot` — giữ đúng quyết định đã chốt trong `docs/ideas/booth-tab02-sync.md`.
- Không tự ý bật camera giả lập ở `production` khi user thật bị chặn quyền camera — user thật vẫn cần thấy `CameraPermissionGuide` để cấp quyền đúng.
