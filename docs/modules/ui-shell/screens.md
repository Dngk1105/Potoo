# Màn hình: `ui-shell`

<!-- Mỗi màn một mục. Thêm ảnh wireframe vào images/ cạnh file này nếu có. -->

## Đăng nhập

**Route:** `/login` · **Ai vào được:** khách chưa đăng nhập (user đã đăng nhập được `proxy.ts` chuyển về `/` hoặc tham số `next` hợp lệ)

**Mục đích:** xác thực user bằng Google OAuth hoặc email và mật khẩu qua `AuthPort`.

| Thành phần | Mô tả | Hiện khi |
|---|---|---|
| Cảnh báo callback lỗi | Hộp cảnh báo `role="alert"` khi OAuth callback trả về `?auth=error` | URL có `auth=error` |
| Nút `Đăng nhập với Google` | `Button` (`variant="outline"`, `size="lg"`) gọi OAuth qua `AuthPort` | Luôn hiện |
| Form email và mật khẩu | `Input` email, `Input` mật khẩu kèm nút hiện/ẩn mật khẩu (`44×44 px`), validate bằng `react-hook-form` + `zod` | Luôn hiện |
| Lỗi inline từng trường | Văn bản `text-destructive` (`role="alert"`) ngay dưới ô nhập sai | Trường không hợp lệ sau khi chạm hoặc submit |
| Nút `Đăng nhập` | `Button` (`variant="pill"`, `size="lg"`) khóa và hiện spinner khi đang gửi | Luôn hiện |
| Liên kết `Đăng ký ngay` | Chuyển sang `/register`, giữ nguyên tham số `next` hợp lệ nếu có | Luôn hiện |

### Sự kiện

| Khi | Gọi | Ghi chú |
|---|---|---|
| Bấm `Đăng nhập với Google` | `AuthPort.signIn({ method: "google", redirectTo })` | `redirectTo` trỏ về `/auth/callback` (kèm `?next=` nếu có); nhận `status: "redirect"` thì chuyển trình duyệt tới `url` |
| Submit form email | `AuthPort.signIn({ method: "email", email, password })` | Thành công: hiện `Toast` và chuyển tới `next` đã lọc hoặc `/` |
| Truy cập `/room/*`, `/gallery/*`, `/profile/*`, `/account/*` khi chưa đăng nhập | `proxy.ts` kiểm tra `getClaims()` | Chuyển hướng `307` về `/login?next=<path>` và giữ nguyên cookie đã làm mới |

### Trạng thái lỗi

| Tình huống | Màn hiện |
|---|---|
| Email trống, sai định dạng hoặc mật khẩu dưới 6 ký tự | Lỗi inline dưới ô nhập tương ứng, gán `aria-invalid="true"` |
| Sai thông tin đăng nhập, email chưa xác nhận hoặc lỗi server | `Toast` (`variant="destructive"`) kèm thông báo tiếng Việt |
| Mất mạng hoặc thiếu cấu hình Supabase | `Toast` (`variant="destructive"`) hướng dẫn kiểm tra mạng hoặc biến môi trường |

## Đăng ký

**Route:** `/register` · **Ai vào được:** khách chưa đăng nhập (user đã đăng nhập được `proxy.ts` chuyển về `/` hoặc tham số `next` hợp lệ)

**Mục đích:** tạo tài khoản mới bằng email và mật khẩu qua `AuthPort`, xử lý đủ hai trạng thái xác nhận email và đăng nhập ngay.

| Thành phần | Mô tả | Hiện khi |
|---|---|---|
| Form đăng ký | `Input` email, mật khẩu (tối thiểu 6 ký tự), xác nhận mật khẩu kèm nút hiện/ẩn (`44×44 px`), validate bằng `react-hook-form` + `zod` | Chưa gửi hoặc chưa cần xác nhận email |
| Lỗi inline từng trường | Văn bản `text-destructive` (`role="alert"`) khi email sai, mật khẩu ngắn hoặc xác nhận không khớp | Trường không hợp lệ sau khi chạm hoặc submit |
| Nút `Đăng ký` | `Button` (`variant="pill"`, `size="lg"`) khóa và hiện spinner khi đang gửi | Form đăng ký đang mở |
| Thẻ xác nhận email | Thông báo đã gửi liên kết kích hoạt tới email vừa đăng ký, nút quay về `/login` và nút đổi email khác | `AuthPort.signUp()` trả về `status: "confirmation-required"` |
| Liên kết `Đăng nhập` | Chuyển sang `/login`, giữ nguyên tham số `next` hợp lệ nếu có | Form đăng ký đang mở |

