# Phô tô bút: bản tóm tắt cho AI đọc và hỏi lại

## 0. Bạn (AI) cần làm gì

Đọc hết file này. **Chưa viết code, chưa lập kế hoạch.** Làm đúng ba bước:

1. **Kể lại** dự án bằng lời của bạn, tối đa 15 dòng, để người dùng biết bạn hiểu đúng hay sai.
2. **Chỉ ra chỗ mâu thuẫn hoặc thiếu**, nêu rõ mục nào với mục nào. Không có thì nói không có.
3. **Hỏi lại**, mỗi lượt tối đa 5 câu, câu quan trọng nhất trước.

Người dùng phụ trách kiến trúc, không rành hết thuật ngữ. Mỗi câu hỏi viết theo mẫu:

> **Câu hỏi:** một câu, tiếng Việt thường ngày.
> **Vì sao phải hỏi:** đoán sai thì hỏng cái gì.
> **Các lựa chọn:** 2–3 lựa chọn, kèm ví dụ, đánh dấu cái bạn đề xuất.

Dùng từ kỹ thuật thì giải thích ngay trong câu. Không hỏi lại điều đã ghi là chốt, trừ khi thấy nó mâu thuẫn hoặc không
làm được. Hỏi đến khi không còn câu nào làm kế hoạch đi sai thì dừng.

**Cách đọc mức chắc chắn:** không ghi gì là **đã chốt**. `[đề xuất]` là chưa ai chốt. `[chưa đo]` là con số hoặc khả năng
chưa thử.

## 1. Sản phẩm

Web photobooth cho nhóm bạn ở xa nhau, chạy trên điện thoại và laptop. Tối đa 4 người vào chung một room, gọi video, đếm
ngược chụp cùng lúc, ảnh tự ghép vào một dải ảnh. Mỗi người lưu bản của mình và chỉnh tiếp về sau.

Đồ án của nhóm 5 sinh viên. Khi demo, phần nào mạnh thì trình diễn phần đó. Hai điểm nhấn muốn có:

- **Chụp chung một khung cảnh:** bốn người ở bốn nơi được cắt nền, đứng cùng một bãi biển, thấy ngay lúc đang chụp.
- **Cụm máy xử lý hình:** nhiều máy gộp lại như một server, thêm bớt máy lúc nào cũng được mà người dùng không biết.

## 2. Từ dùng trong dự án

| Từ | Nghĩa |
|---|---|
| room | Phòng chụp, vào bằng PIN hoặc link |
| host, member | Người điều khiển room; người còn lại |
| lobby | Nơi cả nhóm gọi video và chuẩn bị |
| booth | Lúc đang chụp |
| session | Một lần chụp trọn vẹn, ra đúng 1 strip |
| round | Một lần đếm ngược rồi chụp. Một session có nhiều round |
| shot | Ảnh gốc của một người trong một round |
| frame, slot | Khung ảnh; một ô trong khung |
| strip | Dải ảnh thành phẩm: frame đã có ảnh |
| theme | Chủ đề của cả booth: nhiều frame, cảnh nền, filter, sticker, accessory, màu lobby, dáng gợi ý, âm thanh, kiểu chữ, kiểu đếm ngược |
| accessory | Đồ bám theo mặt, ví dụ tai mèo |
| sticker | Hình dán cố định lên strip, không dán lên video |
| READY | Báo đã sẵn sàng chụp |
| worker | Một máy trong cụm xử lý hình |

## 3. Câu chuyện sử dụng

1. **Trang chủ** chỉ có một nút "Vào chụp". Chưa đăng nhập thì đăng nhập Google rồi đi tiếp. Đã đăng nhập thì cuộn xuống
   thấy các strip gần đây.
2. **Vào room.** An tạo room, thành host. Bình, Chi, Dương vào bằng PIN hoặc link. Ai cũng qua prejoin: đặt tên, thử cam
   và mic.
