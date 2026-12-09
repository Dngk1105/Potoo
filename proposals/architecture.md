# Đề xuất: kiến trúc hệ thống và mã nguồn

**Trạng thái:** bản nháp, chờ Dũng chốt. Chưa phải docs, chưa phải kế hoạch làm việc.
**Đi kèm:** `proposals/ux-flow.md` (luồng sử dụng), `proposals/grill-log.md` (câu đã chốt và đang hỏi).
**Số liệu đo từ:** nhánh `dev` tại `4e2a5ad`, nhánh `feat/redesign-ui` của Quân tại `c12ae61`.

## 1. Kết luận

| Nhánh trong brief | Chọn | Đổi ý khi nào |
|---|---|---|
| A. Cấu trúc repo | Một repo, gồm app Next.js và worker Python | Có app thứ hai viết bằng TypeScript |
| B. Port và mock | Giữ 5 port. Xoá mock realtime, giữ camera giả lập | Có người trong nhóm không chạy được Docker |
| C. Chia lớp | Đưa state của session về server trước, chia thư mục sau | |
| D. Tách nền, accessory | Cụm máy xử lý video trực tiếp, bật tắt được; tắt thì máy người dùng tự làm | Đo thử mà hình vẫn trễ khó chịu |

Nhánh C quan trọng nhất. Ba nhánh còn lại dễ đổi về sau, nhánh C thì không.

## 2. Bệnh gốc: không ai giữ state của session

Brief nói bệnh là file quá dài. File dài chỉ là triệu chứng. `room-lobby-flow.tsx` của Quân có 2.937 dòng, 31
`useState`, 36 `useRef`, 19 `useEffect`, vì nó phải tự giữ cho 4 máy khớp nhau:

| State | Đang nằm ở đâu | Hậu quả |
|---|---|---|
| Đang ở bước nào | `rooms.settings` (JSON), máy host ghi | Host ghi đè nhau; Quân phải viết hàng đợi ghi |
| Frame đang chọn | `rooms.settings`, trong khi database đã có cột `rooms.frame_id` | Hai chỗ giữ cùng một thứ |
| Đã chụp mấy shot | React của từng máy | Mỗi máy đếm một kiểu; Quân phải thêm số `revision` để sửa |
| Ai đã READY | Packet và React | Đổi frame thì phải phát "READY lại"; Quân phải thêm `readyResetNonce` |
| Đang chụp hay không | Không đâu cả | Không biết lúc nào phải huỷ booth |

Cắt file này thành 10 file thì được 10 file cùng giữ chung một đống state rối. Phải cho state về đúng chủ trước, code
tự ngắn lại.

Brief có ba chỗ không khớp code:

| Brief nói | Thực tế |
|---|---|
| `app/api/` phình thành tầng nghiệp vụ | 31 file, tổng 1.826 dòng, file dài nhất 219. Luật nghiệp vụ nằm trong hơn 30 hàm SQL, chạy trong transaction. Chỗ này khoẻ |
| 2 người sửa là conflict | `modules/room/` tới nay gần như chỉ Quân sửa (6/7 commit). Vấn đề ngược lại: mọi thứ dồn một chỗ nên người khác **không vào làm được** |
| Studio chỉnh chung live; `gallery`, `studio` rỗng | Nhóm đã bỏ chỉnh chung. Nhánh của Quân đã có cả hai |

## 3. Nhánh A: một repo hay tách

Chấm theo ba mục tiêu trong brief:

| Mục tiêu | Một repo, một app | Monorepo | Tách FE và BE |
|---|---|---|---|
| 5 người làm song song | Đủ: mỗi người một thư mục, ESLint đã chặn import sai | Như bên trái, thêm việc giữ các package khớp nhau | Kém: sửa một tính năng phải sửa hai nơi |
| Dễ đọc, dễ test | Như nhau | Như nhau | Như nhau |
| Tách service sau này | Thư mục có `index.ts` là cửa duy nhất, sau này chuyển thành package được | Sẵn sàng hơn | Sẵn sàng nhất |
| Giá phải trả ngay | Gần như không | 1–2 ngày đổi cấu trúc và CI (ước tính của brief) | Viết lại toàn bộ API và đăng nhập |

Từ khi có cụm máy xử lý, dự án có hai thứ chạy riêng: app Next.js và worker Python. Vẫn không cần Turborepo hay npm
workspaces, vì các công cụ đó chia sẻ package JavaScript, không giúp gì cho Python. Worker nằm ở `services/effect-worker/`,
hai bên nói chuyện qua LiveKit và API.

## 4. Nhánh B: port và mock

**Luật:** chỉ làm port khi nó che một SDK hoặc thiết bị. Không làm port cho database, không làm port để phòng xa.