### Sự kiện

| Khi | Gọi | Ghi chú |
|---|---|---|
| Submit form đăng ký | `AuthPort.signUp({ email, password, redirectTo })` | `redirectTo` trỏ về `/auth/callback` (kèm `?next=` nếu có) |
| Nhận `status: "confirmation-required"` | Cập nhật state sang thẻ xác nhận email và hiện `Toast` | Không chuyển trang tự động |
| Nhận `status: "signed-in"` | Hiện `Toast` và điều hướng tới `next` đã lọc hoặc `/` | Gọi `router.push()` và `router.refresh()` |

### Trạng thái lỗi

| Tình huống | Màn hiện |
|---|---|
| Email không hợp lệ, mật khẩu dưới 6 ký tự hoặc xác nhận mật khẩu không khớp | Lỗi inline ngay dưới trường sai, gán `aria-invalid="true"` |
| Email đã tồn tại, quá giới hạn yêu cầu hoặc lỗi server | `Toast` (`variant="destructive"`) mô tả lỗi tiếng Việt |
| Mất mạng hoặc thiếu cấu hình Supabase | `Toast` (`variant="destructive"`) hướng dẫn kiểm tra mạng hoặc biến môi trường |

## Lobby và luồng chụp 3 bước

**Route:** `/room/[id]/lobby` (với `[id]` là UUID của `room`, không dùng mã PIN 6 số) · **Ai vào được:** user đã đăng nhập và là thành viên chưa bị kick của `room` (`proxy.ts` chặn khách về `/login?next=/room/[id]/lobby`; Server Component kiểm tra UUID, xác thực user, đọc `rooms`, `room_members`, `sessions` từ Supabase và lấy `role` trực tiếp từ `rooms.host_id === user.id`, không đọc `role` từ query string).

**Mục đích:** chạy giao diện `lobby` và khung `booth` 3 bước (`01 Chọn khung ảnh` → `02 Chụp ảnh` → `03 Tải về máy`) bằng adapter `real` mặc định (`createAdapterSelector` + `createRealAdapterFactories()`), gọi các Route Handler của Gói 4 và phân quyền `host`/`member` bằng `can()`. Không fallback về `mock` khi lỗi.

