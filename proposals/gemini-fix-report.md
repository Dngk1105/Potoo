# Báo cáo sửa lỗi nhánh `feat/photobooth-core`

## Bảng theo dõi

| Lỗi | Trạng thái | Commit | Test chứng minh | Chưa kiểm được gì |
|---|---|---|---|---|
| 1 | đã sửa | `fc55f87` | `tests/rls/g-a-permissions.sql`, `tests/rls/c3-session.sql`, `tests/rls/four-users.sql` (E07) | — |
| 2 | đã sửa | `f4f821d` | `app/api/strips/route.test.ts` (ký chỉ asset được `can_use_asset` cho phép), `tests/rls/g-a-permissions.sql`, `e2e/frame-upload.spec.ts` | — |
| 3 | đã sửa | `9520091` | `app/api/strips/[stripId]/route.test.ts` (PATCH strip chung trả 403 trước khi chạm Storage); đã xoá `app/api/sessions/[sessionId]/strips/route.ts` | — |
| 19 | đã sửa | `f4f821d` | `app/api/strips/route.test.ts` (người bị block không có session trả 403) | — |
| 32 | đã sửa | `9af3325` | `app/api/rooms/[roomId]/sessions/route.test.ts` (`SESSION_LIMIT` -> 409) | — |
| 36 | đã sửa | `fc55f87` | `tests/rls/g-a-permissions.sql` (`k405_join_room` trả `PENDING` khi `settings = '{}'`) | — |
| 9 | đã sửa | `b08b6ac` | `modules/room/state/room-connection.test.ts` (tắt cam/rút cam tự bỏ READY và gửi `PRESENCE`), `e2e/booth.spec.ts` | — |
| 10 | đã sửa | `7214f03` | `app/api/livekit-reconcile.test.ts` (lưu `disconnected_at`, không đá host vừa F5 trong 20s), `e2e/leave.spec.ts` | — |
| 11 | đã sửa | `7214f03` | `app/api/livekit-reconcile.test.ts` (`dropAbsent` gọi `liveKit.remove` sau `k405_drop_member`) | — |
| 12 | đã sửa | `b08b6ac` | `modules/room/state/room-connection.test.ts` (`info.status === "ended"` tắt cam/mic và rời call), `e2e/leave.spec.ts` | — |
| 30 | đã sửa | `848fa00` | `app/api/rooms/[roomId]/livekit-token/route.test.ts` (phòng `locked` vẫn cấp token cho member) | — |
| 35 | đã sửa | `b08b6ac` | `modules/room/state/room-connection.test.ts` (`onParticipants` cùng tập người gọi `sendPresence(true)`) | Không đổi `core/contracts/` |
| 13 | đã sửa | `1d2b697` | `modules/booth/logic/again.test.ts`, `modules/lobby/logic/again-invite.test.ts` (popup lobby `READY` / `Để sau`, refit draft 2→3 người frame 6 slot, về lobby khi không chia đều), `e2e/booth.spec.ts` | — |
| 14 | đã sửa | `1d2b697` | `modules/booth/logic/again.test.ts`, `modules/booth/ui/again-controls.test.tsx`, `modules/lobby/logic/again-invite.test.ts` (`Chờ host bắt đầu`, `StartDialog` tính `wantsAgain` là READY, host tự bấm bắt đầu) | — |
| 15 | đã sửa | `1d2b697` | `modules/booth/ui/again-controls.test.tsx` (khoá nút Chụp tiếp khi cam tắt hoặc mất kết nối) | — |
| 20 | đã sửa | `49597a8` | `modules/booth/state/booth-run.test.ts` (`shoot()` chờ `fetchSession()` xong rồi mới quyết định `turns` / chụp mask `shared`) | — |
| 7 | đã sửa | `25e945a` | `modules/strip/ui/shot-image.test.tsx` (`ShotImage` lọc `accessory.asset` qua `assetUrlOf`, bỏ URL ngoài) | — |
| 22 | đã sửa | `560d4ac` | `modules/strip/logic/edit.test.ts` (đổi slot `turns` draft giữ `round = 1, 2`; strip đã chụp giữ `swapSlots`), `e2e/turns.spec.ts` | — |
| 23 | đã sửa | `25e945a` | `modules/strip/ui/draw-strip.test.ts` (`drawShot` bỏ clip theo khung layer, chỉ giữ clip theo slot) | — |
| 8 | đã sửa | `20e49a5` | `core/adapters/real/realtime.test.ts` (gán `srcObject` trực tiếp cho track worker, bỏ qua `adaptiveStream`, gọi `setEnabled(true)` và không hạ chất lượng xuống `MEDIUM`), `modules/room/state/media-elements.test.ts` (`left:0; opacity:0.01`) | Chưa đo trực tiếp với worker Python thật phát vào LiveKit trên trình duyệt (chưa bật cờ `NEXT_PUBLIC_WORKER_ENABLED=1` và tiến trình worker) |
| 16 | đã sửa | `80e2ef2` | `modules/booth/ui/booth-stage.test.tsx` (`BoothStage` truyền `processed: connection.processedVideo(userId)` cho `GroupStage`) | Chưa đo trực tiếp với worker thật lúc chụp |
| 18 | đã sửa | `80e2ef2`, `3b47ddc` | `services/effect-worker/tests/test_pure.py` (`letterbox_frame` giữ tỉ lệ 9:16 + viền đen mask 0), `modules/group-slot/logic/processed.test.ts` (`letterboxFace` đổi toạ độ `anchor` 9:16 sang 16:9) | Chưa thử camera điện thoại dọc thật với worker thật |
| 24 | đã sửa | `3b47ddc` | `services/effect-worker/tests/test_pure.py` (`test_run_room_waits_for_executor_before_closing_segmenter`) | — |
| 26 | đã sửa | `3b47ddc` | `services/effect-worker/tests/test_pure.py` (`test_run_room_disconnects_when_publish_fails`) | — |
| 27 | đã sửa | `3b47ddc` | `services/effect-worker/tests/test_pure.py` (`test_run_job_anchors_lease_to_renew_start`) | — |
| 17 | đã sửa | `c49f406` | `app/api/livekit/webhook/route.test.ts` (`dropJobsIfEmpty` chờ 20s trong `after()`), `modules/effects/ui/server-processing.tsx` đồng bộ lại khi reconnect | — |
| 34 | đã sửa | `80e2ef2` | `modules/group-slot/logic/mask.test.ts` (`keepConnectedRgba` lọc người đi ngang trên mask của worker trong `live-cut.ts`) | — |
| 4 | đã sửa | `c49f406` | `app/api/worker/worker-routes.test.ts` (`claim` trả 204, `renew` trả 410 khi `NEXT_PUBLIC_WORKER_ENABLED` tắt) | — |
| 5 | đã sửa | `20e49a5` | `core/adapters/real/realtime.test.ts` (bỏ track worker nếu `attributes.role !== "worker"` hoặc `attributes.userId !== owner`) | Giới hạn tin cậy theo Dũng chốt #4: worker chạy trên máy nhóm có quyền subscribe room LiveKit; chỉ chặn giả danh người khác |
| 6 | đã sửa | `c49f406` | `app/api/rooms/[roomId]/processing/route.test.ts`, `app/api/worker-reconcile.test.ts`, `tests/rls/e6-worker.sql` (`k408_set_processing` trả `jobId` đã xoá; API & `dropJobsIfEmpty` gọi `liveKit.remove`) | Thu hồi khoá máy worker (`revoked_at`) vẫn dừng ở lần `renew` kế tiếp (401) |
| 33 | không làm | — | — | Theo `gemini-fix.md` / `gemini-triage.md` (app luôn dùng UUID chữ thường) |
| 21, 25, 28, 29, 31 | không làm | — | — | Gói F, theo `gemini-fix.md` không làm |