| Thứ | Quyết | Vì sao |
|---|---|---|
| `RoomPort`, `RoomBus` | Giữ | Che LiveKit |
| `MediaSource` và camera giả lập | Giữ | Một laptop không mở được 4 webcam cho 4 tab |
| `StoragePort` | Giữ | Có sẵn hàng đợi upload lại khi mất mạng, đúng thứ booth cần |
| `AuthPort` | Giữ nguyên | Bỏ đi tốn công mà không được gì |
| Port xử lý hình (brief đề xuất) | Làm | Giờ có hai cách chạy: cụm máy, và máy người dùng. Hai cách nhận và trả cùng một thứ |
| `mock-room-store.ts`, nhánh `useRealBackend`, `REALTIME_ADAPTER=mock` | Xoá | Trong file lớn của Quân có 41 dòng rẽ nhánh mock/real. Mock sinh ra cho người không chạy được LiveKit, nhưng Supabase local đã bắt buộc Docker, mà có Docker là chạy được LiveKit |

Xoá mock thì xoá luôn trang `/dev/room`. Dũng đã đồng ý, làm trên nhánh riêng.

## 5. Nhánh C: state và chia lớp

### 5.1. Mỗi state có đúng một chủ

| State | Chủ mới | Các máy biết bằng |
|---|---|---|
| Theme, frame, mode của booth | Bảng `rooms` | `ROOM_CHANGED` rồi đọc lại |
| Session: đang chụp, xong, huỷ; ai chụp; mấy round | Bảng `sessions` và bảng mới `session_members` | `ROOM_CHANGED` rồi đọc lại |
| Strip nháp trong lobby | Bảng `rooms`. Bắt đầu session thì chụp lại một bản vào session | Nhận thao tác qua `RoomBus`, vào sau thì đọc lại |
| Shot, strip | Bảng `shots`, `strips` | `ROOM_CHANGED` rồi đọc lại |
| READY, đang ở lobby hay gallery hay studio | `RoomBus`, không lưu | Nhận thẳng packet |
| Cam, mic, countdown đang đếm | Từng máy | |

`rooms.settings` chỉ còn đúng settings: duyệt người vào, thời gian countdown, số session tối đa.

**READY lại khi đổi theme:** mỗi lần host đổi theme, frame hoặc mode, server tăng số phiên bản của booth. READY ghi kèm
số này. Số cũ thì không tính. Không ai phải phát lệnh "huỷ READY".

### 5.2. Một session đi qua các trạng thái

| Đang ở | Chuyện xảy ra | Chuyển sang | Ai quyết |
|---|---|---|---|
| Lobby | Host bấm bắt đầu, mọi người READY | Booth | Máy host kiểm READY; server kiểm frame và số người, rồi tạo session |
| Booth | Server nhận đủ shot | Lobby, có thêm 1 strip | Server |
| Booth | Thiếu shot của một round | Vẫn ở booth, host chọn chụp lại round đó | Máy host |
| Booth | Một round hỏng quá 3 lần, hoặc có người rời room | Lobby, không có strip | Server |
| Lobby hoặc booth | Host xác nhận rời room, hoặc room trống | Kết thúc | Server |

### 5.3. Từng round một, đủ shot mới đi tiếp

1. Máy host gửi `START_SHOT` cho round. Mọi máy countdown rồi chụp.
2. Các máy upload shot. Cả nhóm thấy ảnh hiện dần lên strip dở.
3. Đủ shot thì nghỉ một nhịp, rồi sang round sau.
4. Quá thời gian chờ mà thiếu: host thấy thiếu ảnh của ai, chọn chụp lại round hoặc huỷ. Một round hỏng quá 3 lần thì
   huỷ booth.

Chụp lại round chỉ dành cho lúc lỗi, không dành cho ảnh xấu. Chụp lại thì thay shot của cả nhóm ở round đó.

Có người rớt mạng thì chờ tối đa 20 giây, trong lúc chờ không trừ lượt chụp lại.

Chập mạng vài giây không còn làm hỏng session. Giá phải trả: mỗi round chờ người có mạng chậm nhất.

**Code phải sửa:** database hiện chỉ cho mỗi round một lệnh chụp (`unique (session_id, round)` trong
`k407_shot_events`), đã có máy nhận lệnh thì không mở lại được. Phải thêm số lần thử.

### 5.4. Chụp bằng cam của chính mình

Cả `dev` và nhánh của Quân đều để mỗi máy chụp lại lưới video call. Video xin ở 640×360 và đã nén qua mạng, nên ảnh mờ, và
mỗi người ra một strip khác nhau. Phải đổi: mỗi máy chụp cam của mình ở độ phân giải gốc rồi upload. Strip chỉ có một
bản, server tạo.

### 5.5. Ranh giới photobooth, studio, gallery, effect

Chia theo động từ, không chia theo màn hình:

