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

## Khung điều hướng 3 app và khóa khi đang chụp

**Component:** `AppShell` (`core/ui/app-shell.tsx`) · **Ai thấy:** toàn bộ route trong `app/layout.tsx`.

**Mục đích:** phân tách 3 khu vực **Chụp ảnh** (`/room`), **Thư viện ảnh** (`/gallery`), **Chỉnh ảnh** (`/studio`) và khóa chuyển mục khi user đang ở trong luồng chụp (`/room/[id]/lobby`).

| Thành phần | Mô tả | Hiện khi |
|---|---|---|
| Thanh điều hướng 3 app | 3 mục `Chụp ảnh` (`/room`), `Thư viện ảnh` (`/gallery`), `Chỉnh ảnh` (`/studio`) trên desktop header và mobile drawer | Luôn hiện |
| Trạng thái khóa điều hướng | Nút `Thư viện ảnh` và `Chỉnh ảnh` chuyển thành `<button disabled aria-disabled="true">` kèm biểu tượng khóa và thanh thông báo `app-shell-lock-notice` | Route là `/room/[id]/lobby` và phiên chụp đang hoạt động |
| Nút `Rời phòng` | Nút đỏ trên header và mobile drawer gọi `POST /api/rooms/[roomId]/leave` (fallback `POST /api/rooms/[roomId]/end` nếu `host` còn `member` và gặp `409`), ngắt LiveKit, tắt camera và mở khóa điều hướng | Phiên chụp đang hoạt động |

## Lobby, màn chờ duyệt và luồng chụp 4 bước

**Route:** `/room/[id]/lobby` (với `[id]` là UUID của `room`, không dùng mã PIN 6 số) · **Ai vào được:** user đã đăng nhập và là thành viên chưa bị kick của `room` (`proxy.ts` chặn khách về `/login?next=/room/[id]/lobby`; Server Component kiểm tra UUID, xác thực user, đọc `rooms`, `room_members`, `sessions` từ Supabase và lấy `role` trực tiếp từ `rooms.host_id === user.id`, không đọc `role` từ query string).

**Mục đích:** chạy màn chờ duyệt kiểu Teams/Zoom cho `member` và luồng 4 bước (`01 Lobby` → `02 Chọn khung ảnh` → `03 Chụp ảnh` → `04 Kết quả phiên`) cho tối đa 4 người bằng adapter `real` mặc định (`createAdapterSelector` + `createRealAdapterFactories()`), đồng bộ trạng thái qua `rooms.settings` (`PATCH /api/rooms/{roomId}` + `ROOM_CHANGED`) và phân quyền `host`/`member` bằng `can()`. Không sửa DB hay Route Handler Gói 4 và không fallback về `mock` khi lỗi.

