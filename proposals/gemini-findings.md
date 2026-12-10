# Kết quả kiểm tra độc lập nhánh `feat/photobooth-core`

Tổng cộng **36 lỗi** (7 nghiêm trọng, 18 vừa, 11 nhẹ), sắp xếp theo mức độ từ nặng đến nhẹ.

## Tổng quan theo 6 nhóm đã soi

| # | Nhóm | Lỗi tìm thấy | Các file chính đã đọc |
| --- | --- | --- | --- |
| 1 | Session và chụp | 5 (#20, #21, #31, #32, #33) | `supabase/migrations/20261126*`–`20261210*`, `app/api/sessions/*`, `app/api/rooms/*`, `app/api/start-shot*`, `modules/booth/*` |
| 2 | Quyền xem và sửa | 5 (#1, #2, #3, #19, #36) | Toàn bộ RLS/RPC trong `supabase/migrations/*`, `app/api/strips/*`, `app/api/sessions/[sessionId]/strips/route.ts`, `core/adapters/real/supabase-storage.ts`, `core/auth/index.ts` |
| 3 | Call và rớt mạng | 7 (#9, #10, #11, #12, #29, #30, #35) | `modules/room/state/*`, `modules/room/ui/*`, `modules/room/logic/settings.ts`, `app/api/livekit*`, `app/api/rooms/[roomId]/livekit-token/route.ts`, `core/adapters/real/realtime.ts`, `core/adapters/real/room-packet.ts` |
| 4 | Chụp tiếp | 3 (#13, #14, #15) | `modules/booth/ui/again-controls.tsx`, `modules/booth/logic/again.ts`, `modules/booth/ui/booth-screen.tsx`, `modules/booth/ui/booth-result.tsx`, `modules/room/logic/presence.ts`, `modules/lobby/ui/start-dialog.tsx`, `modules/lobby/ui/lobby-screen.tsx`, `modules/lobby/state/use-draft.ts` |
| 5 | Worker | 11 (#4, #5, #6, #8, #16, #17, #18, #24, #26, #27, #34) | `app/api/worker/*`, `app/api/worker-machine.ts`, `app/api/worker-identity.ts`, `app/api/rooms/[roomId]/processing/route.ts`, `app/api/livekit-server.ts`, `app/api/livekit-reconcile.ts`, `supabase/migrations/20261210210000_e6_worker.sql`, `modules/effects/ui/server-processing.tsx`, `modules/booth/ui/booth-stage.tsx`, `modules/group-slot/vision/live-cut.ts`, `services/effect-worker/potoo_worker/*` |
| 6 | Strip và hiệu ứng | 5 (#7, #22, #23, #25, #28) | `modules/strip/*`, `modules/studio/*`, `modules/effects/*`, `modules/group-slot/*`, `modules/theme/*`, `modules/gallery/*`, `core/vision/index.ts`, `app/room/[id]/(call)/studio/room-studio.tsx` |

*Đã kiểm tra và xác nhận an toàn:* hai shot cuối tới cùng lúc được tuần tự hoá qua khoá `rooms ... for update` trong `k407_shot_guard` trước `k407_shot_added` nên không ra hai strip; người rời/kick/block giữa session huỷ session đúng qua `k407_member_changed`; `sendMask` gọi trực tiếp `supabase.storage` nên `isShot()` trong `supabase-storage.ts` không chặn `.mask.png`; `k408_drop_jobs_of_member` và `k408_drop_jobs_of_room` chỉ chạy từ `service_role` do các policy ghi trực tiếp trên `room_members`/`rooms` đã bị drop.

---

### 1. Chính sách `rooms_insert` (và `sessions_insert`) còn mở cho `authenticated`, cho phép vượt hàng đợi tạo room và đọc lậu frame private của người khác
- Mức: nghiêm trọng
- Chắc chắn: chắc
- Ở đâu: `supabase/migrations/20261126154256_rls_policies.sql:44-45`, `supabase/migrations/20261126154252_shared_functions.sql:123-130`, `supabase/migrations/20261210100000_c3_session.sql:16-17`
- Kịch bản: User đăng nhập dùng JWT `authenticated` gọi thẳng PostgREST `INSERT INTO public.rooms (host_id, pin, frame_id)` với `frame_id` là UUID frame private của người khác (vượt hoàn toàn `k405_queue_room` giới hạn sức chứa room). Tiếp theo user gọi `POST /api/rooms/join` bằng `roomId` để tự thêm mình vào `room_members` (vì là `host_id` nên bỏ qua `approveJoins`). Lúc này `can_use_asset(frame_id)` trả `true` do `r.frame_id = a.id and is_room_member(r.id)` đúng, nên đọc được dòng `assets` và tải file `assets/{victimId}/{frameId}.png` qua policy `media_select`. Tương tự, `grant insert (id, room_id, frame_id, started_at) on public.sessions to authenticated` cho phép host chèn thẳng session gắn `frame_id` private của người khác và vượt trần `maxSessions`.
- Bằng chứng:
```sql
-- supabase/migrations/20261126154256_rls_policies.sql:44-45
create policy rooms_insert on public.rooms
  for insert to authenticated with check (host_id = auth.uid());
-- supabase/migrations/20261126154252_shared_functions.sql:123-126
        or exists (
          select 1 from public.rooms r
          where r.frame_id = a.id and public.is_room_member(r.id, p_user_id)
        )
```
- Sửa thế nào: Tạo migration mới `drop policy rooms_insert on public.rooms`, `drop policy sessions_insert on public.sessions`, và thu hồi quyền `insert` trên `public.rooms` và `public.sessions` khỏi `authenticated` (mọi tạo room và session đều đi qua RPC của `service_role`).

### 2. `GET /api/strips` ký URL Storage bằng `service_role` cho mọi đường dẫn `assets/...` nằm trong `canvas_json` mà không kiểm tra `can_use_asset`
- Mức: nghiêm trọng
- Chắc chắn: chắc
- Ở đâu: `app/api/strips/route.ts:27-44`, `app/api/strips/route.ts:219-222`, `app/api/strips/[stripId]/route.ts:33-34`
- Kịch bản: User sở hữu bất kỳ strip cá nhân (hoặc shared strip) nào gửi `PATCH /api/strips/{stripId}` với `canvasJson` đặt `frame.overlay` (hoặc `decor[].asset`, `slots[].scene.background`) thành `assets/{victimId}/{privateFrameId}.png` (`PATCH` chỉ kiểm tra `canvasJson` là object có key `version`). Sau đó gọi `GET /api/strips?stripId={stripId}`: server nhận đường dẫn khớp `/^assets\/[\w/-]+\.\w+$/` rồi gọi `admin.storage.from("media").createSignedUrl(path, 3600)` bằng `service_role`, bỏ qua hoàn toàn RLS `media_select` và `can_use_asset`, trả về signed URL tải thẳng frame private của người khác.
- Bằng chứng:
```ts
// app/api/strips/route.ts:34-38, 219-222
  const add = (value: unknown) => {
    if (typeof value === "string" && /^assets\/[\w/-]+\.\w+$/.test(value)) out.add(value);
  };
  add(d?.frame?.overlay);
          ...assetPaths(row.canvas_json).map(async (path) => {
            const url = await urlOf(path, false);
            if (url) assetUrls[path] = url;
          }),
```
- Sửa thế nào: Chỉ ký các đường dẫn `assets/...` bằng `supabase` của chính user (đi qua RLS `media_select`), hoặc kiểm tra `can_use_asset` cho từng asset ID trước khi ký bằng `admin`.

### 3. Route cũ `POST /api/sessions/[sessionId]/strips` và nhánh sửa shared strip của `PATCH /api/strips/[stripId]` vẫn mở: người vào sau tạo được strip gắn vào session cũ, và member sửa đè được shared strip của cả phòng
- Mức: nghiêm trọng
- Chắc chắn: chắc
- Ở đâu: `app/api/sessions/[sessionId]/strips/route.ts:41-80`, `supabase/migrations/20261127092915_k406_personal_strip.sql:18-26`, `app/api/strips/[stripId]/route.ts:45-78`
- Kịch bản: User C vào room sau khi Session 1 đã kết thúc (có trong `room_members`, không có trong `session_members`). C đọc `sessionId` qua RLS `sessions_select`, rồi gọi `POST /api/sessions/{sessionId}/strips` với `kind: "personal"`. Hàm `k406_create_personal_strip` chỉ kiểm tra `room_members` nên tạo thành công strip cá nhân gắn vào Session 1 (giữ sống toàn bộ shot Session 1 khỏi `k406_cleanup` tại `20261210110000_c4_strip.sql:192-195`, đồng thời cho C một `stripId` để khai thác luôn lỗi #2). Nếu gọi `kind: "shared"`, còn tạo thêm shared strip thứ hai làm `fetchFinished(...).single()` trong `modules/booth/data/session.ts:27-32` bị lỗi. Ngoài ra, dù `proposals/ux-flow.md` đã bỏ chỉnh chung strip, mọi member của shared strip vẫn gọi được `PATCH /api/strips/{stripId}` (`k406_update_shared_strip`) để ghi đè `canvas_json` của cả phòng; và khi gửi `exported: true` trên shared strip, dòng 45–59 gọi `admin.storage.from("media").info(path)` trước khi kiểm tra quyền, làm lộ sự tồn tại của `strips/{stripId}.png` (`409` vs `403`) cho user bất kỳ.
- Bằng chứng:
```sql
-- supabase/migrations/20261127092915_k406_personal_strip.sql:18-25
  perform 1 from public.room_members
    where room_id = v_room and user_id = p_actor and kicked_at is null for update;
  if not found then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  insert into public.strips (session_id, kind, created_by, canvas_json)
    values (p_session, 'personal', p_actor, p_canvas) returning id into v_strip;
```
- Sửa thế nào: Xoá route `POST /api/sessions/[sessionId]/strips` (không còn nơi nào trong app gọi) và thu hồi quyền `service_role` trên `k406_create_personal_strip`, `k406_create_shared_strip`, `k406_update_shared_strip`; trong `PATCH /api/strips/[stripId]`, chỉ cho phép sửa `kind === "personal"` của `user.id` và luôn kiểm tra quyền trước khi gọi Storage.

### 4. Tắt cờ `NEXT_PUBLIC_WORKER_ENABLED` nhưng `/api/worker/claim` và `/api/worker/jobs/[id]/renew` vẫn cấp việc, cấp token LiveKit và gia hạn bình thường
- Mức: nghiêm trọng
- Chắc chắn: chắc
- Ở đâu: `app/api/worker/claim/route.ts:20-47`, `app/api/worker/jobs/[id]/renew/route.ts:5-21`
- Kịch bản: Hệ thống tắt cờ `NEXT_PUBLIC_WORKER_ENABLED` (khác `"1"`) khi bảng `worker_jobs` vẫn còn dòng tồn đọng (ví dụ tắt khẩn cấp cụm worker). Route `/api/rooms/[roomId]/processing` từ chối tạo job mới, nhưng `/api/worker/claim` và `/api/worker/jobs/[id]/renew` không kiểm tra `workerEnabled()`, nên worker vẫn claim được việc, nhận token LiveKit và gia hạn lease chạy mãi.
- Bằng chứng:
```ts
// app/api/worker/claim/route.ts:20-29
export async function POST(request: Request) {
  const auth = await authenticateWorker(request);
  if (!auth.ok) return auth.response;
  const body = parseBody(await request.json().catch(() => null));
  if (!body) return workerError(400, "INVALID_REQUEST", "Invalid request");
  if (body.version < WORKER_PROTOCOL_VERSION) {
    return workerError(426, "UPGRADE_REQUIRED", "Worker version too old");
  }
  const config = liveKitConfig();
```
- Sửa thế nào: Kiểm tra `if (!workerEnabled())` ngay đầu `claim` (trả `204` kèm `Retry-After`) và đầu `renew` (trả `410 GONE` để mọi worker đang chạy dừng ngay).

### 5. Worker nhận quyền subscribe cả phòng LiveKit (gồm người không đồng ý) và client không đối chiếu `attributes.userId` nên worker giả mạo được track `processed:{nguoiKhac}`
- Mức: nghiêm trọng
- Chắc chắn: chắc
- Ở đâu: `app/api/livekit-server.ts:68-82`, `core/adapters/real/realtime.ts:98-115`
- Kịch bản: Trong phòng có A và B; chỉ A đồng ý bật "Xử lý ảnh trên server", B từ chối. `issueWorkerToken` cấp `canSubscribe: true` cho toàn room mà không giới hạn theo người dùng, nên một máy worker không trung thực (chạy trên máy thành viên khác) có thể subscribe cả video lẫn audio của B dù B chưa đồng ý. Ở phía nhận track (`liveRemoteTracks`), client chỉ kiểm tra `isWorkerIdentity(participant.identity)` rồi tin hoàn toàn tên track `processed:{owner}` mà không đối chiếu `participant.attributes.userId === owner` (thuộc tính đã do server ký và khoá `canUpdateOwnMetadata: false`). Worker của A có thể phát track tên `processed:{B}` để ghi đè hình của B trên màn hình cả phòng.
- Bằng chứng:
```ts
// core/adapters/real/realtime.ts:100-114
      if (isWorkerIdentity(participant.identity) !== wantWorkers) return [];
      const owner = wantWorkers ? processedTrackOwner(publication.trackName) : undefined;
      if (wantWorkers && !owner) return [];
      ...
      return {
        participantIdentity: owner ?? participant.identity,
```
- Sửa thế nào: Trong `liveRemoteTracks`, bắt buộc `owner === participant.attributes.userId` và `participant.attributes.role === "worker"` khi `wantWorkers` là `true`. Với quyền subscribe của worker, giới hạn subscription phía server qua `RoomServiceClient` (hoặc ghi rõ giới hạn tin cậy máy worker trong cảnh báo consent).

### 6. Bấm tắt "Xử lý ảnh trên server" hoặc thu hồi khoá worker không đuổi `worker:{jobId}` khỏi room LiveKit
- Mức: nghiêm trọng
- Chắc chắn: chắc
- Ở đâu: `app/api/rooms/[roomId]/processing/route.ts:39-51`, `app/api/livekit-reconcile.ts:139-147`
- Kịch bản: User bấm tắt "Xử lý ảnh trên server" (dialog ở `modules/effects/ui/server-processing.tsx:74` cam kết "Rời phòng hoặc bấm tắt là dừng ngay") hoặc admin set `revoked_at` cho máy worker. Server chỉ xoá dòng trong `worker_jobs` mà không gọi `liveKit.remove(roomId, "worker:" + jobId)`. Vì token LiveKit chỉ kiểm tra lúc kết nối, một worker bị treo hoặc cố tình bỏ qua `401`/`410` ở lần `renew` sẽ vẫn ở trong room LiveKit xem video và phát track cho tới khi room đóng.
- Bằng chứng:
```ts
// app/api/rooms/[roomId]/processing/route.ts:40-51
      const { data, error: failure } = await createAdminClient().rpc("k408_set_processing", {
        p_room: roomId.toLowerCase(),
        p_user: user.id,
        p_enabled: enabled,
        p_max_jobs: workerMaxJobs(),
      });
      ...
      return Response.json({ enabled }, { headers: { "Cache-Control": "no-store" } });
```
- Sửa thế nào: Cho `k408_set_processing` trả về `jobId` vừa xoá khi `p_enabled = false` và gọi `liveKit.remove(roomId, "worker:" + jobId)` ngay trong route `processing` (và khi `dropJobsIfEmpty` hoặc khi `renew` trả `401`/`410`).

### 7. `ShotImage` render trực tiếp `accessory.asset` vào `<image href>` mà không lọc qua `assetUrlOf`, cho phép chèn URL ngoài vào strip người khác mở
- Mức: nghiêm trọng
- Chắc chắn: chắc
- Ở đâu: `modules/strip/ui/shot-image.tsx:11-24`, `app/api/rooms/[roomId]/route.ts:40`, `app/api/strips/[stripId]/route.ts:33-34`
- Kịch bản: Host (qua `PATCH /api/rooms/{roomId}` với `stripDraft`) hoặc member trong strip (qua `PATCH /api/strips/{stripId}` trên shared strip, cả hai đều không kiểm tra chi tiết `accessories[].asset`) đặt `accessory.asset = "https://attacker.example/track.svg"`. Khác với `StripView`, `DecorLayer` và `drawStrip` có lọc qua `assetUrlOf`, `ShotImage` gắn thẳng `href={accessory.asset}` vào SVG `<image>`. Mọi người mở lobby, booth hoặc gallery đều tự động tải URL ngoài đó.
- Bằng chứng:
```tsx
// modules/strip/ui/shot-image.tsx:11-23
  return image.accessories.map((accessory) => {
    const { x, y, size, rotation } = placeAccessory(rect, face, accessory);
    return (
      <image
        key={accessory.id}
        data-slot="strip-accessory"
        href={accessory.asset}
        x={x - size / 2}
        y={y - size / 2}
```
- Sửa thế nào: Chỉ render `accessory.asset` khi khớp `/^\/effects\/[a-z0-9-]+\.svg$/` (như `k407_valid_look` trong SQL), đồng thời kiểm tra chặt `stripDraft` và `canvasJson` ở API.

### 8. `createProcessedVideo()` gắn `<video>` của worker ở `left: -9999px; width: 2px; height: 2px` trong khi LiveKit bật `adaptiveStream: true`, làm LiveKit dừng gửi toàn bộ khung hình worker trên mọi trình duyệt
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `modules/room/state/media-elements.ts:32-39`, `core/adapters/real/realtime.ts:609-613`, `node_modules/livekit-client/dist/livekit-client.esm.mjs:27098-27107, 27163-27165`
- Kịch bản: `createRealRealtime` khởi tạo LiveKit `Room` với `adaptiveStream: true` và `dynacast: true`. Khi worker phát track `processed:{userId}`, `media-elements.ts` tạo thẻ `<video>` ẩn ngoài viewport (`left: -9999px; width: 2px; height: 2px; opacity: 0`) rồi gọi `remoteTrack.attach(element)`. LiveKit `adaptiveStream` gắn `IntersectionObserver` và `ResizeObserver` lên `<video>` đó: thấy `isIntersecting === false` → gọi `handleVisibilityChange(false)` → `publication.isEnabled` thành `false` → LiveKit SFU ngừng đẩy video của worker xuống trình duyệt (Chrome, Firefox, Edge lẫn Safari). `video.currentTime` đứng im quá 3 giây (`FROZEN_AFTER_MS`), khiến `fromWorker()` luôn coi worker bị treo và rơi ngược về tách nền cục bộ.
- Bằng chứng:
```ts
// modules/room/state/media-elements.ts:32-38
function createProcessedVideo(): HTMLVideoElement {
  const video = createVideo();
  video.style.cssText =
    "position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none";
  document.body.appendChild(video);
  return video;
}
// core/adapters/real/realtime.ts:609-613
const connection = new Room({ adaptiveStream: true, dynacast: true, stopLocalTrackOnUnpublish: false });
```
- Sửa thế nào: Với track từ worker (`processed:{userId}`), không để `adaptiveStream` tắt luồng (gán `video.srcObject = new MediaStream([mediaTrack])` thay vì `remoteTrack.attach(element)` hoặc đặt kích thước/chất lượng tường minh), đồng thời đặt `<video>` trong viewport (`left: 0; top: 0; opacity: 0.01`) để WebKit/iOS không dừng giải mã.

### 9. Bấm `READY` ở lobby rồi tắt cam (hoặc cam bị ngắt) không tự bỏ `READY`, nút `"Bỏ READY"` bị khoá luôn và host vẫn bắt đầu session với người tắt cam
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `modules/room/state/room-connection.ts:205-212`, `modules/lobby/ui/lobby-screen.tsx:48-61`, `modules/lobby/ui/start-dialog.tsx:51-54`
- Kịch bản: User bật cam ở lobby rồi bấm `READY` (`readyVersion = boothVersion`). Sau đó user bấm tắt cam (`toggleDevice("camera")`) hoặc cam bị ngắt kết nối (`ended`). `onStream("camera", null)` gỡ video local và cập nhật `withVideo`, nhưng không hề gọi `setReady(false)`. Kết quả là `ReadyButton` bị khoá (`disabled={... || devices.camera !== "on"}`) khiến user không bấm `"Bỏ READY"` được, nhưng trạng thái `READY` vẫn giữ nguyên. `StartDialog` chỉ kiểm tra `isReady(presence[userId], info.boothVersion)` mà không kiểm tra `withVideo`, nên host vẫn bắt đầu session và kéo người tắt cam vào booth rồi kẹt ngay round 1 (`cameraMissed`), trái với `proposals/ux-flow.md` mục 8.
- Bằng chứng:
```tsx
// modules/lobby/ui/lobby-screen.tsx:52-56
      disabled={status !== "connected" || devices.camera !== "on" || !info.frameId}
      onClick={() => { connection.setReady(!ready); }}
// modules/room/state/room-connection.ts:205-211
    onStream(device, stream) {
      if (device === "camera") {
        elements.setLocal(userId, stream, devices.facing() === "user");
        onTracks();
      }
      if (stream) publish(device);
    },
```
- Sửa thế nào: Trong `room-connection.ts`, khi `device === "camera"` và `!stream` (cam tắt hoặc rớt), tự động gọi `setOwnPresence({ ...own(), readyVersion: null })`; đồng thời trong `StartDialog`, kiểm tra thêm `withVideo.has(userId)`.

### 10. `dropAbsent` không biết người dùng đã vào lại trong 20 giây: F5 sau một lần rớt mạng trước đó bị đá khỏi phòng chỉ sau 1 giây, huỷ session và mất host
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `app/api/livekit/webhook/route.ts:75-80`, `app/api/livekit-reconcile.ts:70-92`
- Kịch bản: Host A rớt mạng lúc `t = 0s`; webhook `participant_left` chạy `after()` chờ 20 giây với `absentBefore = [A]`. Lúc `t = 5s`, A kết nối lại bình thường. Lúc `t = 19s`, A bấm F5 (vắng mặt 2 giây, từ `t = 19s` đến `t = 21s`). Lúc `t = 20s`, callback `after()` cũ từ `t = 0s` chạy `dropAbsent`: thấy A đang không có trong `liveKit.identities(roomId)` và có tên trong `absentBefore`, nên gọi `k405_drop_member` ngay khi A mới F5 được 1 giây → A bị đá khỏi `room_members`, mất host và session đang chụp bị huỷ ngay.
- Bằng chứng:
```ts
// app/api/livekit/webhook/route.ts:75-80
    const absentBefore = await absentMembers(db, liveKit, roomId);
    if (absentBefore.length > 0)
      after(async () => {
        await new Promise((resolve) => setTimeout(resolve, GRACE_MS));
        await dropAbsent(db, liveKit, { roomId, absentBefore });
      });
// app/api/livekit-reconcile.ts:80-81
  const stillAbsent = await absentMembers(db, liveKit, roomId);
  const dropped = stillAbsent.filter((id) => input.absentBefore.includes(id));
```
- Sửa thế nào: Lưu mốc `disconnected_at` trên `room_members` (ghi khi `participant_left`, xoá khi `participant_joined`), và trong `dropAbsent` chỉ drop người có `disconnected_at <= now() - interval '20 seconds'`.

### 11. `dropAbsent` xoá member khỏi DB nhưng không gọi `liveKit.remove`, khiến người kết nối lại đúng nhịp 20 giây trở thành "bóng ma" ở lại phòng LiveKit
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `app/api/livekit-reconcile.ts:70-92`
- Kịch bản: User A mất kết nối lúc `t = 0s`. Lúc `t = 20.00s`, `dropAbsent` gọi `absentMembers` (dòng 80) thấy A vẫn vắng. Lúc `t = 20.05s`, A kết nối lại LiveKit bằng token cũ còn hạn (TTL 5 phút); webhook `participant_joined` chạy `reconcileJoined` thấy A vẫn còn trong `room_members` nên cho ở lại. Lúc `t = 20.08s`, `dropAbsent` chạy `k405_drop_member(roomId, A)` (dòng 85) xoá A khỏi `room_members` (và chuyển host nếu A là host), nhưng không gọi `liveKit.remove(roomId, A)`. Kết quả: A bị xoá khỏi phòng trong DB nhưng vẫn ở nguyên trong cuộc gọi LiveKit (xem hình, nghe tiếng và nhận gói data của phòng).
- Bằng chứng:
```ts
// app/api/livekit-reconcile.ts:83-91
  let hostId: string | null = room.data.host_id;
  for (const userId of dropped) {
    const { data, error } = await db.rpc("k405_drop_member", { p_room_id: roomId, p_user: userId });
    if (error) throw error;
    if (data?.code === "OK") hostId = data.hostId;
  }
  if (hostId && hostId !== room.data.host_id) await liveKit.setRole(roomId, hostId, "host");
  return dropped.length > 0 ? { action: "dropped", userIds: dropped } : { action: "none" };
```
- Sửa thế nào: Sau khi `k405_drop_member` trả `OK`, gọi `await liveKit.remove(roomId, userId)` cho từng `userId` vừa bị drop.

### 12. Khi host đóng room (`status = 'ended'`), thành viên thấy màn hình "Room đã kết thúc" nhưng camera và micro không bị tắt (rò cam/mic)
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `modules/room/state/room-connection.ts:113-129`, `modules/room/state/room-connection.ts:156-167`, `modules/room/ui/call-gate.tsx:28-32`
- Kịch bản: Host bấm "Đóng room" (`POST /api/rooms/[roomId]/end`). DB đổi `rooms.status = 'ended'` (giữ nguyên `room_members`), LiveKit đóng phòng làm máy thành viên nhận `Disconnected` (không phải `DUPLICATE_IDENTITY`). `onParticipants()` đặt `status = "lost"` nhưng cố tình không gọi `devices.stopAll()`. Sau đó `reload()` gọi `fetchInfo()`, nhận về `info` hợp lệ có `info.status === "ended"` rồi `return` sớm ở dòng 121 mà không tắt cam/mic. `CallGate` hiển thị "Room đã kết thúc" trong khi đèn cam và mic vẫn sáng cho tới khi rời trang.
- Bằng chứng:
```ts
// modules/room/state/room-connection.ts:116-125
      const info = await fetchInfo();
      if (run !== currentRun) return;
      if (info) {
        if (JSON.stringify(info) !== JSON.stringify(snapshot.info)) set({ info });
        return;
      }
      set({ status: "gone" });
      devices.stopAll();
```
- Sửa thế nào: Trong `load()`, khi `info.status === "ended"`, gọi ngay `devices.stopAll()` và `await room.leave()` sau `set({ info })`.

### 13. "Chụp tiếp" luôn báo lỗi `INVALID_DRAFT` nếu có người vào sau hoặc có người rời phòng trong/sau session (kể cả khi frame vẫn hợp số người)
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `modules/booth/ui/again-controls.tsx:20-32`, `supabase/migrations/20261210120000_c6_entry.sql:249-250`
- Kịch bản: Host A và Member B chụp Session 1 (mode `shared` hoặc frame 6 slot; `rooms.strip_draft` lưu `[A, B]`). Trong lúc chụp hoặc xem kết quả, C vào room (đợi ở lobby rồi bấm READY) hoặc B rời room. Khi mọi người bấm "Chụp tiếp", `AgainControls` gọi thẳng `roomClient.startSession(...)` với `memberIds` mới (`[A, B, C]` hoặc `[A]`) mà không tạo lại và lưu `rooms.strip_draft` như `StartDialog` (`draft.save()`). Server gọi `k407_draft_rounds(v_room.strip_draft, ..., v_members)` thấy danh sách người trong draft cũ lệch `v_members`, luôn trả `INVALID_DRAFT`.
- Bằng chứng:
```ts
// modules/booth/ui/again-controls.tsx:20-29
  const start = React.useEffectEvent(async () => {
    const memberIds = info.members.map((member) => member.userId);
    const result = await roomClient.startSession(info.id, {
      boothVersion: info.boothVersion,
      memberIds,
    });
    if (!result.ok) {
      toast({ title: result.message, variant: "destructive" });
      connection.setAgain(false);
    }
```
- Sửa thế nào: Trước khi gọi `roomClient.startSession`, kiểm tra `info.stripDraft` có khớp `memberIds` hiện tại không; nếu lệch thì gọi `fitDraft` và lưu bằng `roomClient.patch(info.id, { stripDraft })` (hoặc khoá nút "Chụp tiếp" và nhắc về lobby nếu frame hết hợp lệ).

### 14. Chờ mãi không bắt đầu khi host bấm "Về lobby" rồi `READY` còn member bấm "Chụp tiếp" ở màn kết quả
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `modules/booth/logic/again.ts:8-18`, `modules/lobby/ui/start-dialog.tsx:51-54`, `modules/booth/ui/again-controls.tsx:14-17`
- Kịch bản: Session 1 xong. Member B ở `BoothResult` bấm "Chụp tiếp" (`place: "booth", readyVersion: v`). Host A bấm "Về lobby" rồi bấm `READY` (`place: "lobby", readyVersion: v`). Trên máy B, `waitingForAgain` coi `isReady(A)` là đã đồng ý nên danh sách `waiting` rỗng và dòng `"Chờ A"` biến mất, khiến B tưởng sắp chụp; nhưng `AgainControls` chỉ gọi `startSession` khi mount trên máy host (mà host đã về lobby). Còn trên máy host A ở lobby, `StartDialog` chỉ chấp nhận `isReady(B)` (đòi `place === "lobby"`), không chấp nhận `wantsAgain(B)`, nên báo B chưa READY. Hai bên kẹt chờ nhau mãi.
- Bằng chứng:
```ts
// modules/booth/logic/again.ts:14-17
  return members.filter(({ userId }) => {
    const here = presence[userId];
    return !online.has(userId) || !(wantsAgain(here, boothVersion) || isReady(here, boothVersion));
  });
// modules/lobby/ui/start-dialog.tsx:51-53
  const waitingFor = info.members.filter(
    ({ userId }) => !online.has(userId) || !isReady(presence[userId], info.boothVersion),
  );
```
- Sửa thế nào: Thống nhất quy tắc giữa hai màn — cho `StartDialog` ở lobby chấp nhận cả `wantsAgain(presence[userId], info.boothVersion)` khi `info.session === null`, hoặc báo rõ ở `AgainControls` khi host đã về lobby.

### 15. Nút "Chụp tiếp" không kiểm tra camera đang bật hay trạng thái kết nối, cho phép bắt đầu session mới khi có người tắt cam
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `modules/booth/ui/again-controls.tsx:46-54`, `modules/booth/logic/again.ts:8-18`
- Kịch bản: Theo `proposals/ux-flow.md` mục 8, người tắt/mất cam không được READY. Ở lobby `ReadyButton` khoá nút khi `status !== "connected" || devices.camera !== "on"`, nhưng ở màn kết quả `AgainControls` không khoá nút "Chụp tiếp" và `waitingForAgain` không kiểm tra `withVideo`. Nếu thành viên bị tắt/hỏng cam trong phiên trước rồi bấm "Chụp tiếp", session mới vẫn chạy và kẹt ngay round 1 (`cameraMissed`).
- Bằng chứng:
```tsx
// modules/booth/ui/again-controls.tsx:46-54
      <Button
        type="button"
        size="lg"
        aria-pressed={pressed}
        data-slot="shoot-again"
        onClick={() => connection.setAgain(!pressed)}
      >
        {pressed ? "Bỏ chụp tiếp" : "Chụp tiếp"}
      </Button>
```
- Sửa thế nào: Khoá nút "Chụp tiếp" khi `status !== "connected" || devices.camera !== "on"` (như `ReadyButton`) và tự huỷ `again` nếu cam tắt.

### 16. `BoothStage` quên truyền `processed: connection.processedVideo(userId)` cho `GroupStage`, khiến worker không bao giờ được dùng lúc đang chụp
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `modules/booth/ui/booth-stage.tsx:157-167` (đối chiếu `modules/lobby/ui/stage-editor.tsx:174-179`)
- Kịch bản: User bật "Xử lý ảnh trên server" và worker đang phát track `processed:{userId}`. Ở lobby `StageEditor` truyền `processed: connection.processedVideo(userId)`, nhưng khi vào booth chụp mode `shared`, `BoothStage` chỉ truyền `video: connection.video(userId)` mà thiếu `processed`. `cutLive` luôn thấy `person.processed` là `undefined` và buộc máy user tự chạy tách nền MediaPipe cục bộ ngay lúc đếm ngược chụp.
- Bằng chứng:
```tsx
// modules/booth/ui/booth-stage.tsx:157-166
            <GroupStage
              doc={slot.doc}
              slotIndex={slot.index}
              people={people.map(({ userId }) => ({
                userId,
                video: connection.video(userId),
                ...lookForStage(presence[userId]?.look),
              }))}
              findFace={findFace}
```
- Sửa thế nào: Bổ sung `processed: connection.processedVideo(userId)` trong `BoothStage` giống `StageEditor`.

### 17. `dropJobsIfEmpty` xoá ngay toàn bộ `worker_jobs` không chờ 20 giây khi người cuối cùng F5 / rớt mạng ngắn, làm UI kẹt bật nhưng server đã tắt worker
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `app/api/livekit/webhook/route.ts:81-83`, `app/api/livekit-reconcile.ts:139-147`, `modules/effects/ui/server-processing.tsx:28-41`
- Kịch bản: User A đang ở phòng 1 mình (hoặc cả nhóm cùng đứt mạng 2 giây) và đã bật "Xử lý ảnh trên server". A bấm F5 hoặc mạng chập chờn ngắn khiến LiveKit gửi `participant_left`. Webhook gọi ngay `dropJobsIfEmpty(db, liveKit, roomId)` mà không chờ grace 20 giây: `liveKit.identities(roomId)` lọc bỏ worker nên rỗng → xoá sạch `worker_jobs` của phòng. Khi A kết nối lại sau 2 giây (không reload trang), `ServerProcessing` chỉ fetch trạng thái lúc mount nên nút vẫn hiện đang bật (`on === true`), trong khi server không còn job nào.
- Bằng chứng:
```ts
// app/api/livekit/webhook/route.ts:81-83
    if (event.event === "participant_left") {
      await dropJobsIfEmpty(db, liveKit, roomId);
      return Response.json({ ok: true });
    }
// app/api/livekit-reconcile.ts:144-146
  if ((await liveKit.identities(roomId)).length > 0) return;
  const { error } = await db.from("worker_jobs").delete().eq("room_id", roomId.toLowerCase());
```
- Sửa thế nào: Chuyển `dropJobsIfEmpty` vào bên trong nhánh chờ `GRACE_MS` (chỉ xoá khi phòng trống quá 20 giây), và đồng bộ lại trạng thái `ServerProcessing` khi `status` chuyển lại sang `"connected"`.

### 18. Worker Python ép kéo giãn ảnh camera điện thoại dọc (`9:16` / `3:4`) sang `640×360` (`16:9`), làm méo mặt người dùng di động trên cảnh chung
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `services/effect-worker/potoo_worker/segmenter.py:21-25`, `services/effect-worker/potoo_worker/compose.py:5-7, 17-26`, `modules/group-slot/vision/live-cut.ts:42-55`
- Kịch bản: Người dùng mở phòng trên iPhone/Android cầm dọc (camera phát khung dọc `720×1280` hoặc `480×640`) và bật "Xử lý ảnh trên server". Trong worker Python, `seg.prepare(rgb)` gọi thẳng `cv2.resize(rgb, (640, 360))` mà không cắt tỉ lệ hoặc thêm viền, kéo giãn mặt người theo chiều ngang gấp ~3 lần. Phía browser, `live-cut.ts:42-55` cắt nguyên nửa trên `640×360` để vẽ vào `GroupStage`, khiến người dùng di động bị méo hình nặng.
- Bằng chứng:
```python
# services/effect-worker/potoo_worker/segmenter.py:21-25
    def prepare(self, rgb: np.ndarray) -> np.ndarray:
        """Any size -> 360x640 RGB."""
        if rgb.shape[:2] == (HALF_H, OUT_W):
            return rgb
        return cv2.resize(rgb, (OUT_W, HALF_H), interpolation=cv2.INTER_AREA)
```
- Sửa thế nào: Trong `prepare()`, giữ nguyên tỉ lệ khung hình bằng cách crop tâm (`cover`) hoặc thêm viền đen ở ảnh kèm mask = 0 (`contain`) trước khi resize về `640×360`.

### 19. User đã bị block (`kicked_at IS NOT NULL`) vẫn xem được danh sách strip và thời điểm room kết thúc qua `GET /api/strips?roomId=...`
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `app/api/strips/route.ts:73-90`
- Kịch bản: Host block User X trước khi chụp session nào (dòng `room_members` của X vẫn còn với `kicked_at` khác `null`). Khi X gọi `GET /api/strips?roomId={roomId}`, `loadRoom` truy vấn `room_members` mà không lọc `.is("kicked_at", null)`, nên `member.data` khác `null` và trả HTTP 200 kèm danh sách strip của phòng (`id`, `createdAt`, `expiresAt`) thay vì 403 `FORBIDDEN` (nội dung ảnh và `doc` vẫn ẩn vì `mine: false`).
- Bằng chứng:
```ts
// app/api/strips/route.ts:74-80
    admin
      .from("room_members")
      .select("user_id")
      .eq("room_id", roomId)
      .eq("user_id", userId)
      .maybeSingle(),
```
- Sửa thế nào: Thêm `.is("kicked_at", null)` vào truy vấn `room_members` trong `loadRoom` (người từng chụp trước khi bị block vẫn được truy vấn `past` qua `session_members` cho phép xem strip của họ).

### 20. Nếu `fetchSession()` chưa xong khi lệnh `START_SHOT` đã tới, `shoot()` vẫn chụp khi chưa tới lượt (`turns`) hoặc bỏ quên mặt nạ tách nền (`shared`)
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `modules/booth/state/booth-run.ts:169-178`
- Kịch bản: Máy thành viên vừa vào `BoothSessionView`, `fetchSession()` ban đầu chậm hoặc lỗi 1 nhịp (`session` vẫn là `null`), trong khi gói `START_SHOT` round 1 từ host đã qua LiveKit tới nơi và đặt `shotTimer`. Tới giờ chụp, `shoot()` chạy khi `session === null`: ở mode `shared`, `session?.doc.mode === "shared"` thành `false` nên máy chụp và gửi ảnh gốc mà **không tạo và không upload `.mask.png`**, làm round 1 mất tách nền; ở mode `turns`, điều kiện `if (session && !shootersOfRound(...))` bị bỏ qua nên người không tới lượt vẫn chụp và upload ảnh rác lên Storage (sau đó DB mới chặn khi ghi `shots`).
- Bằng chứng:
```ts
// modules/booth/state/booth-run.ts:169-174
  async function shoot({ round, attempt }: ShotCommand, signal: AbortSignal) {
    // In "turns" the others only watch; the round waits for one shot.
    if (session && !shootersOfRound(session.doc, round).includes(options.userId)) return;
    const shot = await options.capture(session?.doc.mode === "shared");
```
- Sửa thế nào: Trong `shoot()`, nếu `session` vẫn `null` thì chờ `await refresh()` (hoặc đọc `mode` từ `connection.getSnapshot().info` / bỏ qua khi chưa tải được `session`) trước khi quyết định chụp và cắt mặt nạ.

### 21. Khi host phát `START_SHOT` lỗi sau khi DB đã ghi event (`publishData` hoặc `claimOnce` lỗi), bấm "Chụp lại round này" bị từ chối trong thời gian đếm ngược rồi đốt mất 1 trong 3 lượt retry
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `modules/booth/state/booth-run.ts:98-109`, `modules/booth/state/booth-run.ts:222-236`, `supabase/migrations/20261210100000_c3_session.sql:304-308`, `supabase/migrations/20261210100000_c3_session.sql:344`
- Kịch bản: Host tự động phát round 1 (`delayMs = 6000` hoặc `13000`). `issueStartShot` đã ghi xong event `attempt = 1` vào DB (`expires_ms = ms + 30000`), nhưng `publishData` hoặc `claimOnce` trên máy host lỗi mạng. `startNext` đặt `failedRound = 1`, hiện ngay nút "Chụp lại round này". Nếu host bấm khi `ms < issued_ms + delay_ms`, cả `startRound(1, false)` (bị `e.expires_ms > ms`) lẫn `startRound(1, true)` (bị `ms < e.issued_ms + e.delay_ms`) đều trả `CONFLICT`. Sau khi qua `delay_ms` (nhưng chưa quá 30 giây), `startRound(1, false)` vẫn bị `CONFLICT`, rơi xuống `k407_retry_start_shot` và đốt mất 1 lượt `attempt` dù chưa máy nào nhận lệnh.
- Bằng chứng:
```ts
// modules/booth/state/booth-run.ts:227-229
await startRound(stage.round, false).catch(() => startRound(stage.round, true));
```
```sql
-- supabase/migrations/20261210100000_c3_session.sql:306-307, 344
if e.generation = s.generation and e.expires_ms > ms then return jsonb_build_object('code','CONFLICT'); end if;
if e.generation = s.generation and ms < e.issued_ms + e.delay_ms then return jsonb_build_object('code','CONFLICT'); end if;
```
- Sửa thế nào: Lưu lại `requestId` của lần phát `startNext` thất bại để `retry()` phát lại cùng `requestId` (tận dụng nhánh idempotent dòng 297–301 của `k407_issue_start_shot`), hoặc cho `k407_issue_start_shot` phép phát lại khi event cũ chưa có `k407_shot_claims`.

### 22. Đổi chỗ slot của strip sắp chụp trong Studio phòng (`/room/[id]/studio`) ở mode `turns` gọi `swapSlots` thay vì `swapTurns`, làm đảo thứ tự round chụp
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `modules/studio/ui/strip-editor.tsx:34-43`, `modules/strip/logic/edit.ts:58-59`, `app/room/[id]/(call)/studio/room-studio.tsx:33-41` (so với `modules/lobby/state/use-draft.ts:63-65`)
- Kịch bản: Host chọn mode `turns`, mở Studio từ lobby (`DraftStudio`) và bấm hai slot 1 và 2 để đổi chỗ. Ở lobby, `use-draft.ts` dùng `swapTurns` nên giữ nguyên `slot.index + 1 === round` và chỉ đổi người; nhưng `StripEditor` gọi `applyEdit({ type: "swap-slots" })` → `swapSlots`, đổi luôn số `round` giữa hai slot (slot 1 mang `round: 2`, slot 2 mang `round: 1`). Khi vào booth, round 1 điền ảnh vào slot 2 còn round 2 điền vào slot 1, sai thứ tự chụp lần lượt.
- Bằng chứng:
```tsx
// modules/studio/ui/strip-editor.tsx:37-43
    if (pickedSlot === null || doc.mode === "shared") {
      setPickedSlot(index);
      return;
    }
    setPickedSlot(null);
    if (pickedSlot !== index) edit({ type: "swap-slots", a: pickedSlot, b: index });
```
- Sửa thế nào: Trong `applyEdit` (`modules/strip/logic/edit.ts`), nếu `doc.mode === "turns"` và các slot chưa có `shotId` (draft chưa chụp), dùng `swapTurns` thay cho `swapSlots`.

### 23. PNG xuất ra khác hình trên màn ở mode `shared`: `drawShot` cắt cứng theo khung layer `(x, y, width, height)` làm mất phần accessory (mũ, tai) và phần ảnh nhô khỏi khung
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `modules/strip/ui/draw-strip.ts:67-90`, `modules/strip/ui/shot-image.tsx:56-75`
- Kịch bản: Ở mode `shared`, mỗi người được `placePerson` đặt vào khung `command` `(x, y, width, height)` bên trong slot `command.clip`. Trên màn hình, `ShotImage` chỉ clip theo `command.clip` (toàn bộ slot), nên mũ tiệc, tai thỏ nhô trên đỉnh khung webcam hoặc phần ảnh `rect` dịch chuyển khi `face` lệch `anchor` vẫn hiện đủ trong nền slot. Khi xuất PNG (và trên canvas `GroupStage`), `drawShot` ngoài `clipPath(ctx, command.clip)` lại gọi thêm `ctx.rect(x, y, width, height); ctx.clip();` bao trùm cả phần vẽ accessory, cắt cụt phần mũ/tai và ảnh nhô ra ngoài khung layer.
- Bằng chứng:
```ts
// modules/strip/ui/draw-strip.ts:67-70, 81-89
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ...
  for (const accessory of command.accessories) {
    ...
    ctx.drawImage(worn, -place.size / 2, -place.size / 2, place.size, place.size);
```
- Sửa thế nào: Bỏ `ctx.rect(x, y, width, height); ctx.clip();` trong `drawShot` (vì `paintPicture` dòng 164 đã `clipPath(ctx, command.clip)` theo slot, khớp với `ShotImage`), hoặc chỉ clip ảnh trong mode không phải `shared`.

### 24. Worker Python gọi `seg.close()` đồng thời với `seg.mask()` đang chạy trong thread executor khi huỷ job, có thể làm sập cả tiến trình worker
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `services/effect-worker/potoo_worker/session.py:83-89`, `services/effect-worker/potoo_worker/main.py:48-50`, `services/effect-worker/potoo_worker/segmenter.py:1`
- Kịch bản: Khi job nhận `410 GONE`, hết lease hoặc worker dừng, `main.py` gọi `room_task.cancel()` ngay lúc `session.py` đang `await loop.run_in_executor(None, work, latest["frame"])`. `CancelledError` ném ra ngay mà không đợi thread trong executor kết thúc `work()`, nên khối `finally:` lập tức gọi `seg.close()` trên event-loop thread trong khi thread khác vẫn đang chạy `self._seg.segment(img)`. Chính `segmenter.py:1` ghi `ImageSegmenter` không thread-safe, dễ gây segfault sập cả tiến trình Python và kéo chết mọi job khác trên máy.
- Bằng chứng:
```python
# services/effect-worker/potoo_worker/session.py:83-89
            data = await loop.run_in_executor(None, work, latest["frame"])
            source.capture_frame(rtc.VideoFrame(OUT_W, OUT_H, rtc.VideoBufferType.RGB24, data))
    finally:
        for t in tasks:
            t.cancel()
        seg.close()
        await room.disconnect()
```
- Sửa thế nào: Giữ `fut = loop.run_in_executor(...)` và đợi `fut` xong trước khi gọi `seg.close()`, đồng thời ưu tiên dừng bằng `stop.set()` trước khi gọi `room_task.cancel()`.

### 25. Âm thanh đếm ngược và chụp (`AudioContext`) khởi tạo trong callback `setInterval` nên sẽ bị im lặng trên Safari / iPhone
- Mức: vừa
- Chắc chắn: chắc
- Ở đâu: `modules/theme/state/sound.ts:9-25`, `modules/booth/state/cues.ts:9-17`, `modules/booth/state/booth-run.ts:208`
- Kịch bản: `playSound()` tạo `new AudioContext()` và gọi `context.resume()` khi `playCues` nghe thấy stage đổi sang `"countdown"` hoặc `"collecting"` — đây là callback chạy từ `setInterval(tick, 100)`, không phải user gesture. Trên Safari và iOS Safari, `AudioContext` tạo ngoài sự kiện click/tap bị khoá ở trạng thái `"suspended"`, khiến tiếng đếm ngược và tiếng chụp im lặng hoàn toàn.
- Bằng chứng:
```ts
// modules/theme/state/sound.ts:9-13
export function playSound(sound: ThemeSound, cue: "tick" | "shot") {
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
```
- Sửa thế nào: Khởi tạo và gọi `context.resume()` trong một handler `pointerdown` / khi user bấm READY hoặc Bắt đầu (giống `resumeAudio` trong `media-elements.ts`).

### 26. Worker Python đặt `room.connect`, `publish_track` và `Segmenter(model_path)` ngoài khối `try...finally`, gây rò kết nối LiveKit khi lỗi hoặc bị huỷ lúc khởi tạo
- Mức: nhẹ
- Chắc chắn: chắc
- Ở đâu: `services/effect-worker/potoo_worker/session.py:44-89`
- Kịch bản: `run_room` kết nối LiveKit ở dòng 44, publish track ở dòng 51, khởi tạo `Segmenter` ở dòng 59, nhưng khối `try:` chỉ bắt đầu ở dòng 72. Nếu `publish_track` lỗi, model lỗi, hoặc `room_task.cancel()` tới trong khoảng dòng 44–71 (ví dụ nhận `410 GONE` khi đang vào phòng), `finally:` không chạy → `await room.disconnect()` bị bỏ qua, để lại participant worker "xác sống" trong LiveKit.
- Bằng chứng:
```python
# services/effect-worker/potoo_worker/session.py:44, 59, 72, 85-89
    await room.connect(job["livekitUrl"], job["token"], rtc.RoomOptions(auto_subscribe=False))
    seg = Segmenter(model_path)
    try:
        while not stop.is_set():
    ...
    finally:
        seg.close()
        await room.disconnect()
```
- Sửa thế nào: Đặt `seg = None` rồi mở `try:` ngay trước `await room.connect(...)`, và trong `finally:` kiểm tra `if seg: seg.close()` trước `await room.disconnect()`.

### 27. Worker Python tính mốc gia hạn lease theo thời điểm nhận response thay vì thời điểm gửi, dễ mất lease khi mạng chậm
- Mức: nhẹ
- Chắc chắn: chắc
- Ở đâu: `services/effect-worker/potoo_worker/main.py:32-36`, `services/effect-worker/potoo_worker/client.py:28`
- Kịch bản: `ServerClient` có timeout 4 giây. Nếu `renew` mất 3.5 giây mới trả 200, lease trên server thực tế chỉ còn ~1.5–2 giây, nhưng `main.py` gọi `lease.renewed(time.monotonic())` sau `await`, khiến worker tưởng còn nguyên 5 giây và đợi thêm 2 giây nữa mới gia hạn tiếp → quá 5 giây trên server và bị máy khác giật job.
- Bằng chứng:
```python
# services/effect-worker/potoo_worker/main.py:32-35
            if lease.due(now):
                try:
                    await client.renew(jid)
                    lease.renewed(time.monotonic())
```
- Sửa thế nào: Lưu `started = time.monotonic()` trước `await client.renew(jid)` rồi gọi `lease.renewed(started)`.

### 28. `drawStrip` không chặn kích thước canvas theo `doc.frame`, dữ liệu `canvas_json` độc hại dễ làm tràn bộ nhớ / treo tab người mở
- Mức: nhẹ
- Chắc chắn: chắc
- Ở đâu: `modules/strip/ui/draw-strip.ts:203-208`, `app/api/strips/[stripId]/route.ts:33-34`
- Kịch bản: `PATCH /api/strips/{stripId}` không giới hạn kích thước `canvasJson` và không kiểm tra `frame.width`, `frame.height`. Nếu dữ liệu strip đặt `frame.width = 1, frame.height = 1000000`, khi `StripThumbnail` gọi `drawStrip(..., { width: 360 })`, `ratio = 360` khiến `canvas.height = 360_000_000`, làm treo tab hoặc văng trình duyệt (nhất là iOS Safari giới hạn bộ nhớ canvas).
- Bằng chứng:
```ts
// modules/strip/ui/draw-strip.ts:203-208
  const plan = buildRenderPlan(doc);
  const ratio = (options.width ?? plan.width) / plan.width;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(plan.width * ratio);
  canvas.height = Math.round(plan.height * ratio);
```
- Sửa thế nào: Giới hạn `plan.width`, `plan.height` và diện tích canvas trong `drawStrip` (ví dụ cạnh tối đa 4000px như `is_valid_frame`), đồng thời kiểm tra schema và giới hạn kích thước `canvasJson` ở `PATCH /api/strips/[stripId]`.

### 29. `switchCamera()` vẫn gọi `getUserMedia` mở lại cam cũ một nhịp sau khi user đã rời phòng hoặc tắt cam
- Mức: nhẹ
- Chắc chắn: chắc
- Ở đâu: `modules/room/state/devices.ts:132-140`
- Kịch bản: User bấm đổi cam (`switchCamera()`), `open(next, true)` đang chạy và sắp thất bại. Trong lúc đó user rời phòng hoặc máy khác đá (`stopAll()` tăng `attempts.camera`). Ngay khi `open(next, true)` trả `null`, biểu thức `(await open(next, true)) ?? (await open(state.facing))` không kiểm tra `attempts.camera !== attempt` mà vẫn gọi `open(state.facing)`, làm đèn cam bật lại chốc lát trước khi dòng 138 tắt nó.
- Bằng chứng:
```ts
// modules/room/state/devices.ts:132-140
      const attempt = ++attempts.camera;
      delete streams.camera;
      set("camera", "starting");
      for (const track of before.getTracks()) track.stop();
      const opened = (await open(next, true)) ?? (await open(state.facing));
      if (attempts.camera !== attempt) {
        for (const track of opened?.stream.getTracks() ?? []) track.stop();
        return false;
      }
```
- Sửa thế nào: Tách làm hai bước, kiểm tra `if (attempts.camera !== attempt)` ngay sau `await open(next, true)` trước khi mở lại `state.facing`.

### 30. `POST /api/rooms/[roomId]/livekit-token` từ chối cấp token khi phòng đang `locked`, khiến thành viên đã ở sẵn trong phòng không kết nối lại được sau F5
- Mức: nhẹ
- Chắc chắn: chắc
- Ở đâu: `app/api/rooms/[roomId]/livekit-token/route.ts:41` (đối chiếu `app/api/livekit-reconcile.ts:34`)
- Kịch bản: Host khoá phòng qua `PATCH /api/rooms/[roomId]` (`{ locked: true }` → `rooms.status = 'locked'`). `reconcileJoined` chỉ đuổi người tham gia khi `room.data.status === "ended"`, nhưng `livekit-token/route.ts` dòng 41 kiểm tra `room.data.status !== "open"` và trả `409 CONFLICT`. Do đó, mọi thành viên đã có trong `room_members` (kể cả host) nếu bấm F5 hoặc mất mạng kết nối lại đều bị kẹt không lấy được token LiveKit.
- Bằng chứng:
```ts
// app/api/rooms/[roomId]/livekit-token/route.ts:41-42
      if (room.data.status !== "open" || !room.data.host_id)
        return error(409, "CONFLICT", "Room unavailable");
```
- Sửa thế nào: Cho phép thành viên hiện hữu lấy token khi `room.data.status === "open" || room.data.status === "locked"` (tức chỉ chặn khi `status === "ended"` giống `reconcileJoined`).

### 31. Shot xếp hàng trong IndexedDB (`shotQueue`) của round bị huỷ hoặc chụp lại không bao giờ bị xoá khỏi máy người dùng
- Mức: nhẹ
- Chắc chắn: chắc
- Ở đâu: `core/adapters/real/supabase-storage.ts:140-172`, `modules/booth/ui/booth-screen.tsx:40-49`
- Kịch bản: Mạng chập chờn đúng lúc upload `sessions/{s}/1-1/{u}.jpg` nên `createSupabaseStorage` lưu ảnh vào IndexedDB `shotQueue`. Sau đó round bị chụp lại (`1-2`) hoặc session kết thúc/huỷ. Ở mọi lần chụp sau, sự kiện `online` hoặc đổi auth, `flushPending()` lại đọc toàn bộ `shotQueue` và upload lại `1-1` → Storage RLS `can_upload_shot` từ chối (`403`) → `success = false` → không bao giờ gọi `shotQueue.remove(shot.id)`. Các shot cũ tích tụ mãi trong IndexedDB và bắn request 403 lặp lại.
- Bằng chứng:
```ts
// core/adapters/real/supabase-storage.ts:164-171
          if (success) {
            try {
              await shotQueue.remove(shot.id);
              uploaded++;
            } catch {
              failed++;
            }
          } else failed++;
```
- Sửa thế nào: Xoá mục khỏi `shotQueue` khi Storage trả lỗi vĩnh viễn (`400`/`403`/`404`) hoặc khi mục quá hạn (ví dụ > 1 giờ).

### 32. `POST /api/rooms/[roomId]/sessions` thiếu mã `SESSION_LIMIT` trong bảng `REFUSALS`, trả sai thành 503 khi race chạm trần session
- Mức: nhẹ
- Chắc chắn: chắc
- Ở đâu: `app/api/rooms/[roomId]/sessions/route.ts:12-19`, `app/api/rooms/[roomId]/sessions/route.ts:59-60`
- Kịch bản: Route kiểm tra `maxSessions` ở dòng 39–48 (chưa khoá), rồi mới gọi `k407_start_session` có khoá (trả `{ code: "SESSION_LIMIT" }` tại `20261210120000_c6_entry.sql:237`). Nếu session cuối vừa hoàn tất giữa hai bước, `REFUSALS["SESSION_LIMIT"]` bị `undefined` nên route trả `503 SERVICE_UNAVAILABLE` thay vì `409 SESSION_LIMIT`.
- Bằng chứng:
```ts
// app/api/rooms/[roomId]/sessions/route.ts:12-19, 59-60
const REFUSALS: Record<string, [status: number, message: string]> = {
  INVALID_REQUEST: [400, "Invalid request"],
  NOT_FOUND: [404, "Not found"],
  FORBIDDEN: [403, "Forbidden"],
  CONFLICT: [409, "Room state conflict"],
  STALE: [409, "Frame, mode or people changed"],
  INVALID_DRAFT: [409, "Frame does not suit the people in the room"],
};
const refusal = REFUSALS[data.code];
return refusal ? error(refusal[0], data.code, refusal[1]) : unavailable();
```
- Sửa thế nào: Thêm `SESSION_LIMIT: [409, "Session limit reached"]` vào `REFUSALS`.

### 33. `PATCH /api/rooms/[roomId]` so sánh `data.roomId !== roomId` có phân biệt hoa/thường, trả sai 503 dù đã ghi DB thành công khi URL chứa UUID chữ hoa
- Mức: nhẹ
- Chắc chắn: chắc
- Ở đâu: `app/api/rooms/[roomId]/route.ts:27, 57`
- Kịch bản: Hàm `uuid(roomId)` dùng regex không phân biệt hoa/thường (`/i`), còn Postgres `k405_patch_room` cập nhật phòng xong và trả về UUID chữ thường trong `data.roomId`. Dòng 57 so sánh `data.roomId !== roomId` (phân biệt hoa/thường), nên nếu caller gọi với UUID chứa chữ hoa thì DB đã ghi thay đổi nhưng API trả `503 SERVICE_UNAVAILABLE`.
- Bằng chứng:
```ts
// app/api/rooms/[roomId]/route.ts:56-60
    if (
      data.roomId !== roomId ||
      !["open", "locked"].includes(data.status) ||
```
- Sửa thế nào: Chuẩn hoá `const id = roomId.toLowerCase()` ngay đầu handler (như `app/api/rooms/[roomId]/end/route.ts`).

### 34. Khi dùng track từ worker trong `GroupStage`, tuỳ chọn "Chỉ lấy mình tôi" (`alone`) bị bỏ qua
- Mức: nhẹ
- Chắc chắn: chắc
- Ở đâu: `modules/group-slot/vision/live-cut.ts:78-85`
- Kịch bản: User bật đồng thời "Xử lý ảnh trên server" và "Chỉ lấy mình tôi" (`alone = true`) ở mode `shared`. `cutLive` dùng trực tiếp `worked.mask` từ worker mà không chạy `onlyConnected` (worker cũng không nhận cờ `alone`), nên cảnh live vẫn hiện người đi ngang phía sau, khác với ảnh chụp thật (dùng `shotMask` cục bộ có lọc `onlyConnected`).
- Bằng chứng:
```ts
// modules/group-slot/vision/live-cut.ts:78-84
  const worked = fromWorker(person.processed);
  const frame = worked?.frame ?? (person.video && frameOf(person.video));
  if (!frame) return null;
  const mask =
    worked?.mask ??
    (await personMask(frame, { width: MASK_WIDTH, face: person.anchor, alone: person.alone }));
```
- Sửa thế nào: Khi `person.alone` là `true`, chạy `onlyConnected` lên kênh độ sáng của `worked.mask` (lưới 224px rất nhẹ) trước khi gọi `maskToAlpha`.

### 35. Khi LiveKit tự reconnect ngắn (`Reconnected` không qua `Disconnected`), `room-connection` không hỏi lại `PRESENCE`
- Mức: nhẹ
- Chắc chắn: chắc
- Ở đâu: `core/adapters/real/realtime.ts:474-490`, `modules/room/state/room-connection.ts:156-182`
- Kịch bản: Mạng chập chờn vài giây rồi LiveKit SDK tự phát `LiveKitEvent.Reconnected` (không qua `Disconnected`). `onParticipants()` chạy nhưng tập `online` giữ nguyên nên `arrived.length === 0`, không gọi `sendPresence(true)`. Nếu thành viên khác đổi trạng thái READY, "Chụp tiếp" hoặc filter/accessory trong vài giây đứt gói đó, máy này bị lệch presence cho tới khi người kia bấm đổi lại.
- Bằng chứng:
```ts
// modules/room/state/room-connection.ts:168-174
    const arrived = [...online].filter((id) => !snapshot.online.has(id));
    ...
    if (arrived.length > 0 || left)
      set({ online, presence: onlyOnline(snapshot.presence, online) });
    if (arrived.length > 0) sendPresence();
```
- Sửa thế nào: Thêm sự kiện/callback riêng cho `Reconnected` trên `RoomPort` để gọi `sendPresence(true)` và `reload()` mỗi lần LiveKit tự nối lại.

### 36. Mặc định `approveJoins` lệch nhau giữa UI (`true`) và SQL (`false`) khi tạo room không gửi `settings`
- Mức: nhẹ
- Chắc chắn: chắc
- Ở đâu: `modules/room/logic/settings.ts:13-25`, `supabase/migrations/20261210120000_c6_entry.sql:150`, `app/api/rooms/route.ts:10-19`
- Kịch bản: `POST /api/rooms` cho phép bỏ trống `settings` (DB lưu `{}`). UI (`parseSettings`) diễn giải thiếu `approveJoins` là `true` (theo Vòng 15), trong khi `k405_join_room` kiểm tra `v_room.settings->'approveJoins' = 'true'::jsonb` nên coi thiếu key là `false`, cho người lạ vào thẳng không cần host duyệt.
- Bằng chứng:
```sql
-- supabase/migrations/20261210120000_c6_entry.sql:150
  if v_room.settings->'approveJoins' = 'true'::jsonb and v_room.host_id is distinct from p_actor then
```
```ts
// modules/room/logic/settings.ts:24-25
    approveJoins:
      typeof raw.approveJoins === "boolean" ? raw.approveJoins : DEFAULT_SETTINGS.approveJoins,
```
- Sửa thế nào: Đặt mặc định `approveJoins: true` trong `POST /api/rooms` / `k405_create_room` khi bỏ trống `settings`, hoặc đổi SQL thành `coalesce((v_room.settings->>'approveJoins')::boolean, true)`.

---

## Điểm cần kiểm chứng thêm khi chạy thật (chưa tái hiện runtime)

1. **Số kênh `confidenceMasks` của `selfie_segmenter.tflite` giữa Web và Python**: `modules/group-slot/vision/segment.ts:26` đọc `result.confidenceMasks?.[0]`, còn `services/effect-worker/potoo_worker/segmenter.py:31` đọc `res.confidence_masks[-1]`. Với model 1 kênh thì giống nhau, nhưng nếu bản `latest` đổi sang 2 kênh (`[0]` nền, `[1]` người) thì một phía sẽ ngược mặt nạ.
2. **Độ khớp `CanvasRenderingContext2D.filter` và CSS `filter` trên SVG `<image>` ở iOS Safari 17–18**: `modules/strip/ui/draw-strip.ts:42` vẽ filter qua Canvas 2D còn `ShotImage` dùng CSS `filter` trong `<svg>`; cần kiểm tra thực tế trên iPhone xem màu màn hình và PNG có khớp nhau không.
