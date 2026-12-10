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

## Khung điều hướng 3 app và ẩn `AppShell` khi đang chụp

**Component:** `AppShell` (`core/ui/app-shell.tsx`) · **Ai thấy:** toàn bộ route trong `app/layout.tsx`.

**Mục đích:** phân tách 3 khu vực **Chụp ảnh** (`/room`), **Thư viện ảnh** (`/gallery`), **Chỉnh ảnh** (`/studio`); ẩn toàn bộ header và footer `AppShell` khi user đang ở trong luồng chụp (`/room/[id]/lobby`) để nhường chỗ cho `StepBar` cố định trên cùng.

| Thành phần | Mô tả | Hiện khi |
|---|---|---|
| Thanh điều hướng 3 app | 3 mục `Chụp ảnh` (`/room`), `Thư viện ảnh` (`/gallery`), `Chỉnh ảnh` (`/studio`) trên desktop header, mobile drawer và footer kèm `ThemeToggle` và menu tài khoản | Ngoài luồng chụp hoặc khi `captureLocked === false` (`RoomNavigationUnlock`, đã rời/kết thúc `room`) |
| Ẩn khung `AppShell` (`data-shell-chrome="hidden"`) | Ẩn hoàn toàn header (menu 3 app, avatar, `ThemeToggle`) và footer khi route khớp `/room/[id]/lobby` và phiên chụp đang chạy | Đang trong luồng chụp (`/room/[id]/lobby`: Cấu hình, Phòng chờ, `lobby`, `booth`, Kết thúc) |
| Mở lại `AppShell` | Nút `Rời phòng` hoặc `Kết thúc` gọi `POST /api/rooms/[roomId]/leave` (fallback `POST /api/rooms/[roomId]/end` nếu `host` gặp `409`), ngắt LiveKit, tắt camera và đặt `setLockConfig({ locked: false })` | User rời `room`, kết thúc buổi chụp hoặc gặp trang lỗi `400`/`403`/`404`/`503` |

## Luồng chụp 1 chiều: Cấu hình, Phòng chờ, `Lobby` gọn 2 thẻ, `Booth` và Kết thúc

**Route:** `/room/[id]/lobby` (`[id]` là UUID của `room`, không dùng mã PIN 6 số) · **Ai vào được:** user đã đăng nhập và là thành viên chưa bị kick của `room` (`proxy.ts` chặn khách về `/login?next=/room/[id]/lobby`; Server Component kiểm tra UUID, xác thực user, đọc `rooms`, `room_members`, `sessions` từ Supabase và lấy `role` trực tiếp từ `rooms.host_id === user.id`, không đọc `role` từ query string).

**Mục đích:** chạy luồng chụp 1 chiều (`Tạo phòng → 01 Cấu hình → 02 Lobby → 03 Chụp ảnh → 04 Kết thúc` cho `host`; `Vào phòng → 01 Phòng chờ → 02 Lobby → 03 Chụp ảnh → 04 Kết thúc` cho `member`) bằng adapter `real` mặc định (`createAdapterSelector` + `createRealAdapterFactories()`), đồng bộ cấu hình `x` người (`targetParticipantCount`), `configLocked`, `framePresetId`, `maxSessions`, `admittedIdentities` và `flowStep` qua `rooms.settings` (`PATCH /api/rooms/{roomId}` + `ROOM_CHANGED`) và phân quyền bằng `can()`. Luồng `/room/*` chỉ dùng camera thật, không hiển thị nút hay badge test hệ thống (giữ `/dev/*` làm sandbox riêng). Không sửa DB, migration hay Route Handler Gói 4.

