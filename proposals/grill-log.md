# Sổ ghi câu hỏi và quyết định

Ghi từng vòng hỏi. Chốt xong thì chuyển vào `ux-flow.md` hoặc `architecture.md`.

## Đã chốt với Dũng, 2026-12-10

| Vòng | Chốt gì |
|---|---|
| Họp nhóm | Luồng sử dụng, mục 1–7 của `ux-flow.md` |
| 0 | Chia sẻ strip cần mọi người có mặt đồng ý. Chưa thiết kế, chỉ chừa chỗ |
| 0 | Strip đã lưu riêng phải tách khỏi room |
| 0 | Frame lấy từ thư viện, về sau user đóng góp. 3 người dùng frame 6, 9, 12 slot |
| 0 | Mode chung một slot: tách nền, đặt lên cảnh chung. Làm riêng rồi nối |
| 0 | Host bấm bắt đầu session, popup báo ai chưa READY |
| 1 | Hạn chót: 2 đến 4 tuần |
| 1 | Duyệt người vào: mục trong settings, mặc định tắt. Kick vào lại được, block thì không |
| 1 | Host bấm "Rời room": popup xác nhận, room kết thúc. Host rớt mạng: chuyển host |
| 1 | Một màn lobby. Vào room thì chọn theme, frame trước; người vào sau được giới thiệu chủ đề booth |
| 2 | Theme gồm frame, cảnh nền, filter, sticker, accessory, giao diện lobby. Còn đề xuất thêm |
| 2 | Mode chung một slot làm song song, nối sau |
| 2 | Chỉ người có mặt trong strip mới xem, chỉnh, lưu. Người vào sau chỉ biết là có strip |
| 2 | Đổi theme hoặc frame: giới thiệu lại như lần đầu vào room, mọi người READY lại |
| 3 | Theme có nhiều frame (đang nghiêng về) |
| 3 | Chụp xong: cùng xem strip, có nút Lưu, đóng thì về lobby |
| 3 | Filter và accessory gỡ được trong studio. Dữ liệu chừa chỗ cho chỉnh chung |
| 4 | Theme lấy thêm: gợi ý tạo dáng, âm thanh, chữ trên strip, kiểu countdown. Chờ xem trước rồi mới chốt |
| 4 | Bản đầu tiên có cả: studio cơ bản, accessory trên mặt, 3–5 theme, user tự upload frame. Dũng cắt bớt sau nếu không kịp |
| 4 | UI theo nền của Quân. Dũng phụ trách kiến trúc hệ thống và mã nguồn |
| 3 | Ở lobby mở được gallery và studio, giữ call, mất READY, hiện mỗi người đang ở đâu |
| 5 | Lobby có strip xem trước. Host đổi chỗ slot trong lobby, mỗi người đổi chỗ trên bản riêng trong studio. Chỉ đổi chỗ |
| 5 | Mode chung một slot: phải thấy cảnh chung ngay lúc chụp, và phải có đường lui khi không chạy server |
| 5 | Cụm máy xử lý hình (cluster): gộp nhiều máy, có máy chỉ CPU, thêm bớt lúc nào cũng được, trong suốt với người dùng. Gắn filter, sticker, accessory ngay trong call |
| 5 | Mỗi người tự bật "Xử lý ảnh trên server", có popup cảnh báo |
| 5 | Cảnh nền: theme gán sẵn, host đổi được |
| 6 | Demo chạy trên main. Worker là service nối vào. Chừa đường đưa mọi thứ lên cloud |
| 6 | Cảnh chung: soi gương cả lúc chụp lẫn strip |
| 6 | Host xếp chỗ đứng. Chừa chỗ để sau này cả nhóm cùng kéo, đi kèm chỉnh chung |
| 6 | Hai người chung một cam: nút bật tắt "chỉ lấy mình tôi" trong lobby |
| 6 | Host đặt trước chữ và sticker trên strip trong lobby. Chừa chỗ để sau này ai cũng đặt được |
| 7 | Ranh giới: photobooth chụp, studio chỉnh (công cụ, mở ở đâu cũng được), gallery giữ, effect lo hình trực tiếp |
| 7 | Room kết thúc: strip còn 24 giờ rồi mới mất |
| 7 | Từng round một: chờ đủ shot, hiện lên strip dở, rồi countdown tiếp. Quá giờ thì chụp lại round, quá 3 lần thì huỷ booth |
| 7 | Ảnh cắt bám theo mặt, vào studio chỉnh lại được |
| 8 | Frame user upload chỉ dùng trong room của họ |
| 8 | Studio đổi được frame, cùng số slot |
| 8 | Demo có thể cho cả lớp khoảng 100 người vào. Chưa chốt số người tối đa |
| 8 | Trang theo dõi cụm máy: có, không bắt buộc, dựng từ log |
| 9 | Xoá tài khoản: giữ nguyên ảnh trong strip của người khác |
| 9 | Chỉ đăng nhập Google, bỏ đăng ký email |
| 9 | Hàng đợi khi tạo room, không giới hạn thời gian chơi. Làm ở giai đoạn cuối. Hạ tầng vừa làm vừa xử lý |
| 9 | Hai máy một tài khoản: đá máy cũ, tính là rời rồi vào lại |
| 9 | Rớt mạng hoặc F5: chờ 20 giây mới tính là rời, mới chuyển host |
| 9 | Làm trên nhánh `feat/photobooth-core`, tách từ nhánh của Quân. Quân có commit mới thì merge vào. Xong mới đề xuất nhóm, merge dev |
| 10 | Dũng quyết lúc nào báo nhóm. Làm trên nhánh riêng, không gộp vào dev |
| 10 | Thứ tự: dọn code cũ, dựng cấu trúc, làm luồng chính. Thử cụm máy chạy song song với cả ba |
| 10 | Tải PNG tự do. Chỉ cần mọi người đồng ý khi tạo link công khai |
| 10 | Sticker dán lên strip, không dán lên video |
| 11 | Xoá: mock realtime và trang `/dev/room`, trang đăng ký email, thư mục `modules/social`. Giữ bảng trong database, giữ camera giả lập |
| 11 | Theme dùng đồ tạm trước, nhóm thay đồ đẹp sau |
| 11 | Máy thử: iPhone, Android, laptop Windows |
| 11 | Chỉ commit, push khi Dũng đồng ý. Không ghi Co-Authored-By |
| 12 | Host giao quyền được: trong popup Rời room và trong danh sách người |
| 12 | Code chia theo ý nghĩa, không chặn số dòng. Lint dùng bộ có sẵn trên mạng |
| 12 | Dáng gợi ý: chữ, theme có hình thì hiện thêm |
| 12 | Chặn đoán PIN nhiều lần. Mức "trơn tru" chờ số đo thật |
| 13 | Server lo việc nặng: tách nền, gắn accessory. Máy xem tự vẽ filter và cảnh nền |
| 13 | Theme giữ cả 10 phần |
| 13 | Tổ chức code: Vertical Slice, import một chiều, hàm chia theo ý nghĩa, lint bằng bộ có sẵn |
| 14 | Không làm server lưu trữ trên máy dev. Gần demo đo lại, cần thì nâng gói Supabase một tháng. Gallery chỉ tải ảnh thu nhỏ |
| 14 | Kế hoạch chính thức ở `plan.md`, chờ Dũng duyệt |

