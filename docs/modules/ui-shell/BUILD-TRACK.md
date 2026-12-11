# BUILD-TRACK: `ui-shell` (Gói 5)

**Quy ước:** `[ ]` chưa · `[~]` đang làm · `[x]` xong · `[!]` cần sửa lại (docs và code lệch nhau) · `—` không áp dụng

Nguồn mã việc: Google Sheet "Checklist khung". Sheet và file này lệch nhau thì file này đúng, rồi sửa sheet.

## 1. Trạng thái

| Mã | Việc | Trạng thái | File | Ghi chú |
|---|---|---|---|---|
| K5-01 | Thư viện component, token, design system | [x] | `core/ui/`, `app/globals.css`, `app/layout.tsx`, `docs/design/ui.md` | Quân. Đã chốt shadcn/ui + Tailwind 4 + Minimal Monochrome (Trắng – Đen – Xám, Light/Dark), font duy nhất `Montserrat`, `FolderTabs` và `StepBar` phẳng tối giản |
| K5-02 | Layout, navigation | [x] | `core/ui/theme.tsx`, `core/ui/app-shell.tsx`, `app/layout.tsx` | Quân. Header 3 mục Chụp ảnh, Thư viện ảnh, Chỉnh ảnh |
| K5-03 | Đăng nhập, route guard | [x] | `app/(auth)/`, `app/auth-port.ts`, `proxy.ts` | Quân. Chỉ Google; máy dev có 4 tài khoản mẫu. Bỏ đăng ký email 2026-12-10 |
| K5-04 | Tạo room, vào room | [x] | `modules/room/ui/new-room-screen.tsx`, `prejoin-screen.tsx`, `app/room/` | Làm lại 2026-12-10 |
| K5-05 | Trang `/dev/*` | [x] | `app/dev/` | Quân. `/dev/ui`, `/dev/canvas`, `/dev/filter`, `/dev/vision`. Bỏ `/dev/room` 2026-12-10 |
| K5-06 | Lobby, booth, gallery, studio | [x] | `modules/lobby/`, `modules/booth/`, `modules/gallery/`, `modules/studio/`, `app/room/[id]/(call)/` | Làm lại 2026-12-10. Còn lobby 3 cột cho màn rộng (Quân) |
| K5-07 | Trang lỗi, hướng dẫn bật camera | [x] | `app/not-found.tsx`, `app/error.tsx`, `app/_components/error-view.tsx`, `app/error-pages.test.tsx`, `core/ui/empty-state.tsx`, `core/ui/offline-banner.tsx`, `core/ui/camera-permission-guide.tsx`, `core/ui/status-states.test.tsx` | Quân. Đã dựng 404, 500, `OfflineBanner` (gắn trong `AppShell`), `EmptyState`, `CameraPermissionGuide` và preview `/dev/ui` |
| K5-08 | Kiểm tra responsive mobile, laptop | [ ] | | |

## 2. Cần làm tiếp

1. [ ] K5-08 Kiểm tra trên điện thoại và laptop thật
2. [ ] Làm đẹp thêm các theme

## 3. Nhật ký phiên

### 2026-12-11: Chữ giao diện chuyển sang `next-intl` (`feat/photobooth-core`)

**Người / agent:** Dũng / Claude

Mọi câu tiếng Việt trong `core/ui/`, `app/` và `modules/` nằm trong `core/i18n/messages/*.json`; chi tiết ở `docs/modules/infra/BUILD-TRACK.md`. Việc dành cho gói này:

- Component dùng `useTranslations`. Hàm thuần (`room-client`, `when`, `upload-frame`, `loginSchema`…) dùng `translate` từ `core/i18n/translate.ts`.
- Gỡ 5 hằng cũ khỏi `core/ui`: `DEFAULT_APP_SHELL_NAV_ITEMS`, `DEFAULT_CAPTURE_LOCK_NOTICE`, `CAMERA_ERROR_COPY`, `CAMERA_GUIDE_PLATFORMS`, `DEFAULT_STEP_BAR_ITEMS`. Test lấy chữ qua `tr()`.
- `metadata` của các trang thành `generateMetadata`.
- `AppShell` không còn đồng bộ đường dẫn bằng `useEffect` (hết cảnh báo `no-pass-data-to-parent`): menu người dùng đọc đường dẫn trong `Suspense` riêng (`RouterUserMenu`); `strip-editor.tsx` nhận biết header bằng CSS `:has([data-slot=app-shell-header])` thay cho `data-shell-chrome`. Khi `AppShell` tự hỏi router (không có `activePath`, `captureLocked`, `lockConfig`), thẻ gốc không có `data-capture-locked` và `data-shell-chrome`; muốn biết header có hiện không, dùng `:has([data-slot=app-shell-header])`.
- Thêm chữ mới: viết vào JSON, không viết thẳng vào code. Lint báo lỗi nếu chuỗi có dấu tiếng Việt nằm trong code.

### 2026-12-11: Sửa 77 lỗi của hai báo cáo UX (`feat/ux-fixes`)

**Người / agent:** Dũng / Claude

| Phần | Kết quả |
|---|---|
| Không mất ảnh, không kẹt room | Strip chưa lưu hiện ở `/gallery`; gallery và studio của room giữ call; host vào thẳng lobby; chờ duyệt có nút thôi; đăng nhập lỗi vẫn giữ link mời |
| Báo lỗi đúng | Cam, mic, mất kết nối, session huỷ, ảnh tải thiếu |
| Booth và strip | Video lấp màn, countdown có tiếng và không che mặt; strip ra vẫn thấy mọi người, gửi ảnh được |
| Studio và gallery | Xem to, gửi, xoá strip; công cụ cạnh strip trên điện thoại; sticker, font riêng |
| Từ ngữ, accessibility | Một tên cho mỗi nơi (Gallery, Studio); viết lại `/privacy`; ảnh xem trước khi gửi link |
| Lỗi tìm thấy khi kiểm | READY bấm ngay lúc vừa kết nối thì host không thấy: client gửi lại PRESENCE mỗi 4 giây |

Đóng không sửa: F24 (giữ thuật ngữ tiếng Anh). F25 đổi tên filter "Lạnh" thành "Dịu" thay vì đổi màu. F55 chưa có nút bỏ chặn vì chưa có API.

**Kiểm chứng:** `npm run check` qua: 0 lỗi lint, 726 test qua (trước khi thêm test READY). Playwright trên bản build: 18/20 qua, 3 test worker bỏ qua; 2 test đỏ do chữ và thao tác đổi có chủ ý, đã sửa test, chạy lại 3/3 qua.

**Cần follow-up:** Quân, Bảo xem trước khi merge. Dũng tạo email chung, đặt `CONTACT_EMAIL`. Thử trên điện thoại thật: gửi ảnh, đăng nhập Google, kéo người ở cảnh chung.

### 2026-12-10: Làm lại giao diện, thêm theme

**Người / agent:** Dũng / Claude

Đổi sang giao diện album hình dán (`docs/design/ui.md` mục 2), làm lại lobby, booth, màn kết quả, trang chủ, trang vào room, gallery cho điện thoại. Thêm theme Sinh nhật, Biển hè, Tết. Sửa lỗi điện thoại chậm bỏ lỡ lệnh chụp; MediaPipe tải từ app thay CDN.

**Kiểm chứng:** Playwright 20/20 qua trên bản build, 3 test worker bỏ qua vì tính năng tắt. Chưa thử điện thoại thật sau khi sửa.

**Cần follow-up:** Quân xem lại; thử trên điện thoại thật.

