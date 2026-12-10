# Đề xuất: luồng sử dụng

**Trạng thái:** khung luồng nhóm đã chốt ngày 2026-12-10. Phần chi tiết Dũng chốt thêm, nhóm chưa duyệt.
**Thay thế:** bản đề xuất ngày 2026-12-05. Wireframe và bản Figma vẫn theo bản cũ, không dùng để làm UI.

File này chỉ nói luồng sử dụng, chưa nói UI hiển thị gì.

## Cách duyệt

1. Đọc mục 1–7, báo vào nhóm chat nếu có chỗ ghi sai điều đã chốt.
2. Xem câu đã chốt và câu đang hỏi ở `proposals/grill-log.md`. Kiến trúc ở `proposals/architecture.md`.
3. Người phụ trách gói xem dòng của mình ở mục 9.

## 1. Toàn cảnh

| Bước | User làm gì | Kết quả |
|---|---|---|
| Trang chủ | Bấm "Vào chụp", đăng nhập nếu chưa | Tạo room hoặc vào room có sẵn |
| Prejoin | Đặt tên, kiểm tra cam và mic | Vào lobby |
| Lobby | Chọn mode, frame, filter, accessory; báo READY | Mọi người READY thì vào được booth |
| Booth | Host bấm bắt đầu, chụp liền mạch mọi round | 1 session tạo ra 1 strip |
| Gallery của room | Xem mọi strip của room, lưu riêng strip muốn giữ | Strip cá nhân |
| Studio | Chỉnh strip cá nhân, một mình | Strip đã chỉnh |

Đổi so với bản 2026-12-05:

| Bản cũ | Bản này |
|---|---|
| Host chụp lúc nào cũng được | Mọi người READY mới vào booth |
| Dừng giữa hai round để xem lại, đổi frame | Chụp liền mạch tới hết session |
| 1 round = 1 strip, hoặc chọn round vào slot sau | 1 session = 1 strip, số round tính sẵn |
| Thay shot bằng shot round khác | Bỏ. Ảnh xấu thì mở session mới |
| Chỉnh chung strip trong studio | Bỏ. Mỗi người chỉnh bản đã lưu riêng |

## 2. Trang chủ

- Hero chỉ có một nút "Vào chụp".
- Chưa đăng nhập: bấm "Vào chụp" thì ra trang đăng nhập, xong thì đi tiếp vào chụp. Chỉ đăng nhập bằng Google, không có
  tài khoản khách.
- Đã đăng nhập: trang chủ có thêm đường vào gallery. Cuộn xuống thấy các strip nổi bật hoặc gần đây.

## 3. Vào room

1. User tạo room, hoặc vào room có sẵn bằng PIN hoặc link.
2. Tạo room: user chỉnh settings. Người làm từng tính năng quyết thông số nào cấu hình được.
3. Prejoin: user đặt tên hiển thị, kiểm tra cam và mic, rồi vào lobby.

Thứ tự của host: tạo room, prejoin, chọn theme, frame, mode, rồi vào lobby. Thứ tự của member: đăng nhập, prejoin, xem
giới thiệu chủ đề của booth, rồi vào lobby. Host đổi theme hoặc frame thì mọi người thấy lại phần giới thiệu này và phải READY lại.

Settings có mục "Duyệt người vào", mặc định bật. Tắt đi thì có PIN hoặc link là vào thẳng.

**Kick và block:** người bị kick vẫn vào lại room được. Người bị block thì không.

Room có tối đa 4 người. Không còn chia room theo chụp đơn, đôi, nhóm.

## 4. Lobby

Cả room gặp nhau qua video call. Host chọn mode và frame. Mỗi người chọn filter và accessory của mình; vào booth rồi
thì không đổi được.

**Hai mode:**

| Mode | 1 slot chứa | Số round | Frame chọn được |
|---|---|---|---|
| Mỗi người một slot | 1 shot của 1 người | Số slot / số người | Số slot chia hết cho số người trong room |
| Chung một slot | Cả nhóm trong cùng 1 round | Số slot | Mọi frame |

Không gán tự do một slot cho nhiều người.

**Theme** là chủ đề của cả booth: nhiều frame, cảnh nền chung, filter gợi ý, sticker, accessory, giao diện lobby.

**Trong lobby vẫn mở được gallery và studio** mà không rời room: call vẫn chạy, mất READY. Lobby hiện rõ mỗi người
đang ở đâu.

Mode chung một slot: tách nền từng người, đặt cả nhóm lên một cảnh chung, thấy ngay lúc chụp. Theme gán sẵn cảnh nền cho
từng slot, host đổi được. Mode này phát triển riêng rồi nối vào photobooth.

**Xử lý ảnh trên server:** mỗi người tự bật trong settings. Bật thì popup báo video sẽ gửi tới server để xử lý. Tắt, hoặc
server không chạy, thì máy người dùng tự xử lý.

**Strip xem trước:** lobby hiện strip, mỗi slot ghi tên người và round. Host bấm hai slot để đổi chỗ, đặt sẵn chữ và
sticker. Về sau mở cho mọi người cùng đặt.