| Thành phần | Mô tả | Hiện khi |
|---|---|---|
| Thanh `StepBar` cố định 1 chiều (`sticky`, `oneWay`) | Nằm cố định trên cùng thay header `AppShell`; hiện tiến trình 4 bước cho `host` (`01 Cấu hình → 02 Lobby → 03 Chụp ảnh → 04 Kết thúc`) hoặc `member` (`01 Phòng chờ → 02 Lobby → 03 Chụp ảnh → 04 Kết thúc`), nút `Rời phòng` (`variant="destructive"`) và mã `room` (ẩn ở bước Cấu hình và bước Chụp ảnh); mọi bước đã qua đều khóa (`disabled`, `data-locked="true"`) không quay lại được | Đang hoạt động trong `/room/[id]/lobby` |
| Bước `01 Cấu hình` (`RoomConfigStep`) | Chỉ dành cho `host`, chưa hiện khối chia sẻ PIN/QR: chọn số người bắt buộc `x` (`1–4`), chọn `frame` trong bộ cố định `2, 3, 4, 6, 8` `slot` lọc `slot % x === 0` khi `x > 1` (`1` người chọn được cả 5), chọn giới hạn `session` (`Không giới hạn` hoặc `Giới hạn N phiên`, kèm ô nhập `1–20`) và bấm `Xác nhận cấu hình & Mở Lobby` để khóa cấu hình | `host` ở `step === "config"` |
| Bước `01 Phòng chờ` (`WaitingRoomScreen`) | Màn chờ kiểu Teams/Zoom cho `member`: xem trước camera cục bộ ngay, bật/tắt camera, bật/tắt micro, đổi camera trước/sau trên điện thoại (`facingMode: "user" \| "environment"`, fallback an toàn trên thiết bị 1 camera), giữ video ở chế độ preview cục bộ tới khi được `host` bấm `Accept`, kèm nút `Rời phòng` | `member` chưa có trong `rooms.settings.admittedIdentities` |
| Bước `02 Lobby` (`LobbyStep`, theo `#scr-lobby-d`) | Appbar trên cùng hiển thị tên `room`, tóm tắt cấu hình (`x` người, `frame`, số phiên), badge PIN và **nút chia sẻ link/mã phòng nhanh** (copy nhanh link/PIN và có nút mở `<Dialog>` `RoomQrCode`). Thân màn hình chia 3 cột gọn: cột trái `Mọi người` (danh sách `admitted`, `slot` được gán + hàng chờ duyệt `Accept`/`Từ chối`); cột giữa `Strip xem trước` từng `slot` kèm camera preview của người được gán và điều khiển `host` chọn/đổi người cho từng `slot` (mặc định chia vòng tròn `A, B -> A, B, A, B`); cột phải nút `Sẵn sàng`/`Chờ` và `Bắt đầu chụp` (`host`). Dưới đáy là `lobby-media-dock` (`Bật/Tắt camera`, `Micro`, `Đổi cam trước/sau`) | `step === "lobby"` |
| `CameraPermissionDialog` / `CameraPermissionGuide` | Bọc `CameraPermissionGuide` trong popup `Dialog` có nút đóng (`×` / `Đóng`) và `Thử lại` | `MediaSource` trả lỗi quyền, thiếu thiết bị hoặc thiết bị đang bận |
| Bước `03 Chụp ảnh` (`BoothCaptureStep`) | Tập trung vào khung camera, countdown, nút chụp và `StripPreview`: bỏ nút `Đổi Frame`, ẩn mã phòng trên `StepBar`, cố định `round = số slot`; thanh công cụ gọn phía trên có 2 nút mở `<Dialog>`: `Thành viên (x)` (`BoothMembersDialogBody` xem trạng thái `READY`, khóa phòng, `Kick`) và `Hiệu ứng` (`BoothEffectsDialogBody` chọn `Gốc`, `Trắng đen`, `Merge`). Lưới camera hiện tất cả mọi người ngang nhau nhưng **viền sáng + badge người đang đến lượt** (`Round k/N · Tên · Slot k`); khi hết `countdown` 3 s, **chỉ chụp frame video của đúng người được gán vào `slot k`** vào `slot[k-1]` (không chia ô trong 1 `slot`); kèm nút đổi cam trước/sau, `Chụp tự động` / `Chụp 1 lượt`, `Hoàn tác ảnh vừa chụp` và `Chụp lại tất cả` (`Dialog` xác nhận) | `step === "capture"` |
| Bước `04 Kết thúc` (`StripResultStep`) | Preview `strip` thành phẩm của 1 `session`; mỗi người tự chọn `Lưu để chỉnh sau` (lưu nháp về `gallery`) hoặc `Xóa / Bỏ qua` (`Dialog` xác nhận); `host` bấm `Chụp phiên tiếp` (khóa khi chạm giới hạn `maxSessions` hoặc khi `roomEndedByHost`, đi thẳng vào `capture` giữ nguyên cấu hình khóa) hoặc `Kết thúc` (mở `Dialog` cảnh báo xác nhận `Lưu & Kết thúc` / `Kết thúc không lưu` nếu chưa lưu, rồi đóng luồng chụp, hiện lại `AppShell` với 3 app và chuyển sang `/gallery` hoặc `/studio`). Nếu `host` kết thúc `room` trong lúc `member` đang xem kết quả phiên (còn `shot`), `StripResultStep` giữ nguyên với thông báo nhẹ (`roomEndedByHost`) để `member` lưu hoặc bỏ qua trước khi thoát | `step === "result"` |