### 2026-12-10: Gộp luồng photobooth mới, đồng bộ docs

**Người / agent:** Dũng / Claude, Gemini

Thay màn room cũ bằng `modules/lobby`, `booth`, `gallery`, `studio`, `strip`, `theme`, `effects`, `group-slot`. Xoá `room-lobby-flow.tsx` và mock room. Màn mới ghi trong `screens.md`.

**Kiểm chứng:** `npm run check` qua (692 test, 0 lỗi lint). `npx playwright test`: 20/20 qua, 3 test worker bỏ qua vì tính năng tắt; chạy riêng qua 3/3. `npm run test:rls`: 17/19 file qua; `four-users.sql`, `k406-k407-lifecycle.sql` đỏ trên máy có dữ liệu cũ, chưa chạy lại trên database sạch.

**Cần follow-up:** Quân chuyển sang nhánh `feat/photobooth-core`, dựng lobby 3 cột cho màn rộng. Thử điện thoại thật (K5-08).

### 2026-12-10 (12:18): Dựng `Lobby` 3 cột theo `#scr-lobby-d`, chia sẻ nhanh/QR và chụp lần lượt từng `slot` (`feat/redesign-ui`)

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Hoàn thiện dữ liệu & helper gán người vào từng `slot` (`modules/room/types.ts`, `modules/room/mock-room-store.ts`, `modules/room/remote-participant-video.tsx`, `modules/room/index.ts`): thêm `slotAssignments` vào `RoomSyncSettings` và `MockRoomMetadata`, `ownerIdentity` vào `CapturedShot`, đồng bộ qua `parseRoomSyncSettings`, `mergeMonotonicRoomSyncSettings`, `mergeRoomSettingsForPatch` và `setMockRoomSlotAssignments()`; thêm `resolveSlotAssignments()` chia vòng tròn mặc định giữ lựa chọn hợp lệ của `host`, `getAssignedSlotsForIdentity()`, `resolveActiveTurnInfo()`, `computeEqualBoothCameraGrid()` và tách `RemoteParticipantVideo` dùng chung | [x] |
| Dựng lại `LobbyStep` theo `#scr-lobby-d` (`modules/room/lobby-step.tsx`): thêm Appbar trên cùng (`Room của ...`, tóm tắt cấu hình, badge PIN, nút `Chia sẻ` mở `DropdownMenu` copy link/PIN/mở QR, nút `Mã QR` mở `<Dialog>` `RoomQrCode` nền trắng/module đen, nút `Rời phòng`); thân 3 cột gọn (`Mọi người` có badge `Slot ...` và hàng chờ duyệt của `host` \| `Strip xem trước` hiển thị video/placeholder từng `slot` kèm `<select>` cho `host` đổi người và `LobbyLocalPreviewVideo` gắn stream cho nhiều `slot` \| `Sẵn sàng & Bắt đầu chụp`) cùng `lobby-media-dock` dưới đáy | [x] |
| Đổi `BoothCaptureStep`, `StripPreview`, `StripResultStep` và `RoomLobbyFlow` sang chụp lần lượt từng `slot` (`modules/room/booth-step.tsx`, `modules/room/strip-preview.tsx`, `modules/room/result-step.tsx`, `modules/room/room-lobby-flow.tsx`): `Booth` dùng lưới camera ngang nhau (`computeEqualBoothCameraGrid`: `1×1`, `1×2`, `1×3`, `2×2`) hiển thị đủ thành viên, viền sáng + badge người đang đến lượt (`Round k/N · Lượt của Tên · Slot k`); bỏ `captureBoothGridDataUrl()` ghép nhiều người vào 1 ô, thay bằng `captureSingleParticipantDataUrl()` chỉ chụp camera của đúng người được gán vào `slot k` (trả `null` an toàn khi tắt cam/chưa có frame) và hiển thị `ownerIdentity` trên `StripPreview` | [x] |
| Cập nhật và bổ sung unit test (`modules/room/waiting-lobby.test.tsx`, `modules/room/room-lobby-flow.test.tsx`) cho `resolveSlotAssignments`, sync `slotAssignments`, `#scr-lobby-d` 3 cột + Appbar chia sẻ/QR, lưới camera ngang nhau + viền sáng theo lượt và `captureSingleParticipantDataUrl()` (`27 passed` trong `room-lobby-flow.test.tsx`), cùng docs (`docs/ideas/room-3-apps-waiting-lobby.md`, `docs/modules/ui-shell/README.md`, `docs/modules/ui-shell/screens.md`, `docs/modules/ui-shell/BUILD-TRACK.md`) | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: 0 errors (exit 0; 376 warnings chỉ từ file bên ngoài trong `.agent/skills/impeccable/scripts/`)
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `55 passed | 4 skipped (59)` test files, `511 passed | 4 skipped (515)` tests (7.00s; gồm `9 passed` trong `waiting-lobby.test.tsx`, `27 passed` trong `room-lobby-flow.test.tsx`, 4 integration test local skip)
- `npm run build`: `✓ Compiled successfully in 3.2s`, `Finished TypeScript in 6.2s`, `✓ Generating static pages using 15 workers (19/19) in 1489ms` (exit 0)
- `git diff --stat -- core/contracts/ core/adapters/ app/api/ supabase/ app/dev/`: rỗng (chỉ sửa trong Gói 5 `modules/room/` và `docs/`)

**Cần follow-up:** test tay đa thiết bị với Supabase + LiveKit local (`Lobby` 3 cột + chia sẻ QR/PIN + `host` đổi người ở từng `slot` + kiểm tra lưới camera ngang nhau và ảnh chụp đúng camera của người ở `slot` đó) để hoàn tất `K5-08`.

