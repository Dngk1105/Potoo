# Đề xuất: luồng sử dụng và UX

**Trạng thái:** đề xuất, chờ nhóm duyệt. Chưa phải docs.
**Người đề xuất:** Dũng (bàn cùng Claude), 2026-12-05.
**Wireframe:** `wireframes/wireframes-photobooth.html` (24 màn, mở bằng trình duyệt, nút Prototype để bấm theo luồng) và
`wireframes/wireframes-photobooth-thumbnails.html` (4 phương án lobby trên điện thoại). Bản Figma: file
"Phô tô bút — wireframes" trong team student của Dũng.

File này nằm ngoài `docs/` vì luật repo: docs chỉ ghi điều đã chốt. Nhóm duyệt mục nào thì chuyển mục đó vào file
thiết kế tương ứng (bảng ở mục 9).

## Cách duyệt

1. Mỗi người đọc mục 1–8, mở wireframe để xem màn tương ứng.
2. Mục nào không đồng ý: ghi vào nhóm chat kèm số mục.
3. Mục 10 là câu hỏi còn mở, cần nhóm trả lời.

## 1. Ba app trong một repo

**Vấn đề:** luồng hiện tại là wizard: tạo room → lobby → booth → studio, đi từng bước cố định.

**Đề xuất:**

| App | Việc | Route |
|---|---|---|
| Photobooth | Video call, lobby, booth | `/room/...` |
| Studio | Chỉnh camera, shot, frame, strip. Nhúng vào photobooth và gallery | `/studio` (route riêng) và nhúng |
| Gallery | Lưu, xem, chia sẻ strip | `/gallery` |

- Vẫn là một app Next.js. Ranh giới giữa 3 app dùng `eslint-plugin-boundaries` đang có.
- Plugin `Effect` (chỉnh camera) chuyển từ `booth` sang `studio`. Việc này đổi người phụ trách và có thể đổi
  `core/contracts/`: cần Phú và người phụ trách `booth` đồng ý.
- Nghĩa của `studio` trong glossary mở rộng: chỉnh camera trước khi chụp, chỉnh shot, frame, strip sau khi chụp.

## 2. Vào room

1. Mở link, QR hoặc nhập PIN. Chưa đăng nhập thì chuyển tới đăng nhập, xong quay lại đúng room đó.
2. Không có tài khoản khách.
3. Pre-join: bật/tắt cam, mic, chọn camera (laptop chọn thiết bị để dùng webcam rời; điện thoại chọn camera trước
   hoặc sau), nhập tên trong room.
4. Tên trong room mặc định lấy `profiles.display_name`, sửa được, chỉ áp dụng cho room đó.

Room không chia theo số người. Host chỉnh settings lúc tạo room hoặc trong lobby. Settings để mở: tính năng mới thì
người làm hỏi nhóm có đưa vào settings không. Mọi thời gian và thông số (countdown, số round, thời gian xem lại shot)
nằm trong settings.

## 3. Lobby

Lobby là màn chính của room: video call, strip xem trước, chỉnh camera, nút Sẵn sàng.

- Strip xem trước chính là lưới video: video của mỗi người nằm trong slot của họ (phương án B trên bảng ý tưởng).
- Frame 6 slot: chạm một slot để xem to. Mode chung một slot: người đang nói hiện to, dải slot ở dưới (phương án D).
- Host xếp người vào slot: kéo thả trên laptop, chạm slot rồi chọn người trên điện thoại. Người dư hiện "Chờ slot".
- Chỉnh camera (filter, sticker, màu) mở studio dạng sheet hoặc panel, không rời lobby, không mất Sẵn sàng.
- Rời lobby (mở gallery, studio chỉnh ảnh): call thu thành thanh call nổi, vẫn phát camera, mất Sẵn sàng.
  Thanh call nổi có nút mic, camera, nhãn "Đang phát hình" và nút về lobby.

## 4. Booth

1. Host bấm chụp lúc nào cũng được. Còn người chưa sẵn sàng: host thấy popup liệt kê họ, bấm xác nhận để chụp.
2. Người chưa sẵn sàng nhận lời mời "Vào booth ngay" ở bất kỳ màn nào. Không nhận thì ở lại, vào được từ round sau.
3. Booth là lớp phủ lên lobby, không phải trang mới. Đóng lớp phủ là về đúng lobby lúc trước.
4. Giữa hai round: xem lại shot (thời gian trong settings). Host chỉnh frame, slot ở bước này; round sau tạm dừng.
5. Member có nút "Rời sau round này". Host có "Dừng sau round này".

Mỗi session không bắt buộc mọi người cùng chụp.

## 5. Hai mode ghép

| | Mỗi người một slot | Chung một slot |
|---|---|---|
| 1 round tạo ra | 1 strip: mỗi người một slot | 1 ảnh nhóm đã tách nền |
| 1 strip gồm | 1 round | Nhiều round, mỗi slot của frame chứa ảnh nhóm của một round |
| Số round | Tuỳ settings | Được nhiều hơn số slot; chọn round nào vào slot nào trong studio |
| Sau booth | Album của session giữ mọi strip (1 strip mỗi round) | Album có 1 strip chung và ảnh nhóm của mọi round |

## 6. Sau khi chụp