| Phần | Việc | Giữ gì |
|---|---|---|
| Photobooth | **Chụp**: room, call, theme, frame, READY, countdown | room, session, shot |
| Studio | **Chỉnh**: accessory, sticker, chữ, xếp slot, xếp chỗ đứng | Không giữ gì, chỉ sửa strip được đưa cho |
| Gallery | **Giữ**: xem, lưu riêng, xoá, về sau chia sẻ | Strip cá nhân |
| Effect | **Hình trực tiếp**: filter màu, dò mặt, tách nền | Không giữ gì, chỉ đọc strip để biết vẽ gì |

**Studio là công cụ, không phải một nơi.** Photobooth mở studio để chỉnh strip sắp chụp. Gallery mở studio để chỉnh strip
đã lưu. Cùng một trình chỉnh, khác nhau ở strip đưa vào và ai được sửa. Luật duy nhất trong room: mở studio là mất READY.

Ví dụ tai mèo, ba phần không gọi nhau mà nói chuyện qua strip:

1. Studio ghi vào strip: "An đeo tai mèo".
2. Effect đọc, vẽ tai mèo lên mặt An.
3. Photobooth hiện hình đã vẽ.

Việc dễ nhầm chỗ:

| Việc | Của ai | Vì sao |
|---|---|---|
| Chọn filter màu trong lobby | Effect | Đổi là thấy ngay trên hình |
| Chọn theme, frame trước khi chụp | Photobooth | Quyết định số round |
| Đổi frame sau khi chụp (cùng số slot) | Studio | Chỉ là chỉnh strip |
| Xem strip của room | Gallery | Cùng gallery, lọc theo room |
| Xuất PNG | `strip` | Cả ba phần đều cần |

### 5.6. Tổ chức code: Vertical Slice, bên trong chia lớp

Mỗi tính năng một thư mục, gồm cả phần server của nó. Mượn của FSD luật import một chiều.

| Tầng | Thư mục | Được import |
|---|---|---|
| Route | `app/` | Mọi tầng dưới. File ở đây rất mỏng |
| Màn hình | `modules/lobby`, `booth`, `gallery`, `studio` | Năng lực, core. Màn này không import màn kia, chỉ nối với nhau bằng đường dẫn |
| Năng lực | `modules/room`, `strip`, `theme`, `effects`, `group-slot` | Core. Riêng `strip` được các năng lực khác import |
| Core | `core/ui`, `db`, `adapters`, `auth`, `config`, `contracts` | `core/contracts` |
| Worker | `services/effect-worker/` (Python) | Không import gì, nói chuyện qua API |

**Import một chiều:** tầng trên gọi tầng dưới, tầng dưới không biết tầng trên tồn tại. `booth` gọi `strip` để lấy số
round thì được; `strip` gọi ngược lên `booth` thì ESLint báo lỗi. Nhờ vậy sửa `booth` không làm hỏng `strip`, và
xoá một màn thì chỉ màn đó mất. Từ lobby sang studio là chuyển trang, call vẫn giữ (mục 5.7). Hiện `modules/room` của Quân đang import `modules/gallery`: đúng kiểu luật này cấm.

Bên trong mỗi module:

| Thư mục | Chứa |
|---|---|
| `logic/` | Hàm thuần, viết test ở đây |
| `data/` | Gọi API |
| `state/` | Hook, store |
| `ui/` | Component |
| `server/` | Logic server. Chỉ `app/api/` dùng, qua `server.ts` |
| `index.ts` | Cửa duy nhất cho module khác |
| `AGENTS.md` | Dưới 40 dòng: module làm gì, cửa nào, cấm gì. Cho người mới và AI đọc |

**`core/` là thư viện dùng chung.** Cần có, nhưng dễ thành chỗ chứa rác. Thứ gì chỉ vào `core/` khi đủ hai điều kiện: từ
hai module trở lên dùng, và không biết gì về photobooth. Nút bấm thì vào. Cách chia slot thì không, nó thuộc `strip`.

**So với FSD khi mở rộng:**

| Khi cần | Vertical Slice | FSD |
|---|---|---|
| Thêm hoặc bỏ một tính năng | Thêm hoặc xoá một thư mục | Sửa ở 3–5 tầng |
| Tách phần server thành service | Nhấc `modules/x/server` ra | FSD chỉ nói về frontend |
| AI sửa một tính năng | Đọc một thư mục là đủ | Phải đọc nhiều tầng |
| Nhiều màn dùng chung nhiều mảnh nhỏ | Dễ bị copy code nếu lười kéo xuống năng lực | **Tốt hơn**: có sẵn tầng cho việc này |
| Trên 20 màn, trên 10 người | Bắt đầu thiếu trật tự | **Tốt hơn** |
| Học và đặt tên | Dễ | Hay cãi nhau file này là widget hay feature; trùng tên `app` với Next.js |

