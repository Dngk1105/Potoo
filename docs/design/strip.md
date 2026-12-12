# Strip: mode, round, slot và cách vẽ

Một session ra một strip. Lobby, booth, gallery và studio trao đổi strip bằng dữ liệu `StripDoc`, không bằng file PNG.
Luật và cách vẽ nằm trong `modules/strip`.

## 1. Mode và số round

**Vấn đề:** 1–4 người chụp vào frame có số slot bất kỳ. Số round phải tính được trước khi chụp.

**Cách xử lý:** host chọn mode và frame trong lobby. Strip chia đều slot cho mọi người.

| `mode` | Tên trên giao diện | 1 slot chứa | Số round | Frame hợp lệ |
|---|---|---|---|---|
| `per-person` | Mỗi người một slot, cùng lúc | 1 shot của 1 người | Số slot / số người | Số slot chia hết cho số người |
| `turns` | Mỗi người một slot, lần lượt | 1 shot của 1 người | Số slot | Số slot chia hết cho số người |
| `shared` | Chung một slot | Cả nhóm, tách nền, đứng trong một cảnh | Số slot | Mọi frame |

- `per-person` và `turns`: slot thứ `i` thuộc người thứ `i mod n`. Host đổi chỗ hai slot, không bỏ trống, không trùng.
- Số người đổi làm frame hết hợp lệ: lobby báo và gợi ý frame hợp lệ có số slot gần nhất. Chưa đổi thì không bắt đầu session được.

## 2. StripDoc

**Vấn đề:** strip phải mở lại để chỉnh được, kể cả khi frame, theme hoặc room đã xoá.

**Cách xử lý:** `StripDoc` giữ đủ mọi thứ để vẽ, trừ bytes của shot. Lưu ở `strips.canvas_json`.

| Trường | Giữ gì |
|---|---|
| `version` | `1` |
| `mode`, `members`, `rounds` | Lấy lúc bắt đầu session |
| `frame` | Bản chép FrameManifest |
| `slots` | Mỗi slot: round, cảnh nền (chỉ `shared`), danh sách lớp. Mỗi lớp: shot của một người, vị trí, cỡ, hàng, filter, accessory, khuôn mặt |
| `decor` | Text và sticker trên cả strip |

- Shot lưu ảnh gốc: không filter, không accessory, không lật gương. Filter và accessory gỡ được trong studio.
- Strip nháp trong lobby (`rooms.strip_draft`) đã là một `StripDoc` chưa có shot. Bắt đầu session thì chép sang `sessions.strip_draft`.
- Đủ shot thì database đổ shot vào bản nháp và tạo strip.
- Server từ chối `StripDoc` quá 256 KB, cạnh quá 4.000 px, hoặc có số vô lý.

## 3. Chụp

- Mỗi máy chụp camera của chính mình, không chụp lại video call. Shot dài tối đa 1.280 px, JPEG chất lượng 0,9.
- Máy dò khuôn mặt lúc chụp và lưu toạ độ kèm shot. Toạ độ dùng để cắt ảnh bám theo mặt, gắn accessory, cân cỡ đầu.
- Mode `shared`: máy tách nền shot và lưu thêm ảnh mặt nạ đen trắng cạnh shot. Mở lại strip không phải tách nền lần nữa.

## 4. Mode chung một slot

**Vấn đề:** mỗi người ngồi gần, xa, lệch một kiểu. Ghép thẳng thì đầu to đầu nhỏ, mép cắt lộ.

**Cách xử lý:**

| Bước | Làm gì |
|---|---|
| Cân cỡ đầu | Phóng để đầu mọi người bằng nhau, theo khuôn mặt lúc đó. Hình trực tiếp đo lại mỗi 0,4 giây và đổi từ từ; ảnh đo từng shot. Không thấy mặt thì dùng số đo lúc READY |
| Mép cắt | Không viền quanh người. Cạnh mà cam cắt mất người thì mờ dần |
| Chỗ đứng | Lưu theo phần trăm của slot, nên frame nào cũng dùng được. Mặc định vai kề vai. Host kéo người ở bất cứ đâu trên cảnh, phóng, đổi hàng trước sau |
| Ngồi quá gần cam | Lobby nhắc người đó lùi ra. Điện thoại xin cam 4:3 để thấy cả vai |
| Thứ tự vẽ | Cảnh nền, hàng sau, tiền cảnh, hàng trước |
| Chỉ lấy mình tôi | Người dùng tự bật; loại người khác trong hình. Mặc định tắt |

Hình trực tiếp và ảnh thật là hai đường riêng. Hình trực tiếp do máy người dùng hoặc worker tách nền; ảnh thật luôn do máy người
chụp tách nền. Worker hỏng giữa chừng thì strip vẫn đủ.

## 5. Một cách vẽ cho mọi nơi

Lobby, booth, gallery, studio và file PNG dùng chung `buildRenderPlan()`. Sửa cách vẽ thì sửa ở đó; không vẽ strip ở chỗ khác.

## 6. Lưu riêng

- Bấm Lưu: hệ thống tạo strip `personal` trỏ tới cùng các shot, không chép ảnh. Lưu hai lần vẫn một bản.
- Mỗi người chỉnh bản riêng của mình trong studio: đổi chỗ slot, đổi frame cùng số slot, filter, accessory, text, sticker.
- Không có chỉnh chung.
