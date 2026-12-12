# Realtime trong room

Cả room (tối đa 4 người) video call qua LiveKit. Member vào sau, mất mạng rồi vào lại, hoặc bị kick đều phải thấy đúng state.

## 1. Tách state, lệnh quyền và event

**Vấn đề:** gửi mọi thứ qua một bus thì có ba lỗi:

- Host mất mạng: member vào sau không ai gửi state của room cho.
- Client tự lọc lệnh quyền: member sửa code là vượt được.
- LiveKit không lưu packet.

**Cách xử lý:** mỗi loại thông tin đi một đường.

| Loại | Ví dụ | Nguồn sự thật | Đi qua |
|---|---|---|---|
| State của room | theme, frame, mode, strip nháp, settings, member, host | `rooms`, `room_members` | Đọc DB |
| State của session | đang chụp, xong, huỷ; ai chụp; mấy round | `sessions`, `session_members`, `shots` | Đọc DB |
| Lệnh quyền | đổi frame, kick, chuyển host, bắt đầu session | Route Handler kiểm tra quyền rồi ghi DB | API |
| Event chụp | `START_SHOT` | Event và claim trong DB; server ký và xác thực | Route Handler và data packet |
| Event tức thời | `PRESENCE`, `SHOT_UPLOADED`, `ROOM_CHANGED`, `NUDGE`, `FX` | Không lưu | Data packet |
| Cam, mic, countdown | | Từng máy | |

- Không có message mang state của room: member vào sau đọc DB.
- Client đọc lại DB khi nhận `ROOM_CHANGED` và khi người trong call vào, ra hoặc đổi `role`.
- Mỗi 4 giây client gửi lại PRESENCE của mình: tin gửi lúc người kia chưa nối xong thì mất, trong đó có READY.
- Mỗi 4 giây client đọc lại DB nếu có member đang vắng, hoặc nếu client là host và room bật duyệt người vào.
- Trong booth, client đọc lại session mỗi 3 giây khi session đang chạy.

## 2. Role của participant

**Vấn đề:** người nhận event phải biết chắc người gửi là host.

**Cách xử lý:**

- LiveKit server ghi đè danh tính người gửi lên mỗi data packet. Client không giả mạo được.
- Role nằm trong participant attribute `role` (`host` hoặc `member`). Chỉ server đổi. Token cấp với `canUpdateOwnMetadata = false`.
- Role không đủ làm bằng chứng: `START_SHOT` phải được server ký, kiểm tra state hiện tại và claim chống replay.
- Token sống 5 phút, chỉ cho publish camera và mic. Không cấp token cho người bị block, không phải member, hoặc room `ended`.
- LiveKit không thu hồi được token đã cấp. Webhook `participant_joined` đuổi người không còn là member, rồi đặt lại `role` theo DB.

## 3. Lệnh quyền

**Cách xử lý:** client gọi Route Handler. Route Handler kiểm tra host, ghi DB, rồi gọi LiveKit server API khi cần.

| Lệnh | Route Handler làm | Room biết bằng |
|---|---|---|
| Đổi theme, frame, mode, strip nháp, settings | Ghi DB. Đổi theme, frame, mode thì tăng `rooms.booth_version` | `ROOM_CHANGED` |
| Kick, block | Ghi DB, gọi `RemoveParticipant`. LiveKit lỗi: trả 503, host gọi lại | Người bị đuổi: LiveKit ngắt kết nối. Người khác: `ROOM_CHANGED` |
| Chuyển host | Ghi `rooms.host_id`, gọi `UpdateParticipant` cho host mới và cũ | `ROOM_CHANGED`, attribute `role` đổi |
| Bắt đầu session | Tạo `sessions`, `session_members` | `ROOM_CHANGED` |
| Kết thúc room | Đặt `ended`, gọi `DeleteRoom` | LiveKit ngắt kết nối |

`ROOM_CHANGED` không mang dữ liệu, nên packet giả chỉ gây một lần tải lại.

## 4. READY

**Vấn đề:** host đổi frame thì mọi READY cũ phải mất hiệu lực, mà không ai phải phát lệnh huỷ.

**Cách xử lý:** READY ghi kèm `rooms.booth_version`. Số cũ thì không tính.