**Xếp chỗ đứng** (mode chung một slot): theme xếp sẵn theo số người. Host kéo từng người, phóng to nhỏ, đưa ra trước hoặc
sau. Hình kiểu soi gương, cả lúc chụp lẫn trong strip. Mỗi người có nút "chỉ lấy mình tôi", mặc định tắt.

**Frame:** số slot cố định. Vị trí các slot do theme của frame quyết định. Frame lấy từ thư viện frame; về sau user
đóng góp được theme, frame, filter. Vì vậy số slot không giới hạn ở một danh sách cứng. Ở mode mỗi người một slot:

| Số người | Frame chọn được | Ví dụ |
|---|---|---|
| 1 | Mọi frame | Frame 4 slot: 4 round |
| 2 | 2, 4, 6, 8... slot | Frame 4 slot: 2 round |
| 3 | 3, 6, 9, 12... slot | Frame 6 slot: 2 round |
| 4 | 4, 8, 12... slot | Frame 8 slot: 2 round |

**Số người trong lobby thay đổi:** frame hết hợp lệ thì phải đổi frame mới vào booth được. Frame còn hợp lệ thì giữ
nguyên.

**Vào booth:** host bấm bắt đầu session. Popup báo ai chưa READY. Mọi người READY thì session mới bắt đầu được.

## 5. Booth

1. Session bắt đầu với frame, mode và danh sách người đã có trong lobby.
2. Hiện dáng gợi ý của theme: một câu chữ, theme nào có hình thì hiện kèm. Rồi countdown, mọi người chụp cùng lúc.
3. Chờ một nhịp để nhận đủ shot. Ảnh hiện lên strip dở cho cả nhóm thấy.
4. Đủ shot thì tự sang round sau. Không ai dừng lại để chỉnh hoặc đổi frame.
5. Đủ slot: session kết thúc. Cả nhóm cùng thấy strip vừa ra, mỗi người có nút Lưu.
6. Đóng màn đó thì về lobby. Strip vẫn nằm trong gallery của room.

Ví dụ: 4 người, frame 8 slot, mode mỗi người một slot. Round 1 lấp 4 slot, round 2 lấp 4 slot còn lại.

**Thiếu shot:** quá thời gian chờ, host thấy thiếu ảnh của ai và chọn chụp lại round đó. Một round hỏng quá 3 lần thì huỷ
booth. Chỉ chụp lại khi lỗi, không chụp lại vì ảnh xấu.

**Huỷ booth:** khi hỏng quá 3 lần, hoặc có người bấm rời room. Rớt mạng thì chờ 20 giây rồi mới tính là rời.

1. Bỏ mọi shot của session đó, không tạo strip.
2. Những người còn lại về lobby.
3. Đổi frame nếu frame hết hợp lệ, READY lại, mở session mới.

Strip của các session trước giữ nguyên.

## 6. Gallery và lưu riêng

- Gallery của room hiện mọi strip đã chụp trong room. Chỉ người có mặt trong strip mới xem, chỉnh và lưu được.
  Người vào sau thấy là có strip đó nhưng không xem được ảnh.
- Member rời room sớm vẫn xem và lưu được strip có mặt mình.
- Lưu riêng: user chọn một strip, hệ thống tạo strip cá nhân của user đó. Hai người lưu cùng một strip thì có hai
  bản độc lập.
- Room kết thúc khi host đóng room hoặc room trống. Strip chưa lưu riêng còn 24 giờ trong
  gallery của người có mặt, rồi mất. Strip cá nhân vẫn còn.
- Chia sẻ strip ra ngoài cần mọi người có mặt trong strip đồng ý. Tính năng chia sẻ chưa thiết kế; bản này chỉ giữ
  sẵn dữ liệu ai có mặt trong strip và chưa mở đường chia sẻ nào.
- Host bấm "Rời room": popup cho chọn giao host cho một người rồi rời, hoặc đóng room. Đóng room thì strip chưa lưu chỉ
  còn 24 giờ.
- Host giao quyền được cả từ danh sách người trong lobby.
- Host rớt mạng hoặc tải lại trang: chờ 20 giây. Quay lại kịp thì vẫn là host, không thì chuyển host cho member vào sớm
  nhất. Room vẫn mở.
- Một tài khoản mở hai máy: máy mới đá máy cũ.
- Xoá tài khoản: ảnh trong strip của người khác giữ nguyên.

## 7. Studio và dữ liệu chung

**Ranh giới:** photobooth để chụp, studio để chỉnh, gallery để giữ. Studio là công cụ, mở được từ lobby (chỉnh strip sắp
chụp) và từ gallery (chỉnh strip đã lưu). Trong room, mở studio là mất READY.

Đổi frame sau khi chụp: được, miễn cùng số slot. Ảnh tự cắt bám theo mặt, chỉnh lại được.

Frame do user upload chỉ dùng được trong room của chính họ.

User mở strip cá nhân trong studio để chỉnh, lúc nào cũng được, không cần còn room.
Mỗi người đổi chỗ các slot trên bản riêng của mình được. Filter và accessory chọn lúc chụp đều gỡ được, vì shot lưu ảnh
gốc. Dữ liệu thiết kế sao cho sau này thêm chỉnh chung mà không phải làm lại.