- Không có màn chọn bắt buộc. Thông báo "Session xong" mở gallery.
- Strip gắn với session. Session mới không thay session cũ.
- Mode mỗi người một slot: chỉ strip owner bấm "Giữ", đã chỉnh hoặc đã xuất mới vào gallery của owner đó. Strip
  còn lại chỉ nằm trong album của session.
- Gallery có một bản. Mở trong room thì mặc định lọc theo room; bỏ lọc để xem mọi strip được phép xem.
- Mọi member của room xem và chỉnh được strip chung của mọi session, kể cả session mình không chụp.

## 7. Studio

**Shot lưu ảnh gốc kèm thông số hiệu ứng lúc chụp,** để studio chỉnh lại hoặc gỡ hiệu ứng.

Strip có 4 lớp, chỉnh từ dưới lên:

| Lớp | Mỗi người một slot | Chung một slot |
|---|---|---|
| 1. Nền | Nền của frame | Nền của frame |
| 2. Nội dung slot | Shot: cắt khung, phóng to, lật, màu riêng, hiệu ứng lúc chụp | Cảnh nền của slot, rồi từng người đã tách nền: vị trí, kích thước, thứ tự, màu, hiệu ứng |
| 3. Viền frame | Đổi frame, shot tự xếp lại | Như bên trái |
| 4. Phủ cả strip | Filter chung, sticker, text, vẽ tay | Như bên trái |

- Thanh công cụ nhóm theo lớp: Shot (mode chung một slot là Round), Frame, Trang trí.
- Mode mỗi người một slot: mỗi người được thay shot trong slot của mình bằng shot của mình ở round khác.
- Mode chung một slot: cảnh nền mặc định chung theo chủ đề, đổi được cho từng slot.
- Filter có 2 mức: từng shot và chung cả strip.
- Vẽ tay là một `StudioTool`, làm khi có người phát triển. Mỗi nét gửi một lần khi nhấc tay, không gửi từng điểm.
- Xuất PNG. GIF để sau.

**Quyền chỉnh:**

| Phần | Ai chỉnh |
|---|---|
| Nội dung slot (mode mỗi người một slot) | Chỉ người được gán slot |
| Màu, hiệu ứng của một người trong slot chung | Chính người đó |
| Vị trí từng người trong lưới ảo | host |
| Lớp chung: nền, viền, filter chung, sticker, text | Mọi member của session, lock theo object |
| Đổi frame | host; member nếu bật "Member được đổi frame" |

**Đồng bộ:** Supabase Realtime (Presence, Broadcast) như `docs/design/realtime.md` mục 6. Lock theo object, hiện
avatar người giữ. Không hiện con trỏ người khác: 6 người gửi 10–20 vị trí mỗi giây là 60–120 message/giây, gói free
cho 100 message/giây.

**Lịch sử phiên bản:** làm nếu bộ nhớ cho phép. Đề xuất lưu `canvas_json` (ước tính vài chục KB mỗi bản, chưa đo),
giữ 20 bản gần nhất mỗi strip; PNG chỉ giữ bản xuất mới nhất. Bản cũ chỉ dựng lại đủ ảnh khi shot gốc còn
(`SHOT_RETENTION_HOURS` = 24 trên staging, main).

## 8. Trạng thái lỗi và trống

| Trạng thái | Xử lý |
|---|---|
| Camera bị chặn hoặc không có | Vẫn ở room, slot hiện ảnh đại diện, không vào booth |
| Room khoá, PIN sai, room `ended`, bị kick | Một màn chung: tiêu đề, lý do, "Thử lại", "Về trang chủ" |
| Gallery trống | Một hành động: Tạo room |
| Shot gốc sắp hết hạn | Album ghi "Shot gốc còn X giờ" |

## 9. Ảnh hưởng tới docs và code khi duyệt

| File | Đổi gì |
|---|---|
| `docs/glossary.yaml` | Mở rộng `studio`. Thêm thuật ngữ cho 2 mode ghép, `album` (nếu nhóm đồng ý tên) |
| `docs/architecture.md` | 3 app; `Effect` chuyển sang `modules/studio/` |
| `docs/design/permissions.md` | Bảng quyền chỉnh trong studio (mục 7) |
| `docs/design/database.md` | Cột tên trong room (ví dụ `room_members.display_name`); lưu thông số hiệu ứng của shot; bảng lịch sử `canvas_json`; cách đánh dấu strip đã "Giữ" |
| `docs/design/realtime.md` | Lời mời vào booth; tạm dừng giữa round khi host chỉnh frame |
| `docs/design/contracts.md` | `Effect` thuộc studio; thông số hiệu ứng đi kèm shot |
| `docs/modules/ui-shell/` | Màn và route mới theo wireframe |

## 10. Câu hỏi còn mở

1. Tên chính thức cho 2 mode ghép (PRODUCT.md đang gọi "Ô riêng" và "Chung khung").
2. Lock trong studio tự nhả sau bao lâu không thao tác.
3. Mức trần số người một room (để mobile không quá tải); PRODUCT.md đang ghi nhóm 2–8 người.
4. Giới hạn database gói free của Supabase cho lịch sử phiên bản: cần kiểm trên trang pricing trước khi chốt số bản giữ lại.