| Thành phần | Mô tả | Hiện khi |
|---|---|---|
| Thanh `StepBar` | Nút `← Trang chủ`, 3 bước `01 Chọn khung ảnh` → `02 Chụp ảnh` → `03 Tải về máy` (bước hiện tại nổi bật, 2 bước còn lại mờ đi), huy hiệu chế độ và vai trò | Luôn hiện |
| Ô `Mã phòng` + `[Copy]` | Hiển thị mã PIN 6 số của `room` dạng monospace và nút sao chép nhanh | Chế độ đôi (`couple`) hoặc nhóm (`group`) |
| Bước `01 Chọn khung ảnh` | `FolderTabs` một mục `Chọn khung ảnh` gộp cả 4 mẫu `frame` (`4 dọc`, `3 dọc`, `2×2`, `2 lớn`) vào một lưới; chỉ `host` (`canSelectFrame`) đổi được `frame` và đồng bộ realtime tới `member`; không bắt buộc bật camera và giữ nguyên trạng thái camera khi chuyển sang bước `02` | `step === "frame"` |
| `CameraPermissionDialog` / `CameraPermissionGuide` | Bọc `CameraPermissionGuide` trong popup `Dialog` có nút đóng (`×` / `Đóng`) và `Thử lại`, không render inline | `MediaSource` trả lỗi quyền, thiếu thiết bị hoặc thiết bị đang bận |
| Bước `02 Chụp ảnh` — cột trái | Danh sách đầy đủ tối đa 8 thành viên từ `RoomPort.participants()` có cuộn gọn cho cả `host` và `member` (identity, `role`, `READY`, trạng thái camera `Bật cam` / `Tắt cam`), nút `Báo READY`, nút `Khóa phòng` và `Kick` bọc trong `can({ action: "manage-room", ... })` | `step === "capture"` và chế độ đôi/nhóm hoặc từ 2 người trở lên |
| Bước `02 Chụp ảnh` — cột giữa | Lưới camera đối xứng (`1×1`, chẵn `1×2`/`2×2`/`2×3`/`2×4`, lẻ 3/5/7 `host` chiếm ô lớn nhất `row-span-2`) chỉ render `host` + `member` đang bật camera (`camEnabled` hoặc có `RemoteMediaTrack` từ `RoomPort.remoteTracks()`; `member` tắt camera không chiếm chỗ trên lưới và không ghép vào `shot`/`strip`), overlay `countdown`, nút `Chụp tự động` / `Chụp 1 lượt` (bắt buộc camera `host` bật), thanh `effect` (`Gốc`, `Trắng đen`, `Merge` mặc định tắt và chỉ `host` bật được khi không ở chế độ `solo` và có từ 2 người) | `step === "capture"` |
| Bước `02 Chụp ảnh` — cột phải | Preview `strip` realtime điền từng `shot` vào `slot` (khóa xóa từng `slot` riêng lẻ); các nút chỉ hiện cho `host`: `Hoàn tác ảnh vừa chụp` (undo đúng 1 `shot` gần nhất qua `canUndoLastShot`), `Chụp lại tất cả` (mở `Dialog` xác nhận trước khi xóa), và `Đổi Frame` (reset `READY` về `Chờ` qua `RoomBus`, quay lại bước `02` không kẹt state) | `step === "capture"` |
| Bước `03 Tải về máy` | Cột trái: preview `strip` thành phẩm; cột phải: lưới 4 mẫu `frame` (chỉ `host` đổi được, `member` chỉ xem) và các nút `Tải về`, `Chia sẻ`, `Chụp lại tất cả` (chỉ `host`, có `Dialog` xác nhận) | `step === "download"` |

### Sự kiện

| Khi | Gọi | Ghi chú |
|---|---|---|
| Vào màn `/room/[id]/lobby` | Server Component đọc `readAdapterConfig()`, `roomMode` từ `rooms.settings`, và `role` từ Supabase DB; client gọi `createAdapterSelector(adapterConfig, createRealAdapterFactories())` → `RoomPort.join({ roomId })` | `RoomPort.join` gọi `POST /api/rooms/{roomId}/livekit-token` lấy token + `role` theo DB, đăng ký `onParticipantsChanged`, `onRemoteTracksChanged`, lắng nghe `READY`, `START_SHOT`, `SHOT_UPLOADED`, `ROOM_CHANGED` trên `RoomBus`, và giữ đúng badge `<chế độ> - <role>` (như `Chụp nhóm - member`) |
| Thành viên mới vào sau | `RoomPort.onParticipantsChanged` + `detectNewlyJoinedParticipantIds()` | Khi phát hiện thành viên mới vào sau, phát lại `READY` từ `readyByIdentity` (và `camEnabledByIdentity`) để thành viên mới thấy ngay trạng thái `Đã READY` của những người đang có mặt |
| Bấm `Bật camera` / nhận remote track | `MediaSource.getStream({ video: { width: 640, height: 360, frameRate: 24 } })`, `RoomPort.publishTrack(track)` và `RoomPort.onRemoteTracksChanged` | Không bắt buộc bật camera ở bước `01`; bấm `Chụp ảnh →` giữ nguyên trạng thái bật/tắt camera hiện tại. Lỗi quyền camera mở popup `CameraPermissionDialog` |
| Bấm `Báo READY` / `Đã READY` | `RoomBus.send({ type: "READY", payload: { ready } })` | Cập nhật `readyByIdentity` và huy hiệu `READY` đồng bộ qua LiveKit; lỗi kết nối hoàn tác trạng thái và hiện `Toast` |
| Host bấm `Khóa phòng` | `PATCH /api/rooms/{roomId}` (`{ locked }`), rồi `RoomBus.send({ type: "ROOM_CHANGED" })` | Hai nút chỉ hiện khi `can({ action: "manage-room", userId, hostId })` trả `true`; lỗi HTTP `401`/`403`/`404`/`409`/`503` hiện `Toast` kèm mã trạng thái |
| Host bấm `Kick` | `POST /api/rooms/{roomId}/kick` (`{ userId }`), rồi `RoomBus.send({ type: "ROOM_CHANGED" })` | Lỗi HTTP `400`/`401`/`403`/`404`/`409`/`503` hiện `Toast` kèm mã trạng thái, không xóa giả khỏi UI |
| Host bấm `Chụp tự động` hoặc `Chụp 1 lượt` | Tạo/chọn `session` qua `PUT /api/rooms/{roomId}/shot-session`, rồi `RoomBus.send({ type: "START_SHOT", payload: { sessionId, requestId, round, delayMs: 3000 } })` | `requestId` dùng UUID chuẩn; `createRealRealtime` ký và xác minh `START_SHOT` qua server trước khi chạy countdown `3 → 2 → 1` |
| Bấm `Tải về`, `Chia sẻ`, `Chụp lại tất cả` | Vẽ `strip` ra canvas PNG tải về máy, chia sẻ hoặc copy link, hoặc mở `Dialog` xác nhận rồi xóa toàn bộ `shot` quay lại bước `02` | Hiện `Toast` xác nhận từng thao tác |