| Thành phần | Mô tả | Hiện khi |
|---|---|---|
| Màn chờ duyệt (`WaitingRoomScreen`) | Thông báo `Đang chờ host duyệt vào phòng`, hiển thị mã `room`, giữ camera tắt và khóa truy cập `lobby` kèm nút `Rời phòng` | `member` chưa có trong `rooms.settings.admittedIdentities` |
| Thanh `StepBar` | Nút `Rời phòng`, 4 bước `01 Lobby` → `02 Chọn khung ảnh` → `03 Chụp ảnh` → `04 Kết quả phiên`, ô `Mã phòng` + `[Copy]` và huy hiệu `<số người>/4 người · <role>` | Đã được duyệt vào `lobby` |
| Bước `01 Lobby` (`LobbyStep`) | Khu duyệt thành viên đang chờ (chỉ `host`: nút `Accept` ghi `admittedIdentities` + `ROOM_CHANGED`, nút `Từ chối` gọi `POST /api/rooms/[roomId]/kick`), danh sách thành viên trong `lobby` (tối đa 4), kiểm tra camera/micro + Camera giả lập (Test) + nút `READY`, cấu hình giới hạn số `session` (`Không giới hạn` / `1` / `2` / `3` / `5`), hộp thoại mã QR và nút `Chọn khung ảnh` (chỉ `host`) | `step === "lobby"` |
| Bước `02 Chọn khung ảnh` (`LobbyFrameStep`) | 5 mẫu `frame` cố định có số `slot` là `2, 3, 4, 6, 8` (`slots-2`, `slots-3`, `slots-4`, `slots-6`, `slots-8`); với `x` người trong `lobby` (`1 <= x <= 4`), `x === 1` chọn được cả 5 mẫu, `x > 1` chỉ cho `host` chọn mẫu thỏa `slot % x === 0` (`2 -> 2,4,6,8`; `3 -> 3,6`; `4 -> 4,8`); cố định số `round` chụp bằng số `slot` của `frame` và đồng bộ `flowStep` sang máy `member` | `step === "frame"` |
| `CameraPermissionDialog` / `CameraPermissionGuide` | Bọc `CameraPermissionGuide` trong popup `Dialog` có nút đóng (`×` / `Đóng`), `Thử lại` và `Dùng Camera giả lập (Test)` (ngoài `production`) | `MediaSource` trả lỗi quyền, thiếu thiết bị hoặc thiết bị đang bận |
| Bước `03 Chụp ảnh` (`BoothCaptureStep`) | Cột trái: danh sách tối đa 4 thành viên đã vào `lobby` (`role`, `READY`, `Bật cam` / `Tắt cam`, nút `Khóa phòng` và `Kick` theo `can()`); cột giữa: lưới camera đối xứng `1×1`, `1×2`, `odd-3`, `2×2` chỉ render `host` + `member` bật cam, banner duyệt nhanh nếu có `member` mới vào chờ, `countdown`, tiến độ `Round k/N`, nút `Chụp tự động` / `Chụp 1 lượt`, thanh `effect` (`Gốc`, `Trắng đen`, `Merge`); cột phải: preview `strip` realtime, `Hoàn tác ảnh vừa chụp`, `Chụp lại tất cả` (`Dialog` xác nhận), `Đổi Frame` | `step === "capture"` |
| Bước `04 Kết quả phiên` (`StripResultStep`) | Preview `strip` thành phẩm của 1 `session`, lựa chọn cá nhân `Lưu để chỉnh sau` (lưu bản nháp về `gallery`) hoặc `Xóa luôn` (`Dialog` xác nhận), nút `Chụp phiên tiếp theo` (chỉ `host`, khóa khi chạm giới hạn `maxSessions`) và nút `Kết thúc` (đóng luồng chụp, mở khóa 3 app trên `AppShell` và chuyển sang `/gallery` hoặc `/studio`) | `step === "result"` |

### Sự kiện

| Khi | Gọi | Ghi chú |
|---|---|---|
| Vào màn `/room/[id]/lobby` | Server Component đọc `readAdapterConfig()`, `rooms.settings`, `role` từ Supabase DB; client gọi `createAdapterSelector(adapterConfig, createRealAdapterFactories())` → `RoomPort.join({ roomId })` và khóa điều hướng qua `useRoomNavigationLock()` | `member` chưa có trong `admittedIdentities` đứng ở `WaitingRoomScreen`, không bật camera |
| Host bấm `Accept` hoặc `Từ chối` | `Accept`: `PATCH /api/rooms/{roomId}` cập nhật `admittedIdentities` + `RoomBus.send({ type: "ROOM_CHANGED" })`; `Từ chối`: `POST /api/rooms/{roomId}/kick` + `ROOM_CHANGED` | Giới hạn tối đa 4 người vào `lobby`; `member` được duyệt tự chuyển vào `LobbyStep` |
| Host đổi bước hoặc chọn `frame` | `PATCH /api/rooms/{roomId}` (`flowStep`, `framePresetId`, `maxSessions`, `completedSessions`) + `RoomBus.send({ type: "ROOM_CHANGED" })` | Chỉ cho chọn `frame` thỏa `slot % x === 0` khi `x > 1`; số `round` chụp bằng số `slot` |
| Bấm `Bật camera` / nhận remote track | `MediaSource.getStream({ video: { width: 640, height: 360, frameRate: 24 } })`, `RoomPort.publishTrack(track)` và `RoomPort.onRemoteTracksChanged` | Bị chặn khi `member` đang ở màn chờ duyệt; lỗi quyền mở `CameraPermissionDialog` |
| Host bấm `Chụp tự động` hoặc `Chụp 1 lượt` | Tạo/chọn `session` qua `PUT /api/rooms/{roomId}/shot-session`, rồi `RoomBus.send({ type: "START_SHOT", payload: { sessionId, requestId, round, delayMs: 3000 } })` | `requestId` dùng UUID chuẩn; chạy `countdown` 3 s cho mỗi `round` |
| User bấm `Lưu để chỉnh sau`, `Xóa luôn` hoặc `Kết thúc` | `createPersonalStripDraft()` lưu bản nháp vào `gallery`; `Kết thúc` gọi `POST /api/rooms/[roomId]/leave` (fallback `end` nếu `host` gặp `409`), mở khóa `AppShell` và chuyển tới `/gallery` hoặc `/studio` | Không có chỉnh chung realtime; mỗi người tự chỉnh bản `strip` riêng |