Dự án có 4 màn và 5 người, nên chọn Vertical Slice.

Cài Zustand và TanStack Query như docs đã ghi.

**Cách viết hàm: chia theo ý nghĩa.** Hàm trên đọc như kể chuyện, muốn biết chi tiết thì mở hàm dưới:

```ts
async function runRound(round) {
  await showPose(round)
  await countdown()
  const shots = await captureEveryone(round)

  if (isComplete(shots)) return fillSlots(shots)
  return askHostToRetry(round, shots)
}
```

| Nên chia khi | Dừng chia khi |
|---|---|
| Đặt được tên theo nghiệp vụ, như `captureEveryone` | Tên chỉ lặp lại thân hàm |
| Muốn test riêng phần đó | Phải truyền sang từ 5 thứ trở lên |
| Chỗ khác cũng dùng | Hai hàm luôn phải đọc cùng nhau mới hiểu |
| Đang kể chuyện thì chen chi tiết kỹ thuật vào | Chia chỉ để bớt số dòng |

Không chặn theo số dòng. Chặn theo độ rối, xem mục 9.

### 5.7. Giữ call khi mở gallery, studio

Lobby, studio, gallery của room đều là trang con của room: `/room/{id}/lobby`, `/room/{id}/studio`, `/room/{id}/gallery`.
Kết nối LiveKit đặt ở layout chung `app/room/[id]/layout.tsx`, nên đi qua lại giữa các trang con thì call vẫn giữ. Ra khỏi
`/room/{id}` mới là rời room. Nút Back của trình duyệt chạy đúng mà không phải làm gì thêm.

Không đặt kết nối trong trang được: dự án bật `cacheComponents`, chuyển trang thì Next.js ẩn trang cũ và dọn effect của nó,
call sẽ rớt. Các trang phải chuyển bằng `router.push`; code hiện tại dùng `window.location.assign`, tải lại cả trang.

## 6. Nhánh D: cụm máy xử lý hình

### 6.1. Gọi là gì

Nhiều máy gộp lại như một là **cluster**. Máy điều phối chia việc, máy làm việc nhận việc: mô hình
**coordinator–worker**. Điều nhóm muốn, "thêm bớt máy lúc nào cũng được mà người dùng không biết", có tên là
**tính trong suốt** (transparency):

| Trong suốt về | Nghĩa là | Làm bằng cách |
|---|---|---|
| Vị trí | Không ai biết hình do máy nào xử lý | Máy xem chỉ biết "video đã xử lý của An" |
| Lỗi | Một máy chết, hình vẫn chạy | Mỗi việc có hạn 5 giây, worker phải gia hạn liên tục. Hết hạn thì máy khác nhận |
| Quy mô | Thêm bớt máy không phải sửa gì | Worker tự tìm đến xin việc. Không ai phải khai báo địa chỉ máy |
| Khác biệt | Máy GPU và máy CPU như nhau | Worker tự đo lúc bật xem kham được mấy người, nhận đúng sức mình |

Worker chỉ gọi ra ngoài nên chạy sau Wi-Fi nhà, chạy trên máy thuê hay Google Colab đều được (Colab cần kiểm điều khoản
trước).

### 6.2. Một người, một việc

1. An bật "Xử lý ảnh trên server". Popup báo video sẽ gửi tới server, An đồng ý.
2. Server ghi một việc: "xử lý video của An".
3. Worker đang rảnh nhận việc, vào room LiveKit, lấy video của An, tách nền, gắn accessory, rồi phát lại. Filter và
   cảnh nền do máy xem tự vẽ, vì nhẹ.
4. Các máy thấy có "video đã xử lý của An" thì hiện video đó. Không có thì hiện cam gốc.
5. Worker chết thì quay lại bước 3 với máy khác.

Bốn người trong room có thể do bốn máy lo. Đây là chỗ demo được: đang gọi thì rút điện một máy, hình vẫn chạy tiếp.

### 6.3. Hình trực tiếp và ảnh thật là hai đường riêng

| | Hình trực tiếp | Ảnh thật |
|---|---|---|
| Để làm gì | Thấy mình đứng trong cảnh, tạo dáng | Vào strip |
| Nguồn | Video đã nén, 640×360 | Cam gốc của từng người |
| Hỏng thì sao | Về cam gốc, vẫn chụp tiếp | Máy người dùng tự tách nền |

Cụm máy cắt nền cho ảnh thật trước; cụm tắt thì máy người dùng cắt. Lưu ảnh gốc kèm một ảnh mặt nạ đen trắng, về sau mở
strip không phải cắt lại.

Nhờ tách đôi, cụm máy có chậm hay chết giữa chừng thì strip vẫn ra đúng.

### 6.4. Khi không có cụm máy