### Trạng thái lỗi

| Tình huống | Màn hiện |
|---|---|
| `[id]` trên URL không phải UUID hợp lệ (`400`) | `EmptyState` báo định dạng Room ID không hợp lệ kèm nút về `/room` |
| User chưa join `room` (`403`/`404`), bị kick (`403`), hoặc `room` đã `ended` | `EmptyState` thông báo lý do cụ thể và nút tham gia lại hoặc về `/room` |
| `POST /api/rooms/{roomId}/livekit-token` hoặc LiveKit trả lỗi `401`, `403`, `404`, `409`, `503` | `EmptyState` kèm mã HTTP status, mô tả lỗi và nút `Thử kết nối lại` / `Quay về sảnh phòng` |
| `MediaSource.getStream()` bị từ chối quyền, không thấy camera hoặc thiết bị đang bận | `CameraPermissionGuide` (`errorReason`: `denied`, `not-found`, `in-use`, `unknown`) kèm nút `Thử lại quyền camera` |
| Member mở màn `booth` hoặc `lobby` | Nút `Khóa phòng` và `Kick` không hiện; nút đổi `frame` và nút bắt đầu `START_SHOT` bị khóa kèm ghi chú chỉ `host` điều khiển |
| Chế độ `solo` hoặc `room` dưới 2 người | Tùy chọn `Merge (từ 2 người)` trong thanh `Hiệu ứng` bị vô hiệu hóa |

## Trang chủ giới thiệu

**Route:** `/` · **Ai vào được:** mọi người (khách và user đã đăng nhập).

**Mục đích:** giới thiệu ngắn gọn Phô tô bút, tóm tắt luồng 3 bước (`01 Chọn khung ảnh` → `02 Chụp ảnh` → `03 Tải về máy`) và điều hướng bằng 1 nút duy nhất tới `/room`.

## Sảnh tạo room và vào room

**Route:** `/room` · **Ai vào được:** user đã đăng nhập (`proxy.ts` bảo vệ `/room`; nút tạo `room` và nút vào `room` kiểm tra thêm qua `can()`).

**Mục đích:** cho phép user chọn chế độ chụp (`Chụp đơn`, `Chụp đôi`, `Chụp nhóm`), tạo `room` mới lấy mã PIN 6 số và UUID `roomId`, sao chép link mời (`/room?roomId=<uuid>`) hoặc mở mã QR, và nhập mã phòng có sẵn để tham gia `room`.