Photobooth, studio và gallery trao đổi với nhau bằng cấu trúc dữ liệu của strip, không bằng file PNG.

| Đối tượng | Thuộc về | Giữ gì |
|---|---|---|
| room | | Host, danh sách người (tối đa 4), settings |
| session | room | Frame, mode, danh sách người lúc bắt đầu, trạng thái: đang chụp, xong, huỷ |
| round | session | Số thứ tự |
| shot | round | Người chụp, ảnh gốc |
| frame | | Kích thước, theme, danh sách slot theo thứ tự |
| slot | frame | Vị trí, kích thước |
| strip | session | Frame, slot nào chứa shot nào |
| strip cá nhân | user | Bản sao của strip, kèm phần chỉnh sửa |

| Bên | Làm gì với strip |
|---|---|
| Photobooth | Tạo strip khi session xong |
| Gallery | Liệt kê, lưu riêng |
| Studio | Mở, chỉnh, lưu lại |

Một công cụ dùng chung convert strip sang PNG, khi cần hiển thị hoặc tải về.

## 8. Trạng thái lỗi

| Trạng thái | Đề xuất xử lý |
|---|---|
| Room đủ 4 người | Người thứ 5 không vào được, thấy lý do |
| Vào room khi booth đang chạy | Chờ ở lobby tới khi session xong |
| Cam bị chặn hoặc không có | Vẫn vào được lobby để gọi, không READY được |
| Mọi người cùng rớt mạng | Room kết thúc sau 5 phút trống (mặc định của LiveKit Cloud) |

## 9. Ảnh hưởng tới docs và code

### Docs

| File | Đổi gì |
|---|---|
| `docs/glossary.yaml` | Thêm `prejoin` và tên 2 mode. Sửa `session`, `strip`, `studio` (bỏ chỉnh chung) |
| `docs/architecture.md` | Bỏ chỉnh chung live ở tech stack và module `studio` |
| `docs/design/permissions.md` | Bỏ dòng "Chỉnh chung strip shared". Thêm điều kiện chọn frame |
| `docs/design/realtime.md` | Mục 4–5: các round tự nối nhau, chờ đủ shot; chụp lại round khi lỗi. Mục 6: bỏ kênh chỉnh chung |
| `docs/design/database.md` | Xem bảng "Chỗ phải sửa" |
| `docs/design/contracts.md` | Thêm type của session, round, shot, strip; công cụ convert sang PNG |

### Chỗ phải sửa

| Đang có | Cần |
|---|---|
| Docs ghi `shots` bị xoá sau 24 giờ, chưa có job nào làm | Giữ shot của strip đã lưu riêng, để studio còn chỉnh được từng slot |
| `strips.session_id` và `sessions.room_id` đều `on delete cascade`: xoá room là xoá mọi strip, kể cả strip cá nhân | Strip cá nhân tồn tại độc lập với room |
| Room `ended` chỉ đổi `rooms.status`, strip vẫn còn | Dọn strip và shot chưa lưu riêng khi room kết thúc |
| `sessions` không lưu mode và danh sách người chụp | Lưu cả hai lúc bắt đầu session, thêm trạng thái huỷ |
| `room_members.slot_index`: mỗi người giữ 1 slot cho cả session | Một người có nhiều slot, mỗi round một slot |
| `POST /api/rooms/join` không giới hạn số người | Chặn ở 4 người, kiểm tra trong transaction |
| `START_SHOT` không bảo đảm mọi máy nhận được, mỗi round chỉ chụp được một lần | Biết chắc đủ shot mới sang round sau, thiếu thì chụp lại được round |
| Giao diện chia 3 loại room, tối đa 8 người (`modules/room/archive-lobby-hub.tsx`) | Một loại room, tối đa 4 người |
| Giao diện chụp cả lưới video thành 1 ảnh (`captureBoothGridDataUrl` trong `room-lobby-flow.tsx`), chưa upload shot | Mỗi máy chụp cam của mình, upload qua API đã có |
| Có nút "Chụp lại tất cả" và hoàn tác shot (`booth-step.tsx`) | Bỏ cả hai |
| Danh sách frame viết cứng trong `modules/room/types.ts` | Đọc frame từ bảng `assets`, để thêm frame không phải sửa code |
| `POST /api/strips/{id}/share`: strip `personal` chỉ cần người lưu đồng ý là chia sẻ được | Khoá lại cho tới khi thiết kế tính năng chia sẻ |

### Người phụ trách

| Gói | Người | Việc chính |
|---|---|---|
| infra, database | Dũng, My | Migration cho `sessions`, `strips`; dọn strip theo room |
| contracts | Phú | Type dữ liệu chung, công cụ convert sang PNG |
| server-api | Bảo | Giới hạn 4 người, kiểm tra frame, huỷ session, lưu riêng |
| ui-shell | Quân | Trang chủ, prejoin, lobby, booth theo luồng mới |

## 10. Câu hỏi còn mở

Nằm ở `proposals/grill-log.md`.