3. **Chọn chủ đề.** An chọn theme, frame, mode. Ba người kia được giới thiệu chủ đề trước khi vào lobby.
4. **Lobby.** Cả nhóm gọi video, thấy trước strip sẽ chụp. Mỗi người chọn filter, accessory của mình. An xếp ảnh ai vào
   slot nào, đặt trước chữ và sticker. Mọi người READY, An bấm bắt đầu.
5. **Booth.** Hiện dáng gợi ý, đếm ngược, chụp. Chờ nhận đủ shot, ảnh hiện lên strip dở, rồi tự sang round sau. Không ai
   dừng lại chỉnh gì.
6. **Xong.** Cả nhóm cùng thấy strip, mỗi người có nút Lưu. Đóng lại là về lobby, chụp tiếp session mới.
7. **Về sau.** Chi mở gallery của mình, đưa strip đã lưu vào studio chỉnh một mình, tải PNG.

## 4. Luật đã chốt

### Hai mode

| Mode | Một slot chứa | Số round | Frame chọn được |
|---|---|---|---|
| Mỗi người một slot | 1 shot của 1 người | Số slot / số người | Số slot chia hết cho số người |
| Chung một slot | Cả nhóm trên một cảnh nền | Số slot | Mọi frame |

Ví dụ 4 người, frame 8 slot: mode đầu chụp 2 round, mode sau chụp 8 round.

### Room

- Room kết thúc khi host đóng, hoặc trống quá 5 phút.
- Host bấm "Rời room": popup cho chọn giao host cho người khác rồi rời, hoặc đóng room.
- Rớt mạng hoặc tải lại trang: chờ 20 giây. Quay lại kịp thì như chưa có gì. Không kịp thì tính là rời; nếu là host thì
  chuyển host cho người vào sớm nhất.
- Một tài khoản mở hai máy: máy mới đá máy cũ.
- Kick thì vào lại được, block thì không. Mục "duyệt người vào" trong settings mặc định tắt.
- Chặn người đoán PIN nhiều lần.

### READY và booth

- Mọi người READY thì mới chụp được. Host bấm bắt đầu, popup báo ai chưa READY.
- Đổi theme, frame hoặc mode, hoặc mở studio, là mất READY.
- Số người đổi mà frame hết hợp lệ thì phải đổi frame.
- Thiếu shot ở một round: host chọn chụp lại round đó. Một round hỏng quá 3 lần thì huỷ booth.
- Có người rời giữa chừng: huỷ booth, bỏ ảnh của session đó.
- Ảnh xấu không phải lý do chụp lại. Muốn thì mở session mới.
- Điện thoại quay dọc, laptop quay ngang: ảnh tự cắt bám theo mặt cho vừa slot, vào studio chỉnh lại được.

### Strip và ảnh

- Chỉ người có mặt trong strip mới xem, lưu, chỉnh được. Người vào sau chỉ biết là có strip đó.
- Lưu riêng: mỗi người có bản độc lập. Không có chỉnh chung, nhưng dữ liệu phải chừa chỗ để sau này thêm.
- Room kết thúc: strip chưa lưu còn 24 giờ rồi mất. Strip đã lưu còn mãi.
- Trong studio: gỡ được filter, accessory; đổi chỗ hai slot; đổi sang frame khác cùng số slot.
- Tải PNG tự do. Tạo link công khai cần mọi người có mặt đồng ý, tính năng này chưa làm.
- Xoá tài khoản: ảnh của người đó trong strip người khác giữ nguyên.
- Frame do user upload chỉ dùng trong room của chính họ.

## 5. Bốn phần của hệ thống

| Phần | Việc |
|---|---|
| Photobooth | **Chụp**: room, gọi video, chọn theme, READY, đếm ngược |
| Studio | **Chỉnh**: accessory, sticker, chữ, xếp slot, xếp chỗ đứng |
| Gallery | **Giữ**: xem, lưu, xoá |
| Effect | **Hình trực tiếp**: filter, dò mặt, tách nền |