| Bậc | Điều kiện | Người dùng thấy |
|---|---|---|
| 1 | Bật setting và có worker rảnh | Cảnh chung, do cụm xử lý |
| 2 | Máy người dùng đủ khoẻ | Cảnh chung, do máy mình xử lý |
| 3 | Máy yếu | Filter, và bóng người đánh dấu chỗ đứng. Strip ra vẫn có cảnh chung |

Mỗi người ở một bậc riêng. An dùng cụm, Bình tự xử lý, vẫn đứng chung một cảnh.

### 6.5. Những chỗ khó

- **WebRTC không truyền được nền trong suốt.** Worker gửi khung hình cao gấp đôi: nửa trên là hình, nửa dưới là mặt nạ
  đen trắng. Máy xem dùng mặt nạ để cắt nền. Cách này ít lem hơn tô nền xanh.
- **Accessory phải bám theo mặt** nên cần dò khuôn mặt từng khung hình. Sticker nằm cố định trên strip, không dính tới
  video.
- **Code hiện tại sẽ đuổi worker.** Webhook `participant_joined` loại mọi người không có trong `room_members`, và lưới
  video sẽ đếm worker thành người thứ 5. Phải sửa cả hai.
- **Worker chiếm chỗ trong LiveKit.** Đặt trần số suất cho cả hệ thống; hết suất thì máy người dùng tự xử lý. Một máy lo
  hai người cùng room chỉ tốn một chỗ.
- **Mỗi worker tốn thêm phút LiveKit.** 4 người kèm 4 worker là gấp đôi. Demo chạy trên main nên dùng LiveKit Cloud: một
  buổi 10 phút tốn 80 phút-người, gói free 5.000 phút được khoảng 60 buổi mỗi tháng. Dev và test thì chạy LiveKit local.
- **Worker không giữ khoá bí mật của LiveKit.** Server cấp token cho đúng room đang làm, vì máy cá nhân dễ lộ khoá.

### 6.6. Ghép nhiều người vào một slot mà không loạn

Thử ở `proposals/stage-preview.html`. Ảnh loạn vì mỗi người ngồi gần, xa, lệch một kiểu. Năm bước giữ cho gọn:

| Bước | Chống lỗi gì | Làm thế nào |
|---|---|---|
| 1. Cân cỡ đầu | Người ngồi sát cam thì đầu to gấp đôi | Dò khuôn mặt, phóng cho đầu ai cũng to bằng nhau, đặt đúng chỗ đứng |
| 2. Khoá số đo | Cân liên tục thì hình co giãn theo từng hơi thở | Đo lúc bấm READY, giữ nguyên suốt session |
| 3. Tiền cảnh | Cam chỉ quay nửa người, người hàng sau lộ mép cắt ngang | Cảnh có một lớp che phía trước, ví dụ đống tuyết, cái bàn |
| 4. Giới hạn kéo | Host kéo người lơ lửng hoặc ra khỏi hình | Mỗi hàng có vùng cho phép, kéo quá thì dừng |
| 5. Viền trắng | Mép cắt lem, thô | Viền kiểu sticker. Theme quyết có hay không |

**Thứ tự vẽ luôn là:** cảnh nền, hàng sau, tiền cảnh, hàng trước. Trong cùng một hàng, host xếp ai trước ai sau.

**Chỗ đứng là dữ liệu, không phải ảnh.** Mỗi người có: vị trí, cỡ, hàng, thứ tự. Theme có sẵn cách xếp cho 1, 2, 3, 4
người. Một cách xếp dùng cho cả session. Tọa độ tính theo phần trăm của slot, nên frame nào cũng dùng được.

**Một công thức vẽ cho mọi nơi.** Lobby, lúc chụp và strip đều gọi cùng một hàm, cùng dữ liệu, nên strip ra đúng y như
lúc nhìn thấy. Hình luôn kiểu soi gương; vào studio lật từng người được.

Mỗi người có nút "chỉ lấy mình tôi" trong lobby, để loại người đi ngang phía sau. Mặc định tắt: hai người ngồi chung một
máy thì giữ cả hai.

### 6.7. Đường lên cloud

| Phần | Bây giờ | Muốn mạnh hơn | Phải sửa code không |
|---|---|---|---|
| Web, API | Vercel | Nâng gói | Không |
| Database, ảnh | Supabase | Nâng gói | Không |
| Video call | LiveKit Cloud | Nâng gói, hoặc tự chạy LiveKit | Không, đổi địa chỉ và khoá |
| Worker | Máy của 5 dev | Máy GPU thuê | Không, chạy cùng một Docker image |
| Chia việc | Bảng trong Postgres | Hàng đợi riêng | Có, trong `modules/effects/server` |

Để được như vậy, worker phải giữ bốn luật:

