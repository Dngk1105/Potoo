# Kịch bản demo 5 phút (F5)

3–4 người, mỗi người một thiết bị. Vai: **Host** (laptop, chiếu màn hình), **B** (điện thoại), **C** (điện thoại hoặc laptop thứ hai), **D** (tuỳ chọn, người thứ tư). Chưa diễn tập lần nào: mọi mốc thời gian là ước tính.

## Chuẩn bị trước 10 phút

1. Mọi người đăng nhập Google sẵn, cho phép camera và mic.
2. Host tạo sẵn một room, copy link mời. Không bấm bắt đầu.
3. Mở `/api/health` của bản demo: xanh. Mở `/cluster` (nếu bật worker): thấy máy "Đang bật".
4. Mỗi máy: bật nguồn, cắm sạc, tắt thông báo.

## Kịch bản

| Phút | Ai | Bấm gì | Nói gì |
|---|---|---|---|
| 0:00–0:30 | Host | Trang chủ, bấm "Vào chụp" | "Phô tô bút: photobooth online cho nhóm bạn. Mỗi người một thiết bị, chụp cùng lúc." |
| 0:30–1:15 | Host | Tạo room, chọn theme Mùa đông, mode "Chung một slot", gửi link | "Host chọn theme và kiểu chụp. Mời bạn bằng link." |
| 1:15–2:00 | B, C (D) | Mở link, đặt tên, vào lobby, thử cam, chọn accessory (Tai mèo, Kính tròn) | "Mỗi người tự chọn filter và accessory của mình. Thấy nhau qua video call." |
| 2:00–2:30 | Host, B, C | Bấm READY, rồi host bấm "Bắt đầu chụp" | "Mọi người READY mới vào booth. Server quyết định lúc bắt đầu." |
| 2:30–3:45 | cả nhóm | Không bấm; tạo dáng theo đếm ngược. Chụp 3–4 round liền | "Đếm ngược cùng lúc trên mọi máy. Nền và người được ghép vào cùng một slot." |
| 3:45–4:15 | Host | Kết thúc, xem strip ở gallery của room, bấm Lưu | "Một session ra một strip. Ai có mặt đều xem được." |
| 4:15–4:45 | B | Mở `/gallery` trên điện thoại, thấy strip; tải PNG | "Strip lưu theo tài khoản, mở được trên máy khác." |
| 4:45–5:00 | Host | (nếu bật worker) mở `/cluster` | "Máy xử lý video chạy riêng, thấy máy nào đang lo việc nào. Cảm ơn." |

## Khi có sự cố

| Sự cố | Dấu hiệu | Làm ngay |
|---|---|---|
| Mạng hỏng ở một máy | Người đó mất video, banner offline | Chờ tới 20 giây: người đó tự vào lại. Quá 20 giây: nói "app tự loại người rớt", mời họ vào lại bằng link. Host rớt thì chuyển host cho người khác, đừng F5 liên tục |
| Mạng hỏng ở cả phòng | Không ai nối được | Dùng hotspot điện thoại. Hết cách thì chiếu **bản quay màn hình quay sẵn** của một buổi chụp (quay trước, để trên laptop host) |
| Máy hỏng cam | Ô cam đen, báo lỗi quyền | Bấm "Đổi cam" nếu máy có hai cam. Không được thì mời người đó đổi máy khác. Tắt cam giữa lúc đang chụp không huỷ session: máy đó không gửi shot, host thấy thiếu ai và chụp lại được |
| Thiếu shot của một người | Round chờ lâu | Chờ tới 20 giây, host thấy tên người còn thiếu rồi bấm chụp lại |
| Worker không chạy | `/cluster` trống hoặc máy "Tắt" | Không cần làm gì: người dùng không bật xử lý bằng máy chủ, máy mỗi người tự cắt nền như bình thường. Tắt `NEXT_PUBLIC_WORKER_ENABLED` nếu cần (redeploy) và bỏ câu cuối của kịch bản |
| iPhone không có tiếng | Đếm ngược im | Bấm nút "Bật tiếng" hiện trên màn chụp. (Chưa thử iPhone thật) |
| Đăng nhập Google lỗi | Trang lỗi | Dùng tài khoản Google khác đã thử trước; đăng nhập email đã tắt |
| Hết dung lượng room | Báo phòng đầy | Dùng room khác; `ROOM_CAPACITY` do Dũng đặt |

## Đồ mang theo

Sạc dự phòng, một hotspot, bản quay màn hình quay sẵn, hai strip mẫu đã lưu (cho trường hợp không chụp được).