### Test cũ đã cập nhật do luật thay đổi
- **Gói A**:
  - `tests/rls/c3-session.sql`: đổi điều kiện `not has_column_privilege('authenticated', 'public.sessions', 'started_at', 'insert')` thành `has_column_privilege(...)` do G1 thu hồi quyền insert trực tiếp.
  - `tests/rls/four-users.sql`: đổi E07 mong đợi `0` dòng thay vì `1` dòng do G1 thu hồi quyền insert trực tiếp vào `public.rooms`.
  - `tests/rls/c2-room.sql`, `tests/rls/c3-session.sql`, `tests/rls/concurrency.mjs`, `tests/rls/e7-frames.sql`, `tests/rls/l5-turns.sql`: truyền rõ `'{"approveJoins":false}'` khi tạo phòng mở vì G36 đổi mặc định thiếu `approveJoins` sang `true` theo Vòng 15.
- **Gói B**:
  - `app/api/rooms/[roomId]/livekit-token/route.test.ts`: đổi case phòng `locked` từ 409 sang 200 theo G30 (`reconcileJoined` chỉ đuổi khi `ended`).
- **Gói E**:
  - `core/adapters/real/realtime.test.ts`: bổ sung `userId: "peer"` vào `attributes` của worker trong test cũ theo G5.
  - `app/api/worker/worker-routes.test.ts`: bật `NEXT_PUBLIC_WORKER_ENABLED="1"` trong `beforeEach` cho các case claim/renew bình thường theo G4.
  - `app/api/livekit/webhook/route.test.ts`: đổi test `participant_left` kiểm tra `dropJobsIfEmpty` chạy sau 20s trong `after()` theo G17.