1. Đóng thành Docker image. Mọi cấu hình nằm ở biến môi trường, không có đường dẫn máy ai.
2. Không giữ gì trên máy. Tắt máy này bật máy khác là chạy tiếp.
3. Chỉ gọi ra ngoài, không mở cổng.
4. Báo phiên bản khi xin việc. Server từ chối worker quá cũ.

Mỗi máy một khoá riêng, lộ máy nào thì thu khoá máy đó.

## 7. Dữ liệu

### 7.1. Strip

Tên tạm: `StripDoc`, lưu ở `strips.canvas_json`.

| Phần | Giữ gì | Ai ghi |
|---|---|---|
| `frame` | Bản chụp lại FrameManifest. Frame gốc bị xoá thì strip vẫn mở được | Photobooth |
| `mode` | Mỗi người một slot, hoặc chung một slot | Photobooth |
| `slots` | Mỗi slot: round, cảnh nền, danh sách lớp. Mỗi lớp là shot của 1 người kèm vị trí, cỡ, filter, accessory | Photobooth, studio |
| `decor` | Sticker, text trên cả strip | Studio |

- **Hai mode chung một cấu trúc.** Mode mỗi người một slot có 1 lớp mỗi slot; mode chung một slot có nhiều lớp và cảnh
  nền. Nhờ vậy mode chung một slot làm riêng được.
- **Gỡ được filter và accessory.** Shot lưu ảnh gốc. Filter là tên kèm thông số. Accessory là một lớp có vị trí, độ lớn,
  góc xoay, tính từ khuôn mặt đúng lúc chụp.
- **Đổi được accessory trong studio.** Lúc chụp lưu kèm tọa độ khuôn mặt. Dùng cho ba việc: đổi accessory, cắt ảnh bám
  theo mặt, cân cỡ đầu.
- **Cỡ ảnh.** Cam quay 1280×720, video call phát bản nhỏ hơn. Shot thu cạnh dài còn 1280 điểm ảnh, JPEG, trước khi upload.
  "Ảnh gốc" nghĩa là chưa có filter, không phải cỡ lớn nhất.
- **Xếp slot.** Mỗi slot trỏ tới một shot (người nào, round nào). Host đổi chỗ trong lobby, mỗi người đổi chỗ trên bản
  riêng trong studio. Chỉ đổi chỗ hai slot, không trùng, không bỏ trống.
- **Strip nháp.** Strip xem trước trong lobby đã là một `StripDoc`, chỉ là slot còn trống. Host đặt chữ, sticker, xếp
  slot, xếp chỗ đứng trên đó; chụp xong thì đổ shot vào. Lobby và studio dùng chung một trình chỉnh.
- **Chữ.** Theme chỉ gợi ý font và câu chữ ban đầu. Vào studio đó là một đối tượng text bình thường: sửa, đổi font, xoá.
- **Cảnh nền.** Chỉ có ở mode chung một slot: tấm ảnh phía sau cả nhóm sau khi tách nền. Theme gán sẵn cho từng slot,
  host đổi được.
- **Chừa chỗ cho chỉnh chung.** Mỗi đối tượng có `id` riêng. Chỉnh bằng thao tác nhỏ như "dời sticker X".
  Host chỉnh strip nháp thì member phải thấy ngay, nên đường gửi thao tác có sẵn từ bản đầu. Sau này mở cho mọi người
  cùng chỉnh chỉ là đổi luật quyền: ai được gửi.

### 7.2. Strip tách khỏi room

| Chuyện | Cách xử lý |
|---|---|
| User bấm lưu riêng | Tạo strip `personal`, trỏ tới các shot gốc qua `strip_shots` |
| Room kết thúc | Strip còn 24 giờ trong gallery của người có mặt, ghi "sắp mất". Sau đó xoá, trừ shot đang được một strip `personal` dùng |
| Xoá dòng session hoặc room | Strip `personal` còn nguyên: đổi khoá ngoại sang `on delete set null` |
| Shot quá 24 giờ | Không xoá nếu strip `personal` đang dùng. Docs có ghi việc dọn nhưng chưa có job nào |
| Member rời room sớm | Vẫn xem và lưu được strip có mặt mình, như người ở lại, tới hết 24 giờ sau khi room kết thúc |
| Ai có mặt trong strip | Suy ra từ `strip_shots`. Đây là chỗ chừa cho tính năng chia sẻ cần mọi người đồng ý |

Không copy ảnh: 4 người lưu cùng một strip thì Storage vẫn giữ một bộ shot. Storage gói free có 1 GB.

### 7.3. Theme

