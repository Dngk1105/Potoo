# Port, plugin và FrameManifest

UI gọi port trong `core/contracts/` để dùng LiveKit, webcam, Auth và Storage. Chỉ `MediaSource` có bản mock. Auth, Storage,
database và LiveKit chạy thật trên máy dev bằng Docker.

## 1. Cái gì đi qua port

**Vấn đề:** viết mock cho mọi thứ thì tốn công, và mock không kiểm tra RLS. Một laptop không mở được 4 webcam cho 4 tab.

**Cách xử lý:** chỉ phần phụ thuộc LiveKit, webcam, Storage và Auth đi qua port. Đọc ghi database không qua port.

| Việc | Đi qua | Ghi chú |
|---|---|---|
| Đăng nhập, video call, event trong room, upload ảnh, camera | Port | Mục 2 |
| Đọc bảng | Hàm truy vấn trong từng module, dùng Supabase client kiểu `Db` của `core/db/` | RLS chạy thật ở local. Sai tên bảng, cột, hàm SQL thì `tsc` báo lỗi |
| Đọc và lưu strip | Hàm trong `modules/strip/data/`, gọi `/api/strips` | Gallery, studio, booth dùng chung |
| Lệnh của host, tạo session, lưu strip | Route Handler trong `app/api/` | Đổi state của room xong thì client gửi `ROOM_CHANGED` qua `RoomBus` |

## 2. Port

| Port | Hàm | Real | Mock |
|---|---|---|---|
| `AuthPort` | `currentUser`, `signIn`, `signOut`, `onChange` | Supabase Auth | Không có |
| `RoomPort` | `join`, `leave`, `wasReplaced`, `participants`, `onParticipantsChanged`, `remoteTracks`, `remoteAudioTracks`, `processedTracks`, `onRemoteTracksChanged`, `publishTrack` | LiveKit | Không có |
| `RoomBus` | `send`, `on` | Data packet reliable của LiveKit; `send(event, { lossy: true })` cho event được phép mất như `FX` | Không có |
| `StoragePort` | `upload`, `getUrl`, `remove`, `flushPending`, `dispose` | Supabase Storage | Không có |
| `MediaSource` | `getStream` | Webcam qua `getUserMedia` | Video `.mp4` chạy lặp |

**AuthPort**

- Người dùng chỉ đăng nhập bằng Google. `signIn` bằng email chỉ phục vụ 4 tài khoản mẫu trong seed, không hiện trên production.

**RoomPort, RoomBus**

- Hai port dùng chung một kết nối LiveKit. Kết nối nằm ở layout của room, nên đi qua lại lobby, gallery, studio không rớt call.
- `participants` trả cả participant attribute `role`. Worker vào room với identity `worker:{jobId}` không nằm trong danh sách này.
- `remoteTracks`, `remoteAudioTracks`, `processedTracks` trả snapshot. UI gắn media element bằng hàm của track, không tự dừng remote track.
- `processedTracks` trả video do worker xử lý; `participantIdentity` là người trong hình, không phải worker.
- `wasReplaced` trả `true` khi cùng user vào room từ máy khác. Máy cũ không tự kết nối lại.

**StoragePort**

- `upload` trả `uploaded` khi Storage xác nhận, hoặc `queued` khi shot đã lưu IndexedDB. Không lưu được cả hai thì trả lỗi.
- Chỉ shot của user đang đăng nhập được lưu chờ. Adapter gửi lại khi khởi tạo, khi user đổi và khi có mạng.
- Object trùng: client tải object về và so bytes. Trùng bytes thì coi như đã upload.
- Shot trong hàng đợi bị bỏ khi Storage từ chối hẳn (400, 403, 404) hoặc đã chờ quá 1 giờ. Đăng nhập hết hạn không tính là từ chối hẳn.

**MediaSource**

- Nơi gọi `getStream` giữ stream và dừng mọi track khi dùng xong.
- `MEDIA_ADAPTER=mock` dùng video mẫu thay webcam. Server đọc biến này rồi truyền sang client qua props.

## 3. Plugin

`core/contracts/` khai báo interface `Effect` và `StudioTool` cho phần mở rộng sau này. Filter, accessory và công cụ studio hiện
tại không đi qua hai interface này: filter và accessory là dữ liệu trong `StripDoc`, do `modules/strip` vẽ.

## 4. FrameManifest

**Vấn đề:** frame do user upload. Booth, studio và bước xuất strip phải hiểu frame giống nhau.

**Cách xử lý:** mỗi frame có một FrameManifest, lưu ở `assets.manifest`.

| Trường | Nghĩa |
|---|---|
| `version` | `1` |
| `width`, `height` | Kích thước canvas, đơn vị px |
| `overlay` | Đường dẫn Storage của PNG viền; vẽ đè lên shot, chỗ trống trong suốt |
| `slots` | Danh sách slot theo thứ tự: `x`, `y`, `width`, `height`, `radius` (bo góc), đơn vị px |

User upload frame: client tìm vùng trong suốt của PNG và sinh `slots`. Database kiểm tra lại manifest trước khi nhận.

## 5. Sửa contracts

`core/contracts/` là chỗ mọi gói dựa vào. Sửa contracts thì báo nhóm trước khi merge.