| Thành phần | Mô tả | Hiện khi |
|---|---|---|
| Tiêu đề `Phô tô bút` | Tiêu đề `font-display` phẳng tối giản kèm mô tả ngắn hướng dẫn chọn chế độ chụp | Luôn hiện |
| Khối `FolderTabs` 3 tab | 3 tab phẳng `Chụp đơn`, `Chụp đôi`, `Chụp nhóm` viền `border-border` trên nền trung tính | Luôn hiện |
| Tab `Chụp đơn` | Nút `Vào phòng chụp ngay` tạo `room` và đi thẳng vào `/room/[roomId]/lobby`, bên dưới là khối `hoặc vào phòng có sẵn` | Chọn tab `Chụp đơn` |
| Tab `Chụp đôi` | Ô `Nhập tên` + nút `Tạo phòng`; khi tạo xong hiện thẻ mã phòng (PIN 6 số) kèm nút `Copy`, `Copy link`, `QR` và `Vào phòng chọn khung ảnh` | Chọn tab `Chụp đôi` |
| Tab `Chụp nhóm` | Dòng chú thích `Tạo phòng tối đa 8 người`, ô `Nhập tên` + nút `Tạo phòng` (sinh mã phòng + `Copy` + `QR`) | Chọn tab `Chụp nhóm` |
| Form vào phòng có sẵn | Ô `Mã phòng` (nhận PIN 6 số, UUID `roomId` hoặc dán link mời) + nút `Vào` | `can({ action: "join-room", ... })` trả về `true` |
| Hộp chặn quyền | Thông báo và nút chuyển sang `/login?next=...` (hoặc lý do `room` khóa / bị kick) | `can()` trả về `false` |
| Hộp thoại mã QR (`Dialog`) | Hiển thị `RoomQrCode` (SVG sinh trực tiếp bằng semantic token), mã PIN 6 số, link mời `/room?roomId=<uuid>`, nút `Copy mã phòng` và `Copy link mời` | Bấm nút `QR` / `Mã QR` |
| Khung `room` đang mở (`StepBar`) | Thanh 3 bước tại bước `01 Chọn khung ảnh`, mã phòng hiện tại, nút `Copy`, `Mã QR`, `Vào phòng` và `Đổi phòng khác` | URL `/room` có tham số `roomId` |

### Sự kiện

| Khi | Gọi | Ghi chú |
|---|---|---|
| Bấm `Vào phòng chụp ngay` hoặc `Tạo phòng` | `createRoomAction()` → `POST /api/rooms` (body `{}`) | Nhận `{ roomId, pin }` trạng thái `201`; không fallback sang mock khi lỗi |
| Submit form `Mã phòng` (`Vào`) hoặc bấm `Vào phòng` từ link mời | `joinRoomAction()` → `POST /api/rooms/join` (body `{ pin }` hoặc `{ roomId }`) | Chuẩn hóa khoảng trắng/gạch nối và tách tự động `?roomId=` / `?pin=` từ link dán vào; thành công chuyển tới `/room/[roomId]/lobby?mode=...&step=frame` (không truyền `pin` làm `[id]`, không truyền `role`) |
| Bấm `Copy`, `Copy mã phòng` hoặc `Copy link mời` | `navigator.clipboard.writeText()` (fallback `textarea`) | Hiện `Toast` (`variant="accent"`) xác nhận đã sao chép |
| Bấm `QR` / `Mã QR` | Mở `Dialog` hiển thị `RoomQrCode` cho URL `${origin}/room?roomId=${roomId}` | Quét QR đưa thẳng tới `/room?roomId=<uuid>` |

### Trạng thái lỗi

| Tình huống | Màn hiện |
|---|---|
| Mã phòng trống hoặc không đúng 6 chữ số / UUID / link mời | Lỗi inline dưới ô `Mã phòng` (`aria-invalid="true"`) và `Toast` (`variant="destructive"`) |
| `POST /api/rooms` hoặc `POST /api/rooms/join` trả `400`, `401`, `403`, `404`, `409`, `500`, `503` | Lỗi inline và `Toast` (`variant="destructive"`) kèm mã HTTP status và lý do cụ thể; không fallback về mock |