- READY nằm trong `PRESENCE`, không lưu DB. Người mới vào gửi `ask: true` để mọi người gửi lại `PRESENCE`.
- Mở gallery hoặc studio là mất READY; call vẫn chạy.
- Bắt đầu session: máy host kiểm tra mọi người READY; server kiểm tra lại `booth_version`, danh sách member và frame. Lệch thì trả `STALE`.

## 5. Event tức thời

**Cách xử lý:** gửi data packet reliable (giữ thứ tự, tối đa 15 KiB) trên LiveKit. Riêng `FX` gửi lossy: mất một packet chỉ mất một hiệu ứng trang trí.

| Event | Payload | Ai gửi |
|---|---|---|
| `START_SHOT` | `sessionId`, `requestId`, `round`, `delayMs`; gửi: `retry`; nhận: `attempt` | host |
| `PRESENCE` | Màn đang mở, `readyVersion`, filter và accessory, `ask` | Mọi người |
| `SHOT_UPLOADED` | `round` | Người vừa upload |
| `ROOM_CHANGED` | Không có | Client vừa đổi state của room |
| `NUDGE` | `userId` | host, để nhắc một người READY |
| `FX` | `name` (tên accessory hoặc filter) | Người vừa chọn item có hiệu ứng; tối đa 2 packet mỗi giây. Máy nhận vẽ theo mức FX của chính nó |

## 6. Một session

**Vấn đề:** packet có thể mất, mạng có thể chập. Một máy thiếu shot thì strip không đủ.

**Cách xử lý:** chụp từng round, đủ shot mới sang round sau.

1. Máy host chờ mọi người mở màn booth, tối đa 12 giây, rồi xin server cấp `START_SHOT` cho round và phát cho cả room. Máy vào booth trễ vẫn nhận được lệnh vừa phát.
2. Mỗi máy xác minh và claim event, hiện dáng gợi ý 3 giây, countdown theo settings (3, 5 hoặc 10 giây), rồi chụp camera của mình.
   Mode `turns`: chỉ người đến lượt chụp.
3. Máy upload shot, ghi vào DB, gửi `SHOT_UPLOADED`. Cả nhóm thấy ảnh hiện dần lên strip.
4. Đủ shot: nghỉ 1,5 giây, host tự bắt đầu round sau.
5. Quá 15 giây vẫn thiếu: host thấy thiếu ảnh của ai, chọn chụp lại round hoặc huỷ session.
6. Round cuối đủ shot: database tạo strip và đặt session `done`.

- Mỗi round chụp lại tối đa 3 lần; lần sau nữa thì session bị huỷ. Chụp lại thay shot của cả round.
- Có người rời room, bị kick hoặc bị block giữa session: session bị huỷ, không có strip. Strip của session trước giữ nguyên.
- Không đồng bộ đồng hồ giữa các máy. Các máy lệch nhau bằng độ trễ packet và xác minh.
- Chụp xong, bấm "Chụp lại" là READY cho session sau với cùng frame. Mọi người bấm thì session mới tự bắt đầu.

## 7. Rớt mạng và rời room

| Chuyện | Cách xử lý |
|---|---|
| Rớt mạng, F5, đóng tab | Webhook `participant_left` ghi `disconnected_at`. Quá 20 giây chưa quay lại thì xoá khỏi room |
| Người bị xoá là host | Chuyển host cho member vào sớm nhất còn trong room. Host cũ quay lại là member |
| Host bấm rời | Giao host cho người khác rồi rời, hoặc đóng room |
| Cùng tài khoản mở máy thứ hai | Máy mới thay máy cũ |
| Room trống | LiveKit giữ room 5 phút, rồi gửi `room_finished`; room chuyển `ended` |
| Worker vào room | Không tính là người; kiểm tra theo việc đang giữ |

`livekit-server --dev` ở local gọi được webhook về máy dev. LiveKit Cloud không gọi tới được máy local.

## 8. Giới hạn gói free

| Dịch vụ | Giới hạn |
|---|---|
| LiveKit Cloud (Build) | 5.000 phút-người mỗi tháng, 100 kết nối đồng thời, 50 GB downstream |

Buổi 4 người chụp 15 phút tốn 60 phút-người; mỗi worker tính như một người. Dev dùng LiveKit local; LiveKit Cloud chỉ dùng trên
staging và main. App không dùng Supabase Realtime.