### Sự kiện

| Khi | Gọi | Ghi chú |
|---|---|---|
| Vào màn `/room/[id]/lobby` | Server Component đọc `readAdapterConfig()`, `rooms.settings`, `role` từ Supabase DB; client gọi `createAdapterSelector(adapterConfig, createRealAdapterFactories())` → `RoomPort.join({ roomId })` và ẩn `AppShell` qua `useRoomNavigationLock()` | `host` chưa khóa cấu hình vào `config`; đã khóa thì không quay lại `config` kể cả đổi URL `?step=config`; `member` chưa duyệt đứng ở `WaitingRoomScreen` |
| Host xác nhận cấu hình (`config → lobby`) | `PATCH /api/rooms/{roomId}` (`targetParticipantCount`, `configLocked: true`, `framePresetId`, `slotAssignments`, `maxSessions`, `flowStep: "lobby"`, `admittedIdentities`) + `RoomBus.send({ type: "ROOM_CHANGED" })` | Khóa cấu hình vĩnh viễn cho `room`; mở Appbar chia sẻ PIN/link/QR và lưới 3 cột ở `lobby` |
| Host chọn/đổi người cho từng `slot` ở `lobby` | `resolveSlotAssignments()` + `PATCH /api/rooms/{roomId}` (`slotAssignments`) + `RoomBus.send({ type: "ROOM_CHANGED" })` | Mặc định chia vòng tròn `A, B → A, B, A, B`; `member` thấy đồng bộ realtime ở `Mọi người`, `Strip xem trước` và `booth` |
| Host bấm `Accept` hoặc `Từ chối` | `Accept`: `PATCH /api/rooms/{roomId}` cập nhật `admittedIdentities` + tăng `readyResetNonce` + `ROOM_CHANGED`; `Từ chối`: `POST /api/rooms/[roomId]/kick` + `ROOM_CHANGED` | Chặn không duyệt vượt quá `x` (`targetParticipantCount`); accept người mới reset `READY` toàn phòng; `member` được duyệt tự publish camera đang bật và vào `LobbyStep` |
| Bật camera / đổi cam trước-sau | `MediaSource.getStream(buildCameraStreamConstraints(facingMode, { exact }))` (fallback `buildCameraStreamConstraints(..., { fallback: true })` khi gặp `OverconstrainedError`/`NotFoundError`); chỉ gọi `RoomPort.publishTrack()` khi đã được duyệt vào `lobby` | Hoạt động ở Phòng chờ, `lobby` và `booth`; không crash trên thiết bị 1 camera |
| Host bấm `Bắt đầu chụp` ở `lobby` | Kiểm tra `canHostStartFromLobby` (đúng `x` người và tất cả `Sẵn sàng`), `PATCH /api/rooms/{roomId}` (`flowStep: "capture"`, `framePresetId`, `slotAssignments`) + `ROOM_CHANGED` | Chuyển 1 chiều từ `lobby` sang `capture` cho toàn `room` |
| Host bấm `Chụp tự động` hoặc `Chụp 1 lượt` | Tạo/chọn `session` qua `PUT /api/rooms/{roomId}/shot-session`, rồi `RoomBus.send({ type: "START_SHOT", payload: { sessionId, requestId, round, delayMs: 3000 } })`; hết `countdown` gọi `captureSingleParticipantDataUrl()` | `requestId` dùng UUID chuẩn; chỉ chụp camera full-frame của đúng người được gán vào `slot` của `round` hiện tại |
| Chụp xong `round` cuối (`projectedShotCount >= totalSlots`) | Cập nhật `step` sang `"result"`; `host` tăng `completedSessions` và `PATCH /api/rooms/{roomId}` (`flowStep: "result"`) + `ROOM_CHANGED` | Cả `host` và `member` tự chuyển sang `StripResultStep`; `ROOM_CHANGED` đến sớm trong lúc `member` còn countdown cục bộ được hoãn qua `shouldDeferRemoteResultStep()` tới khi `shot` cuối hoàn tất |
| User bấm `Lưu để chỉnh sau`, `Xóa / Bỏ qua` hoặc `Kết thúc` | `createPersonalStripDraft()` lưu bản nháp vào `gallery`; `Kết thúc` kiểm tra `stripDecision === "pending"` để mở `Dialog` cảnh báo trước khi gọi `POST /api/rooms/[roomId]/leave` (bỏ qua API leave nếu `room` đã kết thúc qua `isRoomEnded`, fallback `end` nếu `host` gặp `409`), hiện lại `AppShell` và chuyển tới `/gallery` hoặc `/studio` | Không có chỉnh chung realtime; mỗi người tự chỉnh bản `strip` riêng; khi `room` đóng lúc `member` đang ở `result` (`shouldKeepResultOpenAfterRoomEnd()`), giữ `StripResultStep` tới khi `member` bấm rời hoặc điều hướng |

