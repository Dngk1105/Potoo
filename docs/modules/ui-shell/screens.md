# Màn hình: `ui-shell`

Mọi route dưới `/room`, `/gallery`, `/studio` cần đăng nhập: `proxy.ts` chuyển khách sang `/login?next=<path>`.

| Route | Màn | Component |
|---|---|---|
| `/` | Trang chủ | `app/page.tsx`, `RecentStrips` |
| `/login` | Đăng nhập | `app/(auth)/` |
| `/open-in-browser` | Hướng dẫn mở bằng trình duyệt thật | `app/open-in-browser/` |
| `/room` | Tạo room, nhập PIN | `NewRoomScreen` |
| `/room/{id}` | Prejoin | `PrejoinScreen` |
| `/room/{id}/lobby` | Lobby | `LobbyScreen` |
| `/room/{id}/booth` | Booth | `BoothScreen` |
| `/room/{id}/gallery` | Gallery của room | `RoomGallery` |
| `/room/{id}/studio` | Trang trí strip nháp | `DraftStudio` |
| `/gallery` | Strip của mình, đã lưu và chưa lưu | `PersonalGallery` |
| `/studio?stripId=` | Chỉnh strip đã lưu | `SavedStripStudio` |
| `/cluster` | Cụm worker | `app/cluster/`; 404 khi tính năng tắt |
| `/privacy` | Chính sách riêng tư | |
| `/dev/*` | Trang thử của người làm | 404 trên production |

## Trang chủ

| Thành phần | Chức năng | Ghi chú |
|---|---|---|
| Nút "Vào chụp" | Dẫn tới `/room` | Giữ nguyên `theme` đã chọn khi tạo `room` mới |
| Thanh 5 `theme` | Chọn `none`, `winter`, `birthday`, `summer`, `tet` | Lưu vào `potoo-booth-theme` (`localStorage`) và `data-booth-theme`. Ở mức `full`, chạy shockwave từ nút chọn và 14 hạt theo `theme` |
| Sân khấu máy ảnh 2D | Bấm máy ảnh hoặc nhấn `Enter` / `Space` | Đổi màu máy, hình trang trí trên máy và 2 `strip` nổi theo `theme`; chớp flash và đổi `sticker` Polaroid (không hiện bộ đếm); giữ pill tĩnh "Sẵn sàng · 4 chỗ". Ở mức `full` trên máy tính, ống kính theo con trỏ toàn trang |
| Đổi Sáng / Tối (`ThemeToggle`) | Đổi `data-mode` (`light` / `dark`) | Ở mức `full`, chạy Iris Ripple từ nút bấm. Giao diện tối bật vòng sáng ring-light và sao ở hai lề ngoài (từ 1280px trở lên) |
| Strip gần đây (`RecentStrips`) | Xem và mở `strip` đã lưu | Chỉ hiện khi đã đăng nhập |
| 3 thẻ bước | Tóm tắt 3 bước vào chụp | Có hiệu ứng spotlight theo con trỏ ở mức `full` |

Toàn bộ chuyển động trên Trang chủ chỉ dùng `transform` và `opacity`, giảm dần từ `full` sang `partial` và tắt sạch ở `lite` hoặc `prefers-reduced-motion: reduce`.

## Đăng nhập

| Thành phần | Hiện khi |
|---|---|
| Nút "Đăng nhập với Google" | Luôn hiện |
| 4 nút tài khoản mẫu | Không phải production. Chỉ chạy với Supabase local |
| Hộp lỗi | URL có `auth=error`. Đăng nhập Google lỗi hoặc bị huỷ thì quay về đây, giữ `next` |

Google không cho đăng nhập trong trình duyệt của Zalo, Messenger và các app tương tự. `proxy.ts` nhận ra và chuyển sang
`/open-in-browser`.

## Tạo room và prejoin

| Màn | User làm | Gọi |
|---|---|---|
| `/room`, thẻ Tạo room | Đặt tên room, chọn duyệt người vào, số giây countdown, số session tối đa | `POST /api/rooms`. Hết sức chứa thì hiện vị trí trong hàng đợi |
| `/room`, thẻ Vào room có sẵn | Nhập PIN 6 số hoặc dán link | `POST /api/rooms/peek`, rồi mở prejoin |
| `/room/{id}` | Đặt tên hiển thị, thử cam và mic, bấm "Vào lobby" | `POST /api/rooms/join`. Room cần duyệt thì chờ, vẫn thấy mình trong cam, bấm "Thôi chờ" được |

Link mời là `/room/{id}`. Prejoin báo lý do khi không vào được: room kết thúc, đủ 4 người, đang khoá, bị block, sai PIN quá nhiều.

## Trong room

`app/room/[id]/(call)/layout.tsx` giữ `RoomProvider` cho lobby, booth, gallery và studio, nên call chạy suốt. Các màn này không có menu của
app, vì bấm menu là rời call; `RoomHeader` thay chỗ. Ở gallery và studio có dải
video nhỏ dưới đáy (`CallDock`). `CallGate` thay màn khi user bị đưa ra khỏi room, hoặc đang mở room ở máy khác.

### Lobby