### Trạng thái lỗi

| Tình huống | Màn hiện |
|---|---|
| `[id]` trên URL không phải UUID hợp lệ (`400`) | `EmptyState` báo định dạng Room ID không hợp lệ kèm nút về `/room` |
| User chưa join `room` (`403`/`404`), bị từ chối/kick (`403`), hoặc `room` đã `ended` | `EmptyState` mở khóa `AppShell`, báo lý do và hiện nút về `/room` hoặc `/gallery` |
| `POST /api/rooms/{roomId}/livekit-token` hoặc LiveKit trả lỗi `401`, `403`, `404`, `409`, `503` | `EmptyState` kèm mã HTTP status và nút `Thử kết nối lại` / `Quay về sảnh phòng` |
| `MediaSource.getStream()` bị từ chối quyền, không thấy camera hoặc thiết bị đang bận | `CameraPermissionDialog` bọc `CameraPermissionGuide` (`denied`, `not-found`, `in-use`, `unknown`) kèm nút `Thử lại` |
| Đã đạt giới hạn `maxSessions` của `room` | Nút `Chụp phiên tiếp theo` bị khóa (`disabled`) kèm ghi chú số `session` đã hoàn thành |

## Trang chủ giới thiệu

**Route:** `/` · **Ai vào được:** mọi người (khách và user đã đăng nhập).

**Mục đích:** giới thiệu Phô tô bút (tối đa 4 người), tóm tắt luồng chụp và điều hướng bằng 1 nút duy nhất tới `/room`.

## Sảnh tạo room và vào room

**Route:** `/room` · **Ai vào được:** user đã đăng nhập (`proxy.ts` bảo vệ `/room`; nút tạo và vào `room` kiểm tra thêm qua `can()`).

**Mục đích:** cung cấp 1 form tạo `room` duy nhất (tối đa 4 người, cấu hình giới hạn số `session`) và 1 form vào `room` (PIN 6 số, UUID `roomId`, hoặc dán link mời), kèm mã QR tương phản cao quét được trên điện thoại.

| Thành phần | Mô tả | Hiện khi |
|---|---|---|
| Form tạo `room` duy nhất | Huy hiệu `Tối đa 4 người`, ô `Tên hiển thị` (tuỳ chọn), bộ chọn `Giới hạn số phiên chụp` (`Không giới hạn` / `1` / `2` / `3` / `5` phiên) và nút `Tạo phòng` | `can({ action: "create-room", ... })` trả về `true` |
| Thẻ mã phòng sau khi tạo | Mã PIN 6 số, nút `Copy`, `Copy link`, `QR` và nút `Vào lobby chụp ảnh` | Đã tạo `room` thành công |
| Form vào `room` có sẵn | Ô `Mã phòng` (nhận PIN 6 số, UUID `roomId` hoặc link mời) và nút `Vào phòng` | `can({ action: "join-room", ... })` trả về `true` |
| Hộp chặn quyền | Thông báo và nút chuyển sang `/login?next=...` (hoặc lý do `room` khóa / bị kick) | `can()` trả về `false` |
| Hộp thoại mã QR (`Dialog`) | `RoomQrCode` dùng nền trắng cố định (`bg-qr-surface` = `#ffffff`), module đen (`text-qr-ink` = `#000000`), quiet zone tối thiểu 4 module trên cả Light/Dark mode, mã PIN 6 số và link mời `/room?roomId=<uuid>` | Bấm nút `QR` / `Mã QR` |
| Khung `room` từ link mời | Thanh `StepBar`, mã `room`, nút `Copy`, `Mã QR`, `Vào phòng` và `Đổi phòng khác` | URL `/room` có tham số `roomId` |