### 2026-12-10 (10:40): Sửa đồng bộ kết quả phiên cho `member`, gom thẻ phụ `Lobby`/`Booth` vào `Dialog` và bỏ nút test khỏi `/room/*` (`feat/redesign-ui`)

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Sửa tự động chuyển bước kết quả phiên (`modules/room/types.ts`, `modules/room/room-lobby-flow.tsx`, `modules/room/result-step.tsx`): tự chuyển `step === "result"` ngay khi hoàn tất `round` cuối (`projectedShotCount >= totalSlots`), `host` cập nhật `completedSessions` + `ROOM_CHANGED` (`flowStep: "result"`); bổ sung `shouldDeferRemoteResultStep()` để `member` hoàn tất countdown cục bộ trước khi sang `result`; bổ sung `shouldKeepResultOpenAfterRoomEnd()`, `retainedResultAfterEnd` và prop `roomEndedByHost` giữ `StripResultStep` cho `member` khi `host` kết thúc `room` trước để kịp bấm `Lưu để chỉnh sau` hoặc `Xóa / Bỏ qua` rồi thoát sang `/gallery` hoặc `/studio` | [x] |
| Gom ~50% thẻ phụ vào popup `Dialog` (`modules/room/lobby-step.tsx`, `modules/room/booth-step.tsx`, `modules/room/index.ts`): `LobbyStep` giữ 2 thẻ cốt lõi (`lobby-strip-preview-card` + `lobby-readiness-card` gộp badge cấu hình) + `lobby-media-dock`, đưa chia sẻ phòng (`LobbyShareDialogBody`: `Mời bạn (QR/PIN)`) và thành viên/hàng chờ (`LobbyMembersDialogBody`: `Thành viên (x/y)` + badge chờ duyệt) vào `<Dialog>`; `BoothCaptureStep` thay `booth-participants-column` và `booth-effect-bar` bằng `booth-toolbar` mở `<Dialog>` (`BoothMembersDialogBody`, `BoothEffectsDialogBody`) | [x] |
| Bỏ toàn bộ nút/badge test hệ thống khỏi luồng phòng thật `/room/*` (`waiting-room-screen.tsx`, `frame-step.tsx`, `lobby-step.tsx`, `booth-step.tsx`, `camera-permission-dialog.tsx`, `room-lobby-flow.tsx`): xóa `Camera giả lập (Test)`, badge `Test cam`, `Dùng Camera giả lập (Test)` và callback không còn dùng (giữ `/dev/*` nguyên vẹn) | [x] |
| Rà soát UX đa người dùng và sửa thêm 2 lỗi biên: `handleAcceptPending` tăng `readyResetNonce` và reset trạng thái `Sẵn sàng` khi `host` accept `member` mới vào `lobby`; `handleLeaveRoom` bỏ qua gọi `POST /api/rooms/[roomId]/leave` khi `isRoomEnded === true` để `member` rời khỏi `StripResultStep` sau khi lưu không gặp lỗi `404`/`409` | [x] |
| Cập nhật và bổ sung unit test (`modules/room/waiting-lobby.test.tsx`, `modules/room/room-lobby-flow.test.tsx`) cùng docs (`docs/ideas/room-3-apps-waiting-lobby.md`, `docs/modules/ui-shell/screens.md`, `docs/modules/ui-shell/README.md`, `docs/modules/ui-shell/BUILD-TRACK.md`) | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: 0 errors (exit 0; 376 warnings chỉ từ file bên ngoài trong `.agent/skills/impeccable/scripts/`)
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `55 passed | 4 skipped (59)` test files, `510 passed | 4 skipped (514)` tests (8.27s; gồm `9 passed` trong `waiting-lobby.test.tsx`, `26 passed` trong `room-lobby-flow.test.tsx`, 4 integration test local skip)
- `npm run build`: `✓ Compiled successfully in 7.8s`, `Finished TypeScript in 12.8s`, `✓ Generating static pages using 15 workers (19/19) in 2.3s` (exit 0)
- `git diff --stat -- core/contracts/ core/adapters/ app/api/ supabase/ app/dev/`: rỗng (chỉ sửa trong Gói 5 `modules/room/` và `docs/`)

**Cần follow-up:** test tay đa thiết bị với Supabase + LiveKit local (`WaitingRoomScreen` → `Accept` → reset `READY` → chụp đủ `slot` → tự chuyển `StripResultStep` → `host` kết thúc trước khi `member` bấm lưu → kiểm tra popup `Dialog` trên mobile/laptop) để hoàn tất `K5-08`.

### 2026-12-10 (09:20): Tái cấu trúc luồng chụp 1 chiều, Cấu hình phòng, Phòng chờ thử cam/đổi cam và `Lobby` 3 cột (`feat/redesign-ui`)

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Sảnh `/room` (`modules/room/archive-lobby-hub.tsx`): chuyển sang bố cục dọc 1 cột (`Tạo phòng` trên → chữ `hoặc` giữa → `Vào phòng sẵn` dưới), bỏ chọn giới hạn phiên khỏi `/room` và điều hướng `host` tạo phòng thẳng tới `/room/[id]/lobby?step=config` | [x] |
| Ẩn toàn bộ header và footer `AppShell` (`core/ui/app-shell.tsx`) khi đang trong luồng chụp (`/room/[id]/lobby`), khôi phục lại 3 app khi `Rời phòng` / `Kết thúc` / trang lỗi; nâng cấp `StepBar` (`core/ui/step-bar.tsx`) hỗ trợ `sticky`, `oneWay` (vô hiệu hóa mọi bước đã qua) và nút `Rời phòng` (`variant="destructive"`) | [x] |
| Tạo bước Cấu hình phòng cho `host` (`modules/room/config-step.tsx`, chưa hiện chia sẻ PIN/QR): chọn số người bắt buộc `x` (`1–4`), chọn `frame` `2/3/4/6/8` `slot` lọc `slot % x === 0` khi `x > 1`, chọn giới hạn số `session` (`Không giới hạn` hoặc `N` phiên), xác nhận để khóa cấu hình (`configLocked: true`) và mở `lobby` | [x] |
| Nâng cấp Phòng chờ kiểu Teams/Zoom cho `member` (`modules/room/waiting-room-screen.tsx`, `modules/room/room-lobby-flow.tsx`): xem trước camera cục bộ, bật/tắt camera, bật/tắt micro, đổi camera trước/sau trên điện thoại (`facingMode: "user" \| "environment"`, fallback an toàn trên thiết bị 1 camera), tự publish camera và vào `lobby` khi `host` bấm `Accept`, thông báo rõ kèm nút về `/room` nếu bị `Từ chối` (`POST /api/rooms/[roomId]/kick`) | [x] |
| Dựng `LobbyStep` 3 cột theo `wireframes-photobooth.html` (`#scr-lobby-d`) + dock media dưới cùng: cột trái danh sách thành viên + hàng chờ duyệt (không accept quá `x` người), cột giữa `StripPreview` + camera preview + khối Chia sẻ phòng (PIN 6 số, Copy link mời, `RoomQrCode` nền trắng/module đen chuẩn ISO), cột phải tóm tắt cấu hình + nút `Sẵn sàng` / `Chờ` và nút `Bắt đầu chụp` chỉ bật khi đủ đúng `x` người và tất cả `Sẵn sàng` | [x] |
| Tinh gọn `BoothCaptureStep` (bỏ `Đổi Frame`, ẩn mã `room` trên `StepBar`, thêm nút đổi cam trước/sau, giữ cố định `round = slot`) và bổ sung `Dialog` cảnh báo xác nhận khi bấm `Kết thúc` lúc chưa lưu `strip` trong `StripResultStep` (`Lưu & Kết thúc` / `Kết thúc không lưu` / `Hủy`), đồng thời cập nhật `rooms.settings` + `mock-room-store.ts` và `app/room/[id]/lobby/page.tsx` | [x] |
| Cập nhật và bổ sung unit test Vitest (`core/ui/app-shell.test.tsx`, `core/ui/scrapbook-components.test.tsx`, `modules/room/archive-lobby-hub.test.tsx`, `modules/room/waiting-lobby.test.tsx`, `modules/room/room-lobby-flow.test.tsx`, `app/room/[id]/lobby/page.test.tsx`) và cập nhật docs (`screens.md`, `README.md`, `BUILD-TRACK.md`) | [x] |
| Rà soát sâu và sửa 6 lỗi biên sau kiểm thử: sửa `LobbyStep` đọc `window.location.origin` qua `useSyncExternalStore` thay cho `https://potoo.app` cứng để `RoomQrCode` và `Copy link mời` (kèm fallback `textarea`) trỏ đúng domain thật; chặn rò rỉ publish camera từ `WaitingRoomScreen` trong `syncRemoteTracks()` và `ensureActiveCameraPublished()` khi `isSelfAdmitted === false`; thêm `resolveAuthoritativeFlowStep()` và siết `mergeMonotonicRoomSyncSettings()`/`applySyncedRoomSettings()` để reload URL `?step=` hoặc snapshot cũ không tụt ngược `capture`/`result → lobby`, `member` không bao giờ vào bước `config` của `host`, và `ROOM_CHANGED` lẻ không kéo `member` khỏi bước `result`; thêm cờ `hasExitedFlow` tránh `AppShell` tự khóa lại khi đang điều hướng rời/kết thúc phòng; sửa ô nhập số phiên tuỳ chỉnh trong `RoomConfigStep` cho phép xóa chữ số để gõ lại; thêm kiểm tra hủy request cũ (`cameraRequestIdRef`), đọc `getSettings().facingMode` thực tế (`resolveStreamTrackFacingMode`) và báo đúng lỗi khi fallback camera đơn thất bại | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: pass (exit 0)
- `npm run lint`: 0 errors (exit 0; 376 warnings chỉ từ file bên ngoài trong `.agent/skills/impeccable/scripts/`)
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `55 passed | 4 skipped (59)` test files, `510 passed | 4 skipped (514)` tests (6.55s; 4 integration test local skip)
- `npm run build`: `✓ Compiled successfully in 5.3s`, `Finished TypeScript in 11.6s`, `✓ Generating static pages using 15 workers (19/19) in 1607ms` (exit 0)
- `git diff --stat -- core/contracts/ app/api/ supabase/`: rỗng (không sửa `core/contracts/`, migration hay Route Handler Gói 4)