## Vòng 15: luồng core hay luồng của Quân (2026-12-10 chiều)

Dũng chốt sau khi so với nhánh của Quân. Mới nhất, **thắng mọi file khác kể cả `user-words.md`**.

| # | Chốt | So với điều cũ |
|---|---|---|
| 1 | Hai mode. Mode mỗi người một slot có thêm "Cách chụp": cùng lúc, hoặc lần lượt từng người. Host chọn trước khi vào booth, mặc định cùng lúc | Mới, lấy của Quân |
| 2 | Chia đều slot, host chỉ đổi chỗ | Giữ |
| 3 | Không khoá số người. Frame lệch thì có nút gợi ý frame hợp | Giữ, thêm nút |
| 4 | Chụp xong chọn "Chụp tiếp" (giữ frame, mỗi người bấm một lần) hoặc "Về lobby" | Mới |
| 5 | Duyệt người vào vẫn là mục settings, mặc định **bật** | Đổi, trước là tắt |
| 6 | Lấy của Quân: đổi cam trước/sau, lobby 3 cột (điện thoại vẫn một cột). Bỏ thanh bước và cam trong strip | Mới |
| 7 | Dũng tự push, rồi Quân chuyển sang làm UI trên core. Lobby 3 cột để Quân làm | Mới |

## Claude tự chọn, Dũng thấy sai thì sửa

| Chuyện | Chọn |
|---|---|
| Host cũ quay lại sau 20 giây | Là member, không tự lấy lại host |
| Member rời room sớm | Vẫn xem và lưu được strip có mặt mình, như người ở lại |
| Lobby, studio, gallery của room | Là trang con của room, call giữ ở layout chung |
| Accessory trên strip đã chụp | Đổi được, vì lưu kèm tọa độ khuôn mặt |
| Cỡ shot | Cạnh dài 1280 điểm ảnh, JPEG |
| Số suất worker | Có trần, hết suất thì máy người dùng tự xử lý |
| Đếm 3 lần chụp lại | Tính riêng cho từng round |
| Mức chặn đoán PIN | Sai 10 lần mỗi phút thì chặn. Báo cho cả room khi có người vào |
| Nghỉ giữa hai round | 3 giây xem dáng gợi ý, rồi countdown 3 giây |
| Chữ in trên strip | Tên room do host đặt, và ngày chụp |
| Host rớt mạng giữa session | Quá 20 giây: huỷ booth và chuyển host |
| Người bấm rời room giữa session | Huỷ booth ngay, không chờ |
| Strip ở trang chủ | Strip gần đây của chính user. Chưa có thì hiện ảnh mẫu của hệ thống |

## Đang hỏi

| # | Câu hỏi | Đề xuất |
|---|---|---|
| 1 | Hình của chính mình trong cảnh chung bị trễ khi qua cụm máy | Đo độ trễ rồi tính |