### Sự kiện

| Khi | Gọi | Ghi chú |
|---|---|---|
| Submit form tạo `room` | `createRoomAction()` → `POST /api/rooms` (`{}`), tiếp theo best-effort `PATCH /api/rooms/{roomId}` lưu `maxSessions` và `admittedIdentities` | Nhận `{ roomId, pin }` trạng thái `201`; không fallback sang mock khi lỗi |
| Submit form `Mã phòng` hoặc bấm `Vào phòng` từ link mời | `joinRoomAction()` → `POST /api/rooms/join` (`{ pin }` hoặc `{ roomId }`) | Chuyển tới `/room/[roomId]/lobby?step=lobby` (vào màn chờ duyệt đối với `member`) |
| Bấm `Copy`, `Copy mã phòng` hoặc `Copy link mời` | `navigator.clipboard.writeText()` (fallback `textarea`) | Hiện `Toast` (`variant="accent"`) |
| Bấm `QR` / `Mã QR` | Mở `Dialog` hiển thị `RoomQrCode` chuẩn ISO/IEC 18004 cho `${origin}/room?roomId=${roomId}` | Quét QR đưa tới `/room?roomId=<uuid>` |

### Trạng thái lỗi

| Tình huống | Màn hiện |
|---|---|
| Mã phòng trống hoặc không đúng 6 chữ số / UUID / link mời | Lỗi inline dưới ô `Mã phòng` (`aria-invalid="true"`) và `Toast` (`variant="destructive"`) |
| `POST /api/rooms` hoặc `POST /api/rooms/join` trả `400`, `401`, `403`, `404`, `409`, `500`, `503` | Lỗi inline và `Toast` (`variant="destructive"`) kèm mã HTTP status; không fallback về mock |

## Thư viện ảnh và Chỉnh ảnh riêng

**Route:** `/gallery` (`Thư viện ảnh`) và `/studio` (`Chỉnh ảnh`) · **Ai vào được:** user đã đăng nhập (`proxy.ts` bảo vệ cả `/gallery` và `/studio`).

**Mục đích:** hiển thị danh sách bản nháp `strip` cá nhân đã lưu sau khi chụp và cho phép mỗi người tự chỉnh sửa riêng (frame, filter, sticker, chú thích) mà không chỉnh chung realtime.

| Thành phần | Mô tả | Hiện khi |
|---|---|---|
| Danh sách bản nháp (`/gallery`) | Lưới thẻ `strip` cá nhân (`frameLabel`, `slotCount`, preview các `shot`, nút `Chỉnh ảnh` trỏ `/studio?stripId=<id>` và nút xóa kèm `Dialog` xác nhận) hoặc `EmptyState` dẫn về `/room` | Truy cập `/gallery` |
| Trình chỉnh sửa cá nhân (`/studio`) | Preview `strip` realtime, bảng chọn tông nền `frame` (`Sáng` / `Trung tính` / `Tối`), bộ lọc `filter` (`Gốc` / `Trắng đen` / `Film ấm` / `Film lạnh`), danh sách `sticker` và ô nhập chú thích | Truy cập `/studio` khi có ít nhất 1 bản nháp |
| Hai nút đầu ra (`/studio`) | `Lưu để sửa` (cập nhật `canvasJson` bản nháp vào `gallery`) và `Xuất ảnh` (mở `Dialog` xác nhận không lưu lại thay đổi để chỉnh sửa sau rồi tải tệp PNG) | Đang mở bản nháp trong `/studio` |