**Cần follow-up:** test tay trên điện thoại thật (đổi cam trước/sau, quét `RoomQrCode` trong `Lobby` trên Light/Dark mode, bố cục `StepBar` sticky và dock media) và test đa thiết bị với Supabase + LiveKit local để hoàn tất `K5-08`.

### 2026-12-09 (17:25): Tách 3 app, gộp form tạo phòng (tối đa 4 người), sửa QR ISO, màn chờ duyệt, 5 frame `2/3/4/6/8` và chỉnh ảnh riêng (`feat/redesign-ui`)

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Tách 3 app trên `AppShell` (`Chụp ảnh` `/room`, `Thư viện ảnh` `/gallery`, `Chỉnh ảnh` `/studio`), thêm `RoomNavigationLockContext` / `useRoomNavigationLock()` khóa 2 mục `Thư viện ảnh` & `Chỉnh ảnh` khi đang ở `/room/[id]/lobby` kèm nút `Rời phòng` (`POST /api/rooms/[roomId]/leave`), bảo vệ `/studio` trong `proxy.ts` và dựng route `/gallery`, `/studio` (`modules/gallery/`, `modules/studio/`) | [x] |
| Gộp `ArchiveLobbyHub` thành 1 form tạo `room` duy nhất (tối đa 4 người, chọn giới hạn số `session`) + 1 form vào `room` (PIN 6 số / UUID / link mời); sửa lỗi đặt bit format ISO/IEC 18004 trong `modules/room/qr-code.ts` và thêm token `--qr-surface` (`#ffffff`) / `--qr-ink` (`#000000`) + quiet zone tối thiểu 4 module trong `RoomQrCode` | [x] |
| Thêm màn chờ duyệt kiểu Teams/Zoom (`WaitingRoomScreen`) giữ camera tắt cho `member` chưa có trong `rooms.settings.admittedIdentities` và bước `01 Lobby` (`LobbyStep`) cho `host` bấm `Accept` (`PATCH /api/rooms/{roomId}` + `ROOM_CHANGED`) hoặc `Từ chối` (`POST /api/rooms/[roomId]/kick` + `ROOM_CHANGED`) | [x] |
| Đổi thứ tự luồng thành `01 Lobby → 02 Chọn khung ảnh → 03 Chụp ảnh → 04 Kết quả phiên`, cố định 5 preset `frame` (`2, 3, 4, 6, 8` `slot`), áp dụng quy tắc lọc `slot % x === 0` (`x > 1`, `1 <= x <= 4`), cố định `round = slot` và đồng bộ cấu hình giới hạn `maxSessions` | [x] |
| Cập nhật `StripResultStep` (`Lưu để chỉnh sau` vào `gallery`, `Xóa luôn` có `Dialog`, `Chụp phiên tiếp theo` tôn trọng `maxSessions`, `Kết thúc` mở khóa `AppShell` sang `/gallery` hoặc `/studio`) và trình chỉnh sửa cá nhân `/studio` có 2 nút `Lưu để sửa` (`canvas_json`) và `Xuất ảnh` (`Dialog` xác nhận không lưu nháp rồi tải PNG) | [x] |
| Bổ sung và cập nhật unit test (`core/ui/app-shell.test.tsx`, `app/page.test.tsx`, `proxy.test.ts`, `modules/gallery/gallery-studio.test.tsx`, `modules/room/archive-lobby-hub.test.tsx`, `modules/room/waiting-lobby.test.tsx`, `modules/room/room-lobby-flow.test.tsx`) và cập nhật `docs/modules/ui-shell/screens.md`, `README.md` | [x] |
| Rà soát và sửa lỗi biên sau kiểm thử: sửa `RouterNavLinks` không bỏ khóa khi `lockConfig.locked === false`, thêm `RoomNavigationUnlock` mở khóa `AppShell` tại trang lỗi `/room/[id]/lobby`, khóa link `Chụp ảnh` khi đang trong phiên chụp, reset `stripDecision`/`savedDraftId` cho `member` khi chuyển `session` mới, bỏ đếm identity đã rời phòng khi `host` duyệt `Accept` (tối đa 4 người) và không làm rơi `member` vượt ngưỡng trong `partitionRoomParticipants`, dùng `admittedParticipants.length` cho `Merge`, gộp `PATCH` nguyên tử khi quay lại bước `frame`, chặn vượt `maxSessions` qua `StepBar`, thêm fallback poll 4 s ở `WaitingRoomScreen` chế độ `real`, `await` `PATCH` cấu hình khi tạo `room`, sửa hydration mismatch và tông nền khung sáng/tối cố định (`--strip-light-*`/`--strip-muted-*`/`--strip-dark-*`) trên `/gallery` và `/studio`, bổ sung test giải mã ngược ISO/IEC 18004 (Reed-Solomon syndrome = 0) cho `encodeQrMatrix` | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: pass (exit 0)
- `npm run lint`: 0 errors (exit 0; 372 warnings từ file bên ngoài trong `.agent/skills/impeccable/scripts/`)
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `55 passed | 4 skipped (59)` test files, `507 passed | 4 skipped (511)` tests (5.13s; 4 integration test local skip; gồm test giải mã ngược QR ISO/IEC 18004 Version 1–10)
- `npm run build`: `✓ Compiled successfully in 4.2s`, `Finished TypeScript in 11.1s`, `✓ Generating static pages using 15 workers (19/19) in 1132ms` (gồm `/gallery`, `/studio`, `/room`, `/room/[id]/lobby`, exit 0)
- `git diff --stat frontend..HEAD -- core/contracts/ app/api/ supabase/`: rỗng (không sửa `core/contracts/`, migration hay Route Handler Gói 4)

**Cần follow-up:** quét thử `RoomQrCode` bằng camera điện thoại thật trên cả Light/Dark mode, test đa tab/đa thiết bị luồng chờ duyệt (`WaitingRoomScreen` → `Accept` → `Lobby` → `Frame` → `Capture` → `Result` → `/studio`) với Supabase + LiveKit local và hoàn tất `K5-08`.