Theme là một loại asset mới trong bảng `assets`, trỏ tới frame, cảnh nền, filter, sticker, accessory, màu lobby, gợi ý
tạo dáng, âm thanh, kiểu chữ, kiểu countdown. Dùng chung đường upload và phân quyền sẵn có của asset, nên sau này user
đóng góp theme không phải làm hệ thống riêng. Bản đầu: frame user upload chỉ dùng được trong room của chính họ, nên
không cần ai duyệt. Giao diện của Quân là đen trắng, nên theme chỉ cần đổi bộ màu của lobby
và booth.

### 7.4. Quyền

- **Xem strip:** `can_view_strip()` hiện cho mọi member của room xem strip mới. Đổi thành chỉ người có mặt trong strip.
- **Rớt mạng:** chờ 20 giây rồi mới tính là rời. Host F5 và quay lại kịp thì vẫn là host. Code hiện tại chuyển host ngay
  khi webhook báo rời, không kiểm tra host đã quay lại chưa (`app/api/livekit-reconcile.ts`).
- **Một tài khoản hai máy:** máy mới đá máy cũ, tính là rời rồi vào lại. Trong booth vẫn được chờ 20 giây.
- **Xoá tài khoản:** ảnh trong strip của người khác giữ nguyên. Đổi `shots.user_id` sang `on delete set null`.
- **Kick và block:** `room_members.kicked_at` hiện là cấm vĩnh viễn, tức là block. Thêm kick thường: xoá membership, cho
  vào lại.

## 8. Nhánh của Quân lệch với luồng đã chốt

Quân đã hiểu đúng phần lớn: một loại room tối đa 4 người, bỏ chỉnh chung, 1 session = 1 strip, frame phải chia hết, 3 app.

| Quân đang làm | Đã chốt |
|---|---|
| Số round luôn bằng số slot, và mỗi slot chứa cả lưới video | Hai mode riêng. Mode mỗi người một slot: số round = số slot / số người |
| Có "Chụp 1 lượt", hoàn tác, chụp lại, đổi frame giữa session | Chụp liền mạch, không thao tác gì |
| Chọn filter trong booth | Chọn từ lobby |
| Qua bước tiếp theo không kiểm tra READY | Mọi người READY mới bắt đầu |
| Luồng 4 bước Lobby, Frame, Chụp, Kết quả | Chọn theme và frame trước, rồi một lobby duy nhất |
| Khoá gallery và studio khi đang ở trong room | Mở được, vẫn giữ call |
| Host bấm "Rời phòng" thì room kết thúc luôn, không hỏi | Có popup cảnh báo, host xác nhận mới kết thúc |
| Sau session bắt chọn Lưu hoặc Xóa | Cùng xem strip, có nút Lưu, đóng thì về lobby |
| Strip lưu trong `localStorage` dạng ảnh base64 | Strip lưu trên server, mở được ở máy khác |
| Frame viết cứng trong code | Frame đọc từ bảng `assets` |

Giữ lại ý của Quân: host duyệt người vào (mục settings, mặc định tắt), giới hạn số session mỗi room, camera giả lập.

## 9. Giữ design system khi nhiều người dùng AI

Nhánh của Quân đang rất sạch: trong `app/`, `modules/`, `core/ui/` không có thẻ `button`, `input` tự chế nào, chỉ 2 chỗ
dùng màu ngoài token (trang privacy). Khoá lại bây giờ gần như không phải sửa gì.

| Lưới | Bắt được gì | Chạy lúc nào |
|---|---|---|
| 1. Xoá bảng màu mặc định của Tailwind | `bg-red-500` không còn tồn tại, chỉ còn màu của nhóm | Viết là thấy sai |
| 2. ESLint | Class lạ, giá trị tự chế như `[13px]`, thẻ `button` trong module, import Radix ngoài `core/ui`, style inline | Trước mỗi commit. Hiện lint chỉ chạy lúc push |
| 3. `npm run check` | Lint, kiểu, test trong một lệnh | AI bắt buộc chạy trước khi báo xong, ghi trong `AGENTS.md` |
| 4. So ảnh màn hình | Lệch bố cục, đè chữ, vỡ trên điện thoại | CI, cho `/dev/ui` và các màn chính |

Lưới 1–3 bắt lỗi luật, lưới 4 bắt lỗi nhìn thấy. Đẹp hay xấu thì vẫn cần Quân xem. Theme đổi màu bằng biến CSS nên không
đụng lưới nào.

### Giữ code không phình

Dùng bộ có sẵn, không tự viết luật:

| Bộ | Bắt gì |
|---|---|
| `eslint-plugin-sonarjs` | Hàm rối: nhiều `if` lồng nhau, code lặp. Hàm dài mà thẳng tuột thì không báo |
| `knip` | File, hàm, thư viện không ai dùng. Dùng ngay cho việc dọn code cũ |
| `eslint-plugin-react-you-might-not-need-an-effect` | `useEffect` thừa, lỗi AI hay mắc. Bộ này còn mới nên chỉ cho cảnh báo |