### Trạng thái lỗi

| Tình huống | Màn hiện |
|---|---|
| `[id]` trên URL không phải UUID hợp lệ (`400`) | `EmptyState` mở lại `AppShell` (`RoomNavigationUnlock`), báo định dạng Room ID không hợp lệ kèm nút về `/room` |
| User chưa join `room` (`403`/`404`), bị từ chối/kick (`403`), hoặc `room` đã `ended` | `EmptyState` mở lại `AppShell`, thông báo rõ lý do bị từ chối/kết thúc kèm nút về `/room` hoặc `/gallery` |
| `POST /api/rooms/{roomId}/livekit-token` hoặc LiveKit trả lỗi `401`, `403`, `404`, `409`, `503` | `EmptyState` kèm mã HTTP status và nút `Thử kết nối lại` / `Quay về sảnh phòng` |
| Thiết bị chỉ có 1 camera khi bấm đổi cam trước/sau | Giữ nguyên camera đang chạy (fallback `buildCameraStreamConstraints(..., { fallback: true })`) và báo `Toast` trung tính, không bật popup lỗi |
| `MediaSource.getStream()` bị từ chối quyền, không thấy camera hoặc thiết bị đang bận | `CameraPermissionDialog` bọc `CameraPermissionGuide` (`denied`, `not-found`, `in-use`, `unknown`) kèm nút `Thử lại` |
| Đã đạt giới hạn `maxSessions` của `room` | Nút `Chụp phiên tiếp` bị khóa (`disabled`) kèm ghi chú số `session` đã hoàn thành |

## Trang chủ giới thiệu

**Route:** `/` · **Ai vào được:** mọi người (khách và user đã đăng nhập).

**Mục đích:** giới thiệu Phô tô bút (1–4 người), tóm tắt luồng chụp và điều hướng bằng 1 nút duy nhất tới `/room`.

## Sảnh tạo room và vào room

**Route:** `/room` · **Ai vào được:** user đã đăng nhập (`proxy.ts` bảo vệ `/room`; nút tạo và vào `room` kiểm tra thêm qua `can()`).

**Mục đích:** bố cục dọc 1 cột đơn giản gồm thẻ **Tạo phòng** ở trên, chữ **"hoặc"** ở giữa và thẻ **Vào phòng sẵn** (nhập PIN 6 số, UUID `roomId` hoặc link mời) ở dưới. Không đặt cài đặt số phiên hay khối chia sẻ mã phòng tại đây.