### 2026-12-05 (16:20): Sửa vòng đời track LiveKit, ổn định video remote và thêm Camera giả lập (Test)

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Sửa `core/adapters/real/realtime.ts`: lọc `remoteTracks()` chỉ trả về track video còn `live` và không bị mute; lắng nghe thêm `TrackPublished`, `TrackUnpublished`, `TrackMuted`, `TrackUnmuted`, `LocalTrackPublished`, `LocalTrackUnpublished`; truyền `{ source: Track.Source.Camera \| Track.Source.Microphone }` khi gọi `localParticipant.publishTrack()` khớp quyền `canPublishSources` trong LiveKit token; tự `unpublishTrack(..., false)` khi dừng track hoặc re-publish track mới và tự publish lại khi `Reconnected` (giữ nguyên `core/contracts/`) | [x] |
| Bổ sung unit test trong `core/adapters/real/realtime.test.ts` (22 tests) cho lọc track video/audio/ended/muted, đủ 6 sự kiện track mới, cổng quyền `canPublishSources` (`camera`/`microphone`), tự unpublish khi stop/re-publish và tự re-publish khi `Reconnected` | [x] |
| Ổn định `RemoteParticipantVideo` trong `modules/room/booth-step.tsx` qua `syncRemoteVideoAttachment()` và `useEffect` phụ thuộc `[trackId, mediaTrack]` kèm gọi `element.play().catch(() => {})` an toàn và `try/catch` khi `detach`, tránh `detach`/`attach` lại liên tục khi `syncRemoteTracks()` chạy | [x] |
| Sửa luồng publish/stop camera (tránh race khi `publishTrack` đang in-flight, báo toast khi publish lỗi trên `real`, gửi track đã `ended` để đảm bảo unpublish khi `stopCamera()`, không gán lại `srcObject` thừa) và thêm **Camera giả lập (Test)** (`modules/room/virtual-camera.ts` dùng `<canvas>.captureStream(15)`, chỉ bật ngoài `production`) trong `modules/room/room-lobby-flow.tsx`, `booth-step.tsx`, `frame-step.tsx`, `camera-permission-dialog.tsx`, `index.ts` | [x] |
| Bổ sung unit test trong `modules/room/room-lobby-flow.test.tsx` (26 tests) cho `mergeStableRemoteVideoTracks`, `syncRemoteVideoAttachment`, `canUseVirtualTestCamera`, `createVirtualCameraStream` và nút Camera giả lập (Test) | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: 0 errors (exit 0; 372 warnings từ file bên ngoài trong `.agent/skills/impeccable/scripts/`)
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `53 passed | 4 skipped (57)` test files, `492 passed | 4 skipped (496)` tests (5.68s; gồm `22 passed` trong `core/adapters/real/realtime.test.ts` và `26 passed` trong `modules/room/room-lobby-flow.test.tsx`, 4 integration test local skip)
- `npm run build`: `✓ Compiled successfully in 5.1s`, `Finished TypeScript in 6.4s`, `✓ Generating static pages using 15 workers (17/17) in 1328ms` (exit 0)
- `git diff --stat -- core/contracts/`: rỗng (không sửa `core/contracts/`)

**Cần follow-up:** kiểm thử thực tế nhiều tab (2–8 tab) với `npm run livekit` + Supabase local dùng webcam thật kết hợp Camera giả lập (Test) và xác nhận `captureCompositeShot` ghép đúng khung hình từ các `<video>` remote, rồi hoàn tất `K5-08`.

### 2026-12-05 (14:15): Đồng bộ camera hướng A, trạng thái `READY` cho người vào sau, `roomMode` và khóa xóa từng `slot`

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Đồng bộ luồng camera (`RoomPort.publishTrack`, `RoomPort.remoteTracks()`, `onRemoteTracksChanged`, `camEnabledByIdentity`) giữa các peer trong `modules/room/room-lobby-flow.tsx`, `booth-step.tsx` và `mock-room-store.ts` | [x] |
| Loại `member` tắt camera khỏi lưới camera chụp (`filterBoothGridParticipants`, `computeBoothCameraGrid`) và khỏi ảnh ghép `shot`/`strip`, giữ đầy đủ trong danh sách thành viên với trạng thái `Tắt cam` | [x] |
| Lưu `readyByIdentity` trong `mock-room-store.ts` (reset khi đổi frame/session) và phát lại `READY` qua `RoomBus` khi `detectNewlyJoinedParticipantIds` thấy thành viên mới vào sau | [x] |
| Lưu và đồng bộ `roomMode` (`solo` \| `couple` \| `group`) qua `ArchiveLobbyHub`, `rooms.settings`, `app/room/[id]/lobby/page.tsx` và `RoomLobbyFlow` để `member` luôn thấy đúng huy hiệu chế độ (ví dụ `Chụp nhóm - member`) | [x] |
| Bọc `CameraPermissionGuide` trong popup `Dialog` (`modules/room/camera-permission-dialog.tsx`) có nút `×` / `Đóng` và `Thử lại`, bỏ hiển thị inline ở bước `01` và bước `02` | [x] |
| Bỏ hoàn toàn nút xóa từng `slot` riêng lẻ (`StripPreview`, `BoothCaptureStep`, `StripResultStep`, `types.ts`), giữ cho `host` nút `Hoàn tác ảnh vừa chụp` (undo đúng 1 `shot` gần nhất qua `canUndoLastShot`) và `Chụp lại tất cả` (`Dialog` xác nhận) | [x] |
| Bổ sung unit test Vitest trong `modules/room/room-lobby-flow.test.tsx` (23 tests) và cập nhật `docs/modules/ui-shell/README.md`, `docs/modules/ui-shell/screens.md` | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: 0 errors (exit 0; 372 warnings từ file bên ngoài trong `.agent/skills/impeccable/scripts/`)
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `53 passed | 4 skipped (57)` test files, `487 passed | 4 skipped (491)` tests (6.02s; gồm `23 passed` trong `modules/room/room-lobby-flow.test.tsx`, 4 integration test local skip)
- `npm run build`: `✓ Compiled successfully in 6.4s`, `Finished TypeScript in 9.9s`, `✓ Generating static pages using 15 workers (17/17) in 1824ms` (exit 0)
- `git diff --stat -- core/contracts/ core/adapters/`: rỗng (không sửa `core/contracts/` và `core/adapters/`)

**Cần follow-up:** kiểm thử thực tế 2–8 trình duyệt với LiveKit và Supabase local đang chạy, rồi tiếp tục `K5-08` responsive mobile/laptop.