Thêm hai bộ để kiểm chạy thật:

| Bộ | Bắt gì |
|---|---|
| Playwright | Mở 4 trình duyệt với 4 cam giả, chụp trọn một session. 507 test hiện có chưa test nào làm việc này. Dùng luôn cho lưới 4 (so ảnh màn hình) |
| `ruff` | Lint cho worker Python, thêm khi bắt đầu làm worker |

Không chọn: Ultracite (thay luôn cấu hình lint và Prettier đang có), Storybook (đã có trang `/dev/ui`), SonarCloud (trùng
`eslint-plugin-sonarjs`).

Code cũ sẽ báo lỗi nhiều: đo bằng luật có sẵn của ESLint thì 49 hàm rối quá mức 15. Ghi hết vào danh sách nợ bằng
`eslint --suppress-all`, code mới phải sạch. Trường hợp nặng nhất: `RoomLobbyFlow` là **một hàm dài 2.362 dòng**.

## 10. Rủi ro, thử sớm trước khi làm nhiều

| Rủi ro | Thử thế nào |
|---|---|
| Hình qua cụm máy trễ khó chịu | Một worker chỉ gắn filter, chạy qua LiveKit Cloud như lúc demo, quay lại đo độ trễ |
| Worker chết mà máy khác không nhận việc kịp | Tắt ngang một worker, đếm giây tới lúc hình trở lại |
| Một máy kham được mấy người | Chạy thử trên RTX 4060 và trên máy chỉ có CPU |
| MediaPipe trên iPhone chậm hoặc sai | Trang thử tách nền một ảnh trên điện thoại của nhóm. Lỗi được báo là khi chạy bằng GPU, nên thử cả CPU |
| Hết phút LiveKit miễn phí (5.000 phút-người mỗi tháng) | Dev dùng LiveKit local, chỉ demo mới dùng main |
| Hết 1 GB Storage | Đo dung lượng một shot thật rồi tính |

## 11. Demo cho cả lớp vào chơi

100 người cùng vào thì chạm trần nhiều thứ, nên có **hàng đợi**, làm ở giai đoạn cuối:

- Xếp hàng lúc tạo room. Tạo được là giữ sẵn chỗ cho 4 người, người vào bằng link không phải xếp hàng nữa.
- Sức chứa là một con số cấu hình, tăng giảm theo hạ tầng. Không đuổi room đang chơi.
- Đã vào được thì phải chạy mượt. Thà cho ít người vào.

| Giới hạn | Mức | Xử lý |
|---|---|---|
| Gửi mail xác nhận đăng ký | 2 mail mỗi giờ, khi dùng mail mặc định của Supabase | Bỏ đăng ký email trên staging và main, chỉ đăng nhập Google. Local giữ email cho 4 user mẫu |
| LiveKit: số kết nối | 100 cùng lúc, tính cả worker | Sức chứa ban đầu khoảng 60 người |
| Google không cho đăng nhập trong trình duyệt của Zalo, Messenger | Mở link từ nhóm chat là kẹt | Nhận ra thì hiện hướng dẫn "Mở bằng Chrome hoặc Safari" |
| LiveKit: dữ liệu tải về | 50 GB mỗi tháng | 100 người chơi 10 phút tốn khoảng 18 GB (ước tính, nếu mỗi luồng video 0,8 Mbps) |
| Cụm máy | Vài người mỗi máy | Hết chỗ thì tự về bậc 2, máy người dùng xử lý |

**Trang theo dõi cụm máy** (không bắt buộc): đọc từ log, hiện máy nào đang bật, đang xử lý cho ai. Không có trang này thì
cụm máy "trong suốt" tới mức người chấm không thấy.

## 12. Nguồn

- [MediaPipe Image Segmenter](https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter), [lỗi trên iOS Safari](https://github.com/google-ai-edge/mediapipe/issues/6142).
- [WebRTC và nền trong suốt](https://webrtchacks.com/how-to-make-virtual-backgrounds-transparent-in-webrtc/).
- [LiveKit: lấy và phát video từ Python](https://docs.livekit.io/transport/media/raw-tracks/).
- [eslint-plugin-better-tailwindcss](https://npmjs.com/eslint-plugin-better-tailwindcss): bắt class lạ trên Tailwind 4.
- [eslint-plugin-sonarjs](https://npmjs.com/eslint-plugin-sonarjs), [eslint-plugin-react-you-might-not-need-an-effect](https://npmjs.com/package/eslint-plugin-react-you-might-not-need-an-effect), [Ultracite](https://www.npmjs.com/package/ultracite).
- [Giới hạn mail của Supabase](https://supabase.com/docs/guides/auth/rate-limits).
- `docs/design/realtime.md` mục 8, `docs/design/database.md` mục 5: giới hạn LiveKit, Storage.