Studio là công cụ, mở được từ lobby (chỉnh strip sắp chụp) và từ gallery (chỉnh strip đã lưu). Mở studio hay gallery khi
đang trong room thì cuộc gọi vẫn giữ.

Các phần không gọi nhau trực tiếp mà nói chuyện qua **dữ liệu strip**. Ví dụ: studio ghi "An đeo tai mèo", effect đọc rồi
vẽ lên mặt An, photobooth hiện hình đã vẽ. PNG chỉ sinh ra khi cần xem hoặc tải.

Dữ liệu strip gồm: frame, mode, các slot (mỗi slot có cảnh nền và các lớp ảnh, mỗi lớp là shot của một người kèm vị trí,
filter, accessory), và đồ trang trí (sticker, chữ). Shot luôn lưu ảnh gốc.

## 6. Cụm máy xử lý hình

- Mỗi người tự bật "Xử lý ảnh trên server", có popup báo video sẽ được gửi đi.
- Mỗi người là một việc. Worker rảnh tự đến nhận việc, lấy video của người đó từ LiveKit, tách nền, gắn accessory, phát
  lại vào room kèm mặt nạ đen trắng để máy xem cắt nền. Filter và cảnh nền do máy xem vẽ. Bốn người có thể do bốn máy lo.
- Worker chết thì việc hết hạn sau 5 giây, máy khác nhận `[đề xuất]`. Cam gốc hiện tạm trong lúc chờ.
- Worker có máy GPU, có máy chỉ CPU. Worker chỉ gọi ra ngoài, đóng thành Docker image, chạy trên laptop hay máy thuê đều
  được.
- **Không có worker thì máy người dùng tự xử lý.** Máy quá yếu thì chỉ hiện bóng người ở chỗ đứng.
- Ảnh vào strip luôn chụp từ cam gốc, không lấy từ video, nên cụm máy hỏng thì strip vẫn đúng.

Để bốn người đứng chung không loạn `[đề xuất]`: phóng cho đầu ai cũng to bằng nhau, đo một lần lúc READY; cảnh có lớp che
phía trước để giấu mép cắt; viền trắng kiểu sticker. Theme xếp sẵn chỗ đứng, host kéo chỉnh, đưa ra trước hoặc sau. Hình
luôn kiểu soi gương. Ai bị người đi ngang lọt vào hình thì bật "chỉ lấy mình tôi".

Có thể có một trang theo dõi cụm máy để trình diễn, không bắt buộc.

## 7. Công nghệ và tổ chức code

| Phần | Dùng |
|---|---|
| Web và API | Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, chạy trên Vercel |
| Đăng nhập, database, lưu ảnh | Supabase |
| Gọi video và gửi lệnh trong room | LiveKit |
| Worker | Python, MediaPipe `[đề xuất]` |

- **Một repo.** Web và worker nằm chung, không dùng monorepo tool.
- **Vertical Slice**: mỗi tính năng một thư mục, bên trong chia `logic`, `data`, `state`, `ui`, `server`.
- **Import một chiều:** route → màn hình (lobby, booth, gallery, studio) → năng lực (room, strip, theme, effects,
  group-slot) → core. Màn này không import màn kia, chỉ nối bằng đường dẫn. ESLint chặn import ngược.
- **Viết hàm theo ý nghĩa:** hàm trên đọc như kể chuyện, chi tiết nằm ở hàm dưới. Dừng chia khi tên hàm không nói thêm gì.
- **Kiểm code bằng bộ có sẵn** `[đề xuất]`: sonarjs, knip, better-tailwindcss, you-might-not-need-an-effect, Playwright (4 cam
  giả), ruff.

### Ai giữ trạng thái gì

Server giữ trạng thái của session, các máy chỉ đọc lại. Máy host giữ nhịp từng round. Mỗi máy chụp cam của chính mình rồi
upload. Server nhận đủ shot thì tạo strip.