### 2026-12-02 (21:55): Tách Trang chủ tối giản và hoàn thiện 16 điểm luồng `lobby` / `booth`

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Tách `app/page.tsx` khỏi `ArchiveLobbyHub` thành trang giới thiệu tối giản (tiêu đề, mô tả ngắn, tóm tắt 3 bước và 1 nút duy nhất tới `/room`); giữ `ArchiveLobbyHub` tại `/room` (`app/room/page.tsx`) | [x] |
| Cập nhật bước `01 Chọn khung ảnh` (`modules/room/frame-step.tsx`, `modules/room/room-lobby-flow.tsx`): không bắt buộc bật camera ở bước `01`, giữ đúng trạng thái bật/tắt camera khi chuyển sang bước `02`, gộp 4 mẫu `frame` vào một lưới duy nhất dưới `Chọn khung ảnh`, khóa quyền chọn `frame` với `member` (`canSelectFrame` qua `can()`) và đồng bộ `frame` của `host` realtime qua `PATCH /api/rooms/{roomId}` (`settings`) / `mock-room-store` + `RoomBus` (`ROOM_CHANGED`) | [x] |
| Cập nhật bước `02 Chụp ảnh` (`modules/room/booth-step.tsx`, `modules/room/strip-preview.tsx`, `modules/room/result-step.tsx`, `modules/room/types.ts`): lưới camera đối xứng 1–8 người (`1×1`, chẵn `1×2`/`2×2`/`2×3`/`2×4`, lẻ 3/5/7 `host` chiếm ô lớn `row-span-2`), ô `member` tắt cam hiển thị màu trắng cả trên preview lẫn ảnh ghép, danh sách tối đa 8 thành viên có cuộn gọn cho cả `host` và `member` | [x] |
| Ràng buộc quyền `host` qua `can({ action: "manage-room" })`: chỉ `host` bật `Merge` (mặc định tắt, khóa ở chế độ `solo`), xóa `slot`, `Chụp lại` (có `Dialog` xác nhận từ `@/core/ui`), `Đổi Frame`, bắt buộc camera `host` bật mới bấm chụp, sửa bug kẹt state khi quay lại từ `Đổi Frame`, reset `READY` về `Chờ` (`ready: false`) qua `RoomBus`, và bổ sung `Hoàn tác ảnh vừa chụp` (chỉ undo đúng 1 `shot` gần nhất qua `canUndoLastShot`, đồng bộ cả `room`) | [x] |
| Bổ sung unit test Vitest (`app/page.test.tsx`, `modules/room/room-lobby-flow.test.tsx`, `modules/room/archive-lobby-hub.test.tsx`) cho toàn bộ 16 yêu cầu và cập nhật `docs/modules/ui-shell/screens.md` | [x] |
| Rà soát và sửa lỗi đồng bộ `real` (`endSessionAction` + tạo `session` mới khi `Chụp lại` tránh `409 CONFLICT` trên `(session_id, round)`, truyền `initialRoomSettings` từ `app/room/[id]/lobby/page.tsx` để giữ `readyResetNonce`/`shotSync.revision`/`effectId`, tuần tự hoá `PATCH /api/rooms/{roomId}`, tách `setShotHistory` khỏi updater `setSelectedFrameId`, giữ ổn định `setInterval` countdown, bỏ reset/hủy countdown khi bấm lại bước đang chọn trên `StepBar`, publish video track sau `join()`, cắt `object-cover` và bỏ áp `bw` hai lần khi xuất strip) | [x] |
| Hoàn tất 3 điểm rà soát cuối: thêm `.impeccable` vào `.prettierignore` để `npm run format:check` pass (exit 0); chuyển `member` đang ở bước `03` (`download`) quay lại bước `02` (`capture`) qua `resolveStepAfterRemoteShotSync()` khi nhận `shotSync` (`retake-all` hoặc số `shot` còn lại không đủ `slot`); bảo toàn mọi key ngoại lai trong `rooms.settings` khi `PATCH /api/rooms/{roomId}` (`k405_patch_room`) qua `sanitizeRoomSettingsRecord()` + `mergeRoomSettingsForPatch()` + `initialRawRoomSettings`; bổ sung unit test cho cả 3 điểm | [x] |
| Rà soát sâu và xử lý lỗi race/biên: thêm `mergeMonotonicRoomSyncSettings()` và cờ `pendingHostPersistCountRef` tránh snapshot DB cũ ghi đè thao tác đang gửi của `host` hoặc tụt ngược `readyResetNonce`/`shotSync.revision`; đọc lại `rooms.settings` mới nhất trước khi `PATCH` và khóa cập nhật `rawRoomSettingsRef` khi `toggleRoomLock` chạy song song; ưu tiên `hostIdentity` trước `attributes.role` trong `computeBoothCameraGrid()` và `BoothCaptureStep`; hủy `autoTimerRef` khi `host` hoàn tác hoặc xóa `slot`; loại phần tử `undefined` và số không hữu hạn trong `sanitizeRoomSettingsRecord()`; bỏ class tuỳ ý `max-w-[85%]` sang `max-w-5/6`; đồng bộ lại `README.md` và `screens.md` | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: 0 errors (exit 0; 372 warnings từ file bên ngoài trong `.agent/skills/impeccable/scripts/`)
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `53 passed | 4 skipped (57)` test files, `485 passed | 4 skipped (489)` tests (6.58s; gồm 21 tests trong `modules/room/room-lobby-flow.test.tsx`)
- `npm run build`: `✓ Compiled successfully in 4.1s`, `Finished TypeScript in 8.9s`, `✓ Generating static pages using 15 workers (17/17) in 1521ms` (exit 0)

**Cần follow-up:** kiểm thử end-to-end 2–8 trình duyệt với LiveKit và Supabase local đang chạy, rồi hoàn tất `K5-08` responsive mobile/laptop.

### 2026-12-02 (16:08): Nối adapter `real`, gọi API Gói 4, lấy `role` từ server và sửa route `roomId`

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Cập nhật `modules/room/room-api.ts` bỏ mock fallback, bắt lỗi theo HTTP status (`400`/`401`/`403`/`404`/`409`/`500`/`503`), bổ sung action gọi đủ API Gói 4 (`livekit-token`, `PATCH /api/rooms/[roomId]`, `kick`, `host`, `leave`, `end`, `shot-session`), sửa `buildRoomEnterHref` dùng `roomId` UUID thay cho PIN và bỏ `?role=` khỏi URL | [x] |
| Cập nhật `modules/room/archive-lobby-hub.tsx` bỏ `DEV_LOCAL_USER_ID` và chế độ mock offline, dùng link mời chứa `roomId` và hiển thị lỗi theo HTTP status | [x] |
| Cập nhật `app/room/[id]/lobby/page.tsx` xác thực UUID, đọc `readAdapterConfig()`, xác thực user Supabase, đọc `rooms`/`room_members`/`sessions` và lấy `role` từ server (`rooms.host_id === user.id`) | [x] |
| Cập nhật `modules/room/room-lobby-flow.tsx` dùng `createAdapterSelector(adapterConfig, createRealAdapterFactories())` (`real` mặc định), đồng bộ `ROOM_CHANGED` từ Supabase DB + participant attribute `role`, gọi API thật khi lock/kick/`START_SHOT` (tạo/chọn `session` và dùng `requestId` UUID), và hiển thị `EmptyState` lỗi theo status khi kết nối thất bại | [x] |
| Cập nhật unit test (`modules/room/archive-lobby-hub.test.tsx`, `modules/room/room-lobby-flow.test.tsx`, `app/room/[id]/lobby/page.test.tsx`) và docs (`docs/modules/ui-shell/screens.md`, `docs/modules/ui-shell/README.md`) | [x] |

**Kiểm chứng:**
- `npx prettier --check "modules/room/**/*.{ts,tsx}" "app/room/**/*.{ts,tsx}"`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: 0 errors (exit 0; 372 warnings từ file bên ngoài trong `.agent/skills/impeccable/scripts/`)
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `52 passed | 4 skipped (56)` test files, `472 passed | 4 skipped (476)` tests (4 integration test local skip)
- `npm run build`: `✓ Compiled successfully in 3.6s`, `Finished TypeScript in 4.9s`, `✓ Generating static pages using 15 workers (17/17) in 1375ms` (exit 0)

**Cần follow-up:** kiểm thử end-to-end 2 trình duyệt với Supabase và LiveKit local đang chạy, và tiếp tục `K5-08` kiểm tra responsive mobile/laptop.