## Kết quả lệnh kiểm chứng

### Sau Gói E (kết quả cuối cùng)
- `npm run check`:
  - `npm run lint`: `✖ 1 problem (0 errors, 1 warning)` (cảnh báo cũ ở `core/ui/app-shell.tsx:211`, 0 lỗi/cảnh báo ở toàn bộ file đã sửa)
  - `npm run typecheck`: `✓ Types generated successfully` (exit 0)
  - `npm test`: `Test Files  84 passed | 3 skipped (87)`, `Tests  672 passed | 3 skipped (675)`
- `pytest` worker (`services/effect-worker/tests`): `9 passed in 2.51s`
- `npm run db:check`: `check-migrations: ok (base origin/dev, latest 20261129120000).`
- `npm run test:rls`: `2 of 19 file(s) failed` — 17/19 file PASS (gồm `g-a-permissions.sql`, `e6-worker.sql`, `e6-worker-race.mjs`, `c2-room.sql`, `c3-session.sql`, `c4-strip.sql`, `c6-entry.sql`, `concurrency.mjs`, `e3-look.sql`, `e7-frames.sql`, `f1-room-queue.sql`, `k406-personal.sql`, `l5-turns.sql`, `room-settings.sql`, `start-shot-events.sql`, `strip-visibility.sql`, `strip-write-guards.sql`); chỉ 2 file đỏ sẵn do dữ liệu local cũ (`tests/rls/four-users.sql`, `tests/rls/k406-k407-lifecycle.sql`).
- `npx playwright test`: `19 passed, 1 failed (8.9m)` — cùng 1 spec `e2e/shared.spec.ts:43` timeout 5000ms chờ `[data-slot="countdown"]` (đang ở bước pose `"Ném tuyết vào camera"` do MediaPipe WASM đẩy tổng `BETWEEN_MS + POSE_MS` vượt nhẹ 5s); 19/20 spec còn lại đều PASS.

### Sau Gói D
- `npm run check`: `0 errors, 1 warning`, typecheck OK, `Test Files 83 passed | 3 skipped (86)`, `Tests 663 passed | 3 skipped (666)`
- `npx playwright test`: `19 passed, 1 failed (9.7m)` — `e2e/shared.spec.ts:43` timeout 5000ms chờ `[data-slot="countdown"]` (ảnh chụp `error-context.md` cho thấy máy đang ở bước pose `"Ném tuyết vào camera"` / `"Chuẩn bị nhé…"` do MediaPipe WASM đẩy tổng `BETWEEN_MS + POSE_MS` vượt nhẹ 5s; chạy riêng vẫn timeout 5s đúng dòng đó). Toàn bộ 19 spec khác xanh.