| Thành phần | Mô tả | Hiện khi |
|---|---|---|
| Thẻ `Tạo phòng` (trên) | Huy hiệu `1–4 người`, ô `Tên hiển thị` (tuỳ chọn) và nút `Tạo phòng`; bấm xong đi thẳng tới `/room/[roomId]/lobby?step=config` | `can({ action: "create-room", ... })` trả về `true` |
| Dải phân cách `hoặc` (giữa) | Đường kẻ ngang hai bên kèm nhãn `hoặc` (`role="separator"`) | Luôn hiện |
| Thẻ `Vào phòng sẵn` (dưới) | Ô `Mã phòng hoặc link mời` (nhận PIN 6 số, UUID `roomId` hoặc link mời) và nút `Vào phòng` | `can({ action: "join-room", ... })` trả về `true` |
| Hộp chặn quyền | Thông báo và nút chuyển sang `/login?next=...` (hoặc lý do `room` khóa / bị kick) | `can()` trả về `false` |
| Khung lời mời từ link (`/room?roomId=...`) | Mã `room`, nút `Vào phòng`, `Copy`, `Mã QR` (`Dialog` hiển thị `RoomQrCode` chuẩn ISO) và `Đổi phòng khác` | URL `/room` có tham số `roomId` |

### Sự kiện

| Khi | Gọi | Ghi chú |
|---|---|---|
| Submit form `Tạo phòng` | `createRoomAction()` → `POST /api/rooms` (`{}`), rồi `PATCH /api/rooms/{roomId}` lưu `flowStep: "config"`, `configLocked: false`, `admittedIdentities` | Điều hướng ngay sang `/room/[roomId]/lobby?step=config` để `host` cấu hình phòng |
| Submit form `Vào phòng sẵn` hoặc bấm `Vào phòng` từ link mời | `joinRoomAction()` → `POST /api/rooms/join` (`{ pin }` hoặc `{ roomId }`) | Điều hướng tới `/room/[roomId]/lobby?step=lobby` (mở Phòng chờ đối với `member`) |
| Bấm `Copy` hoặc `Mã QR` trên banner lời mời | `navigator.clipboard.writeText()` (fallback `textarea`) hoặc mở `Dialog` `RoomQrCode` | Hiện `Toast` (`variant="accent"`) |

### Trạng thái lỗi

| Tình huống | Màn hiện |
|---|---|
| Mã phòng trống hoặc không đúng 6 chữ số / UUID / link mời | Lỗi inline dưới ô nhập (`aria-invalid="true"`) và `Toast` (`variant="destructive"`) |
| `POST /api/rooms` hoặc `POST /api/rooms/join` trả `400`, `401`, `403`, `404`, `409`, `500`, `503` | Lỗi inline và `Toast` (`variant="destructive"`) kèm mã HTTP status; không fallback về `mock` |

## Thư viện ảnh và Chỉnh ảnh riêng

**Route:** `/gallery` (`Thư viện ảnh`) và `/studio` (`Chỉnh ảnh`) · **Ai vào được:** user đã đăng nhập (`proxy.ts` bảo vệ cả `/gallery` và `/studio`).

**Mục đích:** hiển thị danh sách bản nháp `strip` cá nhân đã lưu sau khi chụp và cho phép mỗi người tự chỉnh sửa riêng (frame, filter, sticker, chú thích) mà không chỉnh chung realtime.

| Thành phần | Mô tả | Hiện khi |
|---|---|---|
| Danh sách bản nháp (`/gallery`) | Lưới thẻ `strip` cá nhân (`frameLabel`, `slotCount`, preview các `shot`, nút `Chỉnh ảnh` trỏ `/studio?stripId=<id>` và nút xóa kèm `Dialog` xác nhận) hoặc `EmptyState` dẫn về `/room` | Truy cập `/gallery` |
| Trình chỉnh sửa cá nhân (`/studio`) | Preview `strip` realtime, bảng chọn tông nền `frame` (`Sáng` / `Trung tính` / `Tối`), bộ lọc `filter` (`Gốc` / `Trắng đen` / `Film ấm` / `Film lạnh`), danh sách `sticker` và ô nhập chú thích | Truy cập `/studio` khi có ít nhất 1 bản nháp |
| Hai nút đầu ra (`/studio`) | `Lưu để sửa` (cập nhật `canvasJson` bản nháp vào `gallery`) và `Xuất ảnh` (mở `Dialog` xác nhận không lưu lại thay đổi để chỉnh sửa sau rồi tải tệp PNG) | Đang mở bản nháp trong `/studio` |