### 2026-12-01 (17:58): Dọn giao diện sang Minimal Monochrome (Trắng – Đen – Xám) và font `Montserrat`

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Cập nhật bảng semantic token Minimal Monochrome (Light + Dark, `--radius: 0.5rem`) trong `app/globals.css`, xóa `.paper-ruled`, `.scrapbook-card-hover`, `.folder-panel-transition` và `--font-hand` | [x] |
| Cập nhật `app/layout.tsx` chỉ nạp duy nhất font `Montserrat` (`latin`, `vietnamese`) qua `--font-montserrat`, ánh xạ cho cả `--font-sans` và `--font-display` | [x] |
| Làm phẳng và tối giản `core/ui/` (`folder-tabs.tsx`, `step-bar.tsx`, `button.tsx`, `card.tsx`, `app-shell.tsx`), giữ nguyên toàn bộ props/exports và touch target tối thiểu `44×44 px` | [x] |
| Bỏ toàn bộ trang trí scrapbook (`ScrapbookSideDecorations`, `rotate-*`, `✦`, `♡`, `✿`, `font-hand`, `.paper-ruled`) ở `modules/room/` (`archive-lobby-hub.tsx`, `frame-step.tsx`, `booth-step.tsx`, `result-step.tsx`, `strip-preview.tsx`, `room-lobby-flow.tsx`), `app/room/page.tsx` và `app/dev/_components/ui-sandbox.tsx`; giữ nguyên toàn bộ logic `port`, `can()` và luồng 3 tab / 3 bước | [x] |
| Cập nhật `docs/design/ui.md`, `docs/modules/ui-shell/screens.md` và unit test (`core/ui/scrapbook-components.test.tsx`, `modules/room/archive-lobby-hub.test.tsx`, `modules/room/room-lobby-flow.test.tsx`) | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: pass (exit 0)
- `npm run lint`: pass không lỗi (exit 0)
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `48 passed | 4 skipped (52)` test files, `429 passed | 4 skipped (433)` tests (6.60s)
- `npm run build`: `✓ Compiled successfully in 1773ms`, `Finished TypeScript in 8.9s`, `✓ Generating static pages using 15 workers (17/17) in 1120ms` (exit 0)

**Cần follow-up:** tiếp tục `K5-08` kiểm tra responsive mobile và laptop trên bộ giao diện Minimal Monochrome mới.

### 2026-12-01 (12:01): K5-04 Sảnh tạo room, vào room ("Our Archive")

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Xây dựng `ArchiveLobbyHub`, `ArchiveLobbyHubView`, bộ tạo QR SVG (`encodeQrMatrix`, `RoomQrCode`), action gọi `POST /api/rooms` và `POST /api/rooms/join` kèm fallback mock offline và kiểm tra quyền qua `can()` trong `modules/room/`, export qua `modules/room/index.ts` | [x] |
| Gắn `ArchiveLobbyHub` vào `app/page.tsx` và `app/room/page.tsx` (chỉ import từ `@/modules/room` và `@/core/ui`), điều hướng vào `/room/[id]/lobby` | [x] |
| Cập nhật `docs/modules/ui-shell/screens.md`, `docs/modules/ui-shell/README.md` và viết 13 unit test Vitest (`modules/room/archive-lobby-hub.test.tsx`) | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: pass không lỗi (exit 0), tuân thủ `eslint-plugin-boundaries` và `react-hooks/set-state-in-effect`
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `48 passed | 4 skipped (52)` test files, `429 passed | 4 skipped (433)` tests (gồm 13 tests mới trong `modules/room/archive-lobby-hub.test.tsx`, 5.45s)
- `npm run build`: `✓ Compiled successfully in 1963ms`, `Finished TypeScript in 5.8s`, `✓ Generating static pages using 15 workers (17/17) in 1220ms`, sinh static `/` (`○`) và `/room` (`○`) (exit 0)

**Cần follow-up:** cập nhật trạng thái `K5-04` trên Google Sheet "Checklist khung".

### 2026-12-01 (12:03): K5-06 Lobby và khung luồng chụp 3 bước (mock `RoomPort`, `RoomBus`, `MediaSource`)

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Dựng các component luồng 3 bước (`01 Chọn khung ảnh` → `02 Chụp ảnh` → `03 Tải về máy`) trong `modules/room/`, export qua `modules/room/index.ts` | [x] |
| Tạo route `app/room/[id]/lobby/page.tsx` nối mock `RoomPort`, `RoomBus`, `MediaSource` và `can()` | [x] |
| Cập nhật `docs/modules/ui-shell/screens.md`, `docs/modules/ui-shell/README.md` và viết unit test Vitest (`modules/room/room-lobby-flow.test.tsx`, `app/room/[id]/lobby/page.test.tsx`) | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: pass không lỗi (exit 0), tuân thủ `eslint-plugin-boundaries` và không gọi thẳng LiveKit SDK hay `navigator.mediaDevices`
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `48 passed | 4 skipped (52)` test files, `429 passed | 4 skipped (433)` tests (gồm 9 tests mới trong `modules/room/room-lobby-flow.test.tsx` và 1 test trong `app/room/[id]/lobby/page.test.tsx`, 5.42s)
- `npm run build`: `✓ Compiled successfully in 3.7s`, `Finished TypeScript in 11.3s`, `✓ Generating static pages using 15 workers (17/17) in 1269ms`, sinh route `/room/[id]/lobby` (`◐` Partial Prerender) (exit 0)

**Cần follow-up:** cập nhật trạng thái `K5-06` trên Google Sheet "Checklist khung".

### 2026-12-01 (11:51): Chuyển Design System sang Scrapbook / Paper Archive (`FolderTabs`, `StepBar`, `AppShell`)

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Cập nhật bảng semantic token Scrapbook / Paper Archive (Light + Dark), `--font-hand`, `.paper-ruled`, `.scrapbook-card-hover`, `.folder-panel-transition` trong `app/globals.css` | [x] |
| Cập nhật `app/layout.tsx` nạp `Inter`, `Playfair_Display`, `Dancing_Script` (`latin`, `vietnamese`; chọn `Dancing_Script` vì `Caveat` trên Google Fonts không có subset `vietnamese`) | [x] |
| Tạo `FolderTabs` (`core/ui/folder-tabs.tsx`) và `StepBar` (`core/ui/step-bar.tsx`), export qua `core/ui/index.ts` và bổ sung preview trong `/dev/ui` | [x] |
| Cập nhật điều hướng `AppShell` (`core/ui/app-shell.tsx`) thành 3 mục `Trang chủ` (`/`), `Chụp ảnh` (`/room`), `Thư viện` (`/gallery`) | [x] |
| Cập nhật `docs/design/ui.md`, `docs/modules/ui-shell/README.md` và bổ sung unit test (`core/ui/scrapbook-components.test.tsx`, `core/ui/app-shell.test.tsx`, `app/dev/dev-sandbox.test.tsx`) | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: pass không lỗi (exit 0), tuân thủ `eslint-plugin-boundaries`
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `45 passed | 4 skipped (49)` test files, `406 passed | 4 skipped (410)` tests (gồm 5 tests mới trong `core/ui/scrapbook-components.test.tsx`, 6.42s)
- `npm run build`: `✓ Compiled successfully in 1656ms`, `Finished TypeScript in 7.5s`, `✓ Generating static pages using 15 workers (15/15) in 1068ms` (exit 0)

**Cần follow-up:** tiếp tục `K5-04` sảnh tạo room, vào room trên nền giao diện Scrapbook mới.

### 2026-11-30 (22:52): K5-07 Trang lỗi, trạng thái mạng và hướng dẫn bật camera

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Tạo `EmptyState`, `OfflineBanner` (tích hợp vào `AppShell`) và `CameraPermissionGuide` trong `core/ui/`, export qua `core/ui/index.ts` | [x] |
| Dựng trang `app/not-found.tsx` (404) và `app/error.tsx` (500 runtime error boundary) | [x] |
| Cập nhật `docs/design/ui.md`, `docs/modules/ui-shell/README.md` và bổ sung preview vào `/dev/ui` | [x] |
| Viết unit test Vitest cho `core/ui/` mới và trang `not-found.tsx`, `error.tsx` | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: pass không lỗi (exit 0), tuân thủ `eslint-plugin-boundaries`
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `44 passed | 4 skipped (48)` test files, `401 passed | 4 skipped (405)` tests (gồm 10 tests mới trong `core/ui/status-states.test.tsx` và 4 tests mới trong `app/error-pages.test.tsx`, 5.96s)
- `npm run build`: `✓ Compiled successfully in 1994ms`, `Finished TypeScript in 11.2s`, `✓ Generating static pages using 15 workers (15/15) in 1675ms`, sinh static `/_not-found` (`○`) (exit 0)