| Thành phần | Ai dùng | Ghi chú |
|---|---|---|
| Chọn booth (`BoothSetup`) | host | Theme, kiểu chụp, cách chụp, frame, tải frame của mình. Hiện khi bấm "Đổi booth". Chọn theme xem trước ngay màu, hiệu ứng và vòng chuyển theme (`ThemeRipple`) trên máy host; bấm Huỷ hoàn về theme đang lưu, bấm Xong lưu cho cả room mà không chạy lại vòng. Room mới: máy host tự nhận `theme` vừa chọn từ Trang chủ (nếu khác `none`) và chọn frame gần 4 slot nhất mà hợp số người |
| Giới thiệu booth (`BoothIntro`) | member | Hộp thoại khi vào lobby. Mỗi lần host đổi booth thì hiện `Toast` |
| Lưới video hoặc cảnh chung | Mọi người | Mode chung một slot: host kéo chỗ đứng, đổi cảnh |
| Strip xem trước | Mọi người | Chân strip có tên room và ngày nếu frame còn chỗ. Mỗi slot ghi tên người và round. host đổi chỗ hai slot bằng cách bấm lần lượt hoặc kéo slot này thả lên slot kia. Khi đã chọn một slot, các slot còn lại viền nét đứt nhấp nháy để báo có thể đổi. Viền chọn và viền kéo theo màu `primary` của theme |
| Filter, accessory | Từng người | Mode chung một slot có thêm "Chỉ lấy mình tôi" |
| Xử lý ảnh trên server | Từng người | Hiện khi tính năng worker bật. Hỏi đồng ý trước khi gửi video |
| READY | Từng người | Cần có kết nối, cam bật, host đã chọn frame |
| Người trong room | Mọi người xem | host: mời ra, chặn, giao host |
| Bắt đầu chụp | host | Bấm là host tự READY. Liệt kê ai chưa READY, nút nhắc; ai mất kết nối thì cho ra ngay được. Mọi người READY mới bắt đầu |
| Mời | Mọi người | Gửi link qua bảng chia sẻ của điện thoại, PIN, QR. Host một mình thì chỗ trống cạnh video là ô mời |
| Rời room | Mọi người | host: giao host hoặc đóng room |

### Booth

| Giai đoạn | Màn hiện |
|---|---|
| Chuẩn bị | Dáng gợi ý của theme, 3 giây |
| Countdown | Số đếm, âm thanh của theme, không có theme thì tiếng mặc định. Trình duyệt chặn tiếng thì có nút "Bật tiếng" |
| Gom ảnh | Shot hiện dần trên strip |
| Thiếu ảnh | host: "Chụp lại round này" hoặc "Huỷ session" (hỏi lại trước khi huỷ). Người khác: chờ host |
| Xong | Strip của cả nhóm, video mọi người vẫn chạy. Nút "Lưu và gửi ảnh" (mở bảng chia sẻ của điện thoại; laptop thì tải PNG), Lưu, Chụp lại, Gallery của room, Về lobby |
| Huỷ | Báo session đã huỷ và vì sao, về lobby |

Mode `turns`: màn ghi ai đang đến lượt.

### Gallery của room

Mọi strip của room, mới nhất ở trên. Strip không có mặt user thì chỉ hiện là có. Nút: Lưu, Chỉnh, Tải PNG. Bấm Chỉnh ở strip chưa lưu
thì lưu trước rồi mở studio. Room đã kết thúc: strip chưa lưu ghi "Sắp mất".

### Studio của room

host trang trí strip nháp: chữ, sticker. Người khác thấy thay đổi.

## Gallery và studio cá nhân

| Màn | Làm được gì |
|---|---|
| `/gallery` | Xem to, gửi, chỉnh, tải, xoá strip. Xếp theo ngày, mỗi lần tải 24 strip đã lưu. Xoá chỉ mất bản của mình. Mục "Chưa lưu" ở trên cùng: strip có mặt user mà chưa lưu, kể cả khi room đã kết thúc |
| `/studio` | Bấm một ảnh để chọn, rồi đổi chỗ slot (bấm nút đổi chỗ, hoặc kéo slot thả lên slot khác) hoặc chỉnh. Chữ, sticker, đổi frame cùng số slot, filter, accessory, lật ảnh, hoàn tác. Tự lưu sau mỗi lần sửa. Xuất PNG |

## Trạng thái lỗi trong room

| Tình huống | Màn hiện |
|---|---|
| Mất kết nối | Nhãn "Mất kết nối", nút "Vào lại"; máy tự thử lại mỗi 4 giây |
| Bị mời ra, vắng quá 20 giây, room kết thúc | `CallGate` báo lý do, có nút mở `/gallery` |
| Cùng tài khoản mở ở máy khác | Nút "Dùng máy này" |
| Cam hoặc mic bị chặn, bận, không có | `CallDeviceErrors`: hướng dẫn theo đúng máy, "Thử lại" đúng thiết bị lỗi. Không có cam thì vẫn ở lobby được; nút READY thành "Bật cam để READY" |
| Số người làm frame không hợp lệ | Nút gợi ý frame hợp lệ |