## Đợt cuối

Gemini hết hạn mức giữa chừng; Claude làm nốt ngày 2026-12-10. Chỉ chạy test của file đã sửa, chưa chạy `npm run check` toàn bộ, `test:rls`, Playwright (phiên điều phối chạy một lần cuối).

**Kiểm tiến độ:** index có 5 file `MM` (`app/api/strips/[stripId]/route.ts`, `route.test.ts`, `devices.test.ts`, `draw-strip.ts`, `modules/theme/index.ts`) là bản cũ ngược với HEAD; file trên đĩa trùng HEAD. Đã `git restore --staged` từng file, không đổi nội dung. `draw-strip.ts` còn nguyên bản sửa PNG của `365e2e9` (diff từ `365e2e9` tới HEAD chỉ thêm `safeCanvasSize` của G28). Phần dở thật của Gemini là lỗi 31.

| Việc | Trạng thái | Commit | Test chứng minh | Chưa kiểm được gì |
|---|---|---|---|---|
| G21 | đã sửa (Gemini), đã đọc lại diff | `3b6d6ed` | `booth-run.test.ts` xanh | Chưa thử mạng thật |
| G25 | đã sửa (Gemini), nút "Bật tiếng" | `a77503f` | `booth-stage.test.tsx`, `sound.test.ts` xanh | Chưa thử iPhone thật |
| G28 | đã sửa (Gemini): server từ chối quá lớn hoặc số vô lý; client giới hạn canvas, strip cũ vẫn vẽ được | `3494bf8` | `route.test.ts`, `draw-strip.test.ts` xanh | Chưa thử strip cũ thật từ cloud; giới hạn 4000 px, 16 triệu điểm ảnh, 256 KB là số tự chọn |
| G29 | đã sửa (Gemini): đổi cam bị dừng giữa chừng không mở lại cam cũ | `640de7a` | `devices.test.ts` xanh | Chưa thử máy hai cam thật |
| G31 | đã sửa (hoàn thiện phần dở của Gemini): shot trong hàng đợi bị xoá khi Storage trả 400/403/404 hoặc cũ hơn 1 giờ; record cũ không có `createdAt` vẫn hợp lệ | `e42f817` | `supabase-storage-queue.test.ts` (12 test xanh, gồm 4 ca mới); eslint 0 lỗi; đã bỏ một dòng suppression cũ của `supabase-storage.ts` | Chưa thử IndexedDB trên máy thật |
| E9 `/cluster` | đã làm | `0b858e0` | `app/api/cluster/route.test.ts` 4 test xanh: 401 khi chưa đăng nhập, 404 khi tắt cờ, đúng kết quả, không có trường cấm (hash khoá, id, room, user); eslint, tsc không lỗi | Chưa mở trang trên trình duyệt (không thêm e2e); chưa thử với máy worker thật. Việc chuyển máy hiện là "việc đang chờ máy" (lease hết hạn hoặc máy tắt), mã 4 ký tự đầu của id việc |
| F3, F5, F6, F2 | đã viết | commit "docs(proposals): main checklist…" | `scripts/measure-session.mjs` chạy được trên local; kết quả dán vào `proposals/measure.md`; eslint sạch | Chưa diễn tập kịch bản demo; checklist chưa chạy trên cloud; số đo là từ test tự động, không phải người thật |

**Tự quyết:**
- `/cluster` dùng `NEXT_PUBLIC_WORKER_ENABLED` như API (404 khi tắt). Máy bị thu hồi (`revoked_at`) không hiện. "Đang bật" = `last_seen_at` trong 15 giây.
- `measure-session.mjs` gọi `psql` trong container qua biến `DOCKER_BIN` (mặc định `docker`) để không thêm suppression lint.
- Không đụng file của lane8. Không sửa `progress.md`, `docs/`.