**Cần follow-up:** cập nhật trạng thái `K5-07` trên Google Sheet "Checklist khung".

### 2026-11-28 (23:52): K5-05 Trang `/dev/*` chạy bằng mock

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Tạo environment guard ẩn `/dev/*` trên `production` (`app/dev/layout.tsx`, `app/dev/_lib/dev-guard.ts`) | [x] |
| Tạo trang danh mục `/dev` (`app/dev/page.tsx`) và route `/dev/[module]` (`app/dev/[module]/page.tsx`) | [x] |
| Xây dựng sandbox `ui`, `room` (nối `createMockRealtime` + `createMockMediaSource`), `canvas`, `filter` | [x] |
| Viết unit test Vitest cho guard môi trường và các sandbox `/dev/*` (`app/dev/dev-sandbox.test.tsx`) | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: pass không lỗi (exit 0), tuân thủ `eslint-plugin-boundaries`
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `42 passed | 4 skipped (46)` test files, `387 passed | 4 skipped (391)` tests (gồm 11 tests mới trong `app/dev/dev-sandbox.test.tsx`, 4.32s)
- `npm run build`: `✓ Compiled successfully in 2.0s`, `Finished TypeScript in 4.7s`, `✓ Generating static pages using 15 workers (15/15) in 1093ms`, sinh route động `/dev` (`ƒ`) và `/dev/[module]` (`◐`) (exit 0)

**Cần follow-up:** cập nhật trạng thái `K5-05` trên Google Sheet "Checklist khung".

### 2026-11-28 (23:37): K5-03 Đăng nhập, đăng ký và route guard

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Cài `react-hook-form`, `@hookform/resolvers`, `zod` cho form validation | [x] |
| Dựng trang `/login` và `/register` trong `app/(auth)/` nối qua `AuthPort`, kết nối `AuthShell` vào `AppShell` | [x] |
| Mở rộng auth guard trong `proxy.ts` và bổ sung test trong `proxy.test.ts` | [x] |
| Cập nhật `docs/modules/ui-shell/screens.md` và viết unit test Vitest cho auth form (`app/(auth)/auth-forms.test.tsx`) | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: pass không lỗi (exit 0), tuân thủ `eslint-plugin-boundaries`
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `41 passed | 4 skipped (45)` test files, `376 passed | 4 skipped (380)` tests (gồm 19 tests trong `proxy.test.ts` và 10 tests trong `app/(auth)/auth-forms.test.tsx`, 4.47s)
- `npm run build`: `✓ Compiled successfully in 1841ms`, `Finished TypeScript in 4.7s`, `✓ Generating static pages using 15 workers (13/13) in 787ms`, sinh static `/login`, `/register` và `Proxy (Middleware)` (exit 0)

**Cần follow-up:** cập nhật trạng thái `K5-03` trên Google Sheet "Checklist khung".

### 2026-11-28 (23:02): K5-02 Layout và navigation shell

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Xây dựng `ThemeProvider` và `ThemeToggle` hỗ trợ light/dark trong `core/ui/theme.tsx` | [x] |
| Xây dựng `AppShell` (Sticky Header, Mobile Navigation Drawer, User Profile Avatar menu, Footer) trong `core/ui/app-shell.tsx` | [x] |
| Tích hợp `THEME_INIT_SCRIPT`, `ThemeProvider` và `AppShell` vào `app/layout.tsx` | [x] |
| Cập nhật `docs/design/ui.md`, `docs/modules/ui-shell/README.md` và viết unit test Vitest (`core/ui/app-shell.test.tsx`) | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: pass không lỗi (exit 0), tuân thủ `eslint-plugin-boundaries`
- `npm run typecheck`: `next typegen && tsc --noEmit` — `✓ Types generated successfully` (exit 0)
- `npm test`: `40 passed | 4 skipped (44)` test files, `348 passed | 4 skipped (352)` tests (gồm 10 tests mới trong `core/ui/app-shell.test.tsx`, 3.92s)
- `npm run build`: `✓ Compiled successfully in 4.0s`, `Finished TypeScript in 10.1s`, `✓ Generating static pages using 15 workers (11/11) in 747ms` (exit 0)

**Cần follow-up:** cập nhật trạng thái `K5-02` trên Google Sheet "Checklist khung"; truyền `user` và `onSignOut` thật vào `AppShell` khi làm `K5-03`.

### 2026-11-28 (18:21): K5-01 Design system và bộ component nền tảng

**Người / agent:** Quân / Antigravity

| Việc | Trạng thái |
|---|---|
| Tạo `docs/design/ui.md` và liên kết trong `docs/architecture.md` | [x] |
| Cấu hình token màu light/dark (`app/globals.css`) và font (`app/layout.tsx`) | [x] |
| Xây dựng 8 component nền tảng và `cn()` trong `core/ui/`, export qua `core/ui/index.ts` | [x] |
| Viết unit test Vitest cho `core/ui/` (`core/ui/index.test.tsx`) | [x] |

**Kiểm chứng:**
- `npm run format` và `npm run format:check`: `All matched files use Prettier code style!` (exit 0)
- `npm run lint`: pass không lỗi (exit 0), tuân thủ `eslint-plugin-boundaries`
- `npm run typecheck`: `next typegen && tsc --noEmit` pass (exit 0)
- `npm test`: `6 passed (6)` test files, `54 passed (54)` tests (gồm 12 tests trong `core/ui/index.test.tsx`, 1.78s)
- `npm run build`: `✓ Compiled successfully in 2.0s`, `Finished TypeScript in 4.4s`, `✓ Generating static pages using 6 workers (5/5) in 1353ms` (exit 0)

**Cần follow-up:** cập nhật trạng thái `K5-01` trên Google Sheet "Checklist khung"; dựng trang duyệt component `/dev/ui` ở `K5-05`.

### 2026-11-19: Tạo khung

**Người / agent:** Dũng / Claude

| Việc | Trạng thái |
|---|---|
| Tạo `docs/modules/ui-shell/` từ `_template/` | [x] |

**Kiểm chứng:** không có code.

**Cần follow-up:** người phụ trách Gói 5 điền mục 4 và README.

## 4. Phụ thuộc và câu hỏi đang chờ

| Ngày | Nội dung | Chờ ai |
|---|---|---|
| 2026-11-19 | File Figma có Variables light/dark, text style, component có variant | Người thiết kế |

## Cập nhật thế nào

1. Bắt đầu phiên: đọc mục 1 và 2, chọn một việc `[ ]` hoặc `[!]`, đổi thành `[~]`.
2. Thêm mục mới vào đầu mục 3, ghi giờ bắt đầu và người / agent.
3. Xong việc: chạy lệnh kiểm chứng trong DoD, dán kết quả vào "Kiểm chứng". Chỉ đổi `[x]` khi kiểm chứng qua.
4. Cập nhật mục 2 và trạng thái trên Google Sheet.
5. Gặp điều chưa chốt: ghi vào mục 4, không tự chọn.