## 8. Code hiện tại

Đã có trong code: đăng nhập, tạo và vào room, gọi video, kick, khoá room, lệnh chụp có chữ ký chống giả mạo, API lưu shot
và strip (giao diện chưa gọi tới), bản nháp giao diện lobby, chụp, gallery, studio. 507 test qua, nhưng chưa test nào cho
4 người chụp trọn một session.

**Vấn đề lớn nhất:** không ai giữ trạng thái của session. Nó nằm rải rác ở máy từng người, nên màn chụp là một hàm dài
2.362 dòng chỉ để giữ bốn máy khớp nhau.

Những chỗ lệch nặng với luật ở trên:

| Code đang làm | Phải thành |
|---|---|
| Mỗi máy tự chụp lại lưới video (640×360), mỗi người ra một strip khác nhau | Mỗi máy chụp cam của mình, chỉ có một strip chung |
| Strip lưu trong trình duyệt | Lưu trên server |
| Số round luôn bằng số slot, chưa có hai mode | Hai mode như mục 4 |
| Đi từng bước Lobby, Frame, Chụp, Kết quả | Một lobby duy nhất |
| Đổi trang là rớt cuộc gọi | Giữ cuộc gọi khi sang gallery, studio |
| Database: xoá room là mất mọi strip; ảnh gốc xoá sau 24 giờ | Strip đã lưu sống độc lập |
| Database: mỗi round chỉ chụp được một lần | Chụp lại được round |
| Host tải lại trang là mất quyền host ngay | Chờ 20 giây |
| Người lạ trong room bị hệ thống tự đuổi | Phải cho worker vào được |

## 9. Giới hạn hạ tầng

Demo chạy trên bản thật trên mạng (nhánh `main`). Dùng gói miễn phí, vừa làm vừa xử lý.

| Giới hạn | Mức |
|---|---|
| LiveKit | 5.000 phút-người và 50 GB mỗi tháng, 100 kết nối cùng lúc. Mỗi worker tính như một người |
| Lưu ảnh | 1 GB |
| Đăng nhập Google | Không chạy trong trình duyệt của Zalo, Messenger |

Nếu cả lớp khoảng 100 người vào chơi thì có hàng đợi lúc tạo room, làm ở giai đoạn cuối. Đã vào được thì phải chạy mượt;
mượt là bao nhiêu thì đo rồi mới định.

Máy thử: iPhone, Android, laptop Windows. Một máy có RTX 4060 Laptop.

## 10. Thứ tự làm

Hạn khoảng 2–4 tuần, có thể cắt bớt sau.

1. **Dọn code cũ:** bỏ phần giả lập room, trang đăng ký email, module rỗng.
2. **Dựng cấu trúc code** theo mục 7.
3. **Làm luồng chính:** vào room, lobby, chụp, strip, lưu, với mode mỗi người một slot.
4. **Làm tiếp:** mode chung một slot, studio, accessory, theme (dùng đồ tạm trước), upload frame, hàng đợi.

**Thử cụm máy chạy song song với bước 1–3.**

Làm trên nhánh riêng, không gộp vào nhánh chung cho tới khi người dùng đề xuất với nhóm.

## 11. Những chỗ chưa biết

| Chỗ | Vì sao lo |
|---|---|
| Video đi vòng qua cụm máy trễ bao nhiêu `[chưa đo]` | Trễ nhiều thì không tạo dáng được |
| Một máy xử lý được mấy người `[chưa đo]` | Quyết định cần bao nhiêu máy |
| Tách nền trên iPhone `[chưa đo]` | Có báo lỗi chạy sai trên Safari. WebRTC cũng không truyền được nền trong suốt |
| Chờ đủ shot mỗi round mất bao lâu `[chưa đo]` | Mạng chậm thì cả nhóm phải chờ |
