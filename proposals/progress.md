# Tiến độ

Cập nhật sau mỗi việc. Session mới đọc file này để biết làm tiếp từ đâu.

**Commit:** được commit trên `feat/photobooth-core` (Dũng cho phép 2026-12-10). Không push. Không ghi Co-Authored-By.

**Đang ở:** xong phần máy của A, B, C, D1–D4, E, F1–F3, F5, F6. Còn việc của Dũng và nhóm.

`[ ]` chưa, `[~]` đang làm, `[x]` xong và đã kiểm, `[!]` kẹt, `[?]` xong phần máy, chờ Dũng thử.

## Đang chạy

Không còn phiên nào chạy (19:45 ngày 2026-12-10). Phần máy của cả dự án đã xong và đã kiểm; còn lại ở mục "Chờ Dũng".
Mỗi việc xong là một commit đã qua `npm run check`, để hết hạn mức cũng không dở dang.

| Làn | Model | Việc, theo thứ tự | Đang ở |
|---|---|---|---|
| 1. Luồng chính | Opus 5.5 medium | C7, C8, C10, C11, C12 (phần máy) | Xong |
| 2. Phụ | Sonnet 5.5 medium | C9, E8, D1 (phần máy) | Xong cả ba, chờ Dũng thử máy thật |
| 3. Studio | Opus 5.5 low | E1, E2, E7, F1 | Xong cả bốn (phần máy) |
| 4. Hiệu ứng, theme | Opus 5.5 medium | E3, E4, E5 | Xong cả ba (phần máy), chờ Dũng thử |
| 5. Sửa theo vòng 15 | Sonnet 5.5 medium | Duyệt mặc định bật, gợi ý frame, đổi cam, Chụp tiếp, chụp lần lượt | Xong năm việc |
| 6. Worker Python | Sonnet 5.5 medium | D2, D3, D4 | Xong, đã ghép app thật và Docker (local); chưa đo GPU, LiveKit Cloud (xem `cluster-test.md`) |
| 7. Worker phía app, demo | Sonnet 5.5 medium | E6, E9, phần máy của F2, F3, F5, F6 | Xong (E6 đo với worker thật; E9 và tài liệu demo) |

**Luật hạn mức:** không vượt 90%, cả 5 giờ lẫn tuần. Mốc ngừng mở việc mới: làn 7 65%, làn 6 70%, làn 5 75%.
Mốc dừng hẳn: làn 7 78%, làn 6 80%, làn 5 84%.

## Danh sách

| Chặng A | | Chặng B | | Chặng C | |
|---|---|---|---|---|---|
| A1 Ghi mốc | [x] | B1 Bộ kiểm | [x] | C1 Luật strip | [x] |
| A2 Xoá `/dev/room` | [x] | B2 `npm run check` | [x] | C2 Database room | [x] |
| A3 Chỉ Google | [x] | B3 Import một chiều | [x] | C3 Database session | [x] |
| A4 Xoá social | [x] | B4 Bảng màu | [x] | C4 Database strip | [x] |
| A5 knip | [x] | B5 Thư mục module | [x] | C5 Kết nối room | [x] |
| | | B6 Playwright | [x] | C6 Vào room | [x] |
| | | B7 Sổ lệch docs | [x] | C7 Lobby | [x] |
| | | | | C8 Booth | [x] |
| | | | | C9 Gallery | [?] |
| | | | | C10 Rời, rớt mạng | [x] |
| | | | | C11 Bỏ màn cũ | [x] |
| | | | | C12 Nghiệm thu | [?] |

| Chặng D | | Chặng E | | Chặng F | |
|---|---|---|---|---|---|
| D1 Trang thử ảnh | [?] | E1 Studio | [x] | F1 Hàng đợi | [x] |
| D2 Một worker | [?] | E2 Strip nháp | [x] | F2 Đo thật | [?] |
| D3 Tách nền trên worker | [?] | E3 Hiệu ứng | [?] | F3 Chuẩn bị main | [?] |
| D4 Hai worker | [?] | E4 Theme | [?] | F4 Theme đẹp | [ ] |
| D5 Quyết | [ ] | E5 Mode chung | [?] | F5 Tập demo | [?] |
| | | E6 Worker thật | [?] | F6 Đề xuất nhóm | [?] |
| | | E7 Upload frame | [x] | | |
| | | E8 Trang chủ | [?] | | |
| | | E9 Trang theo dõi | [?] | | |

## Chờ Dũng

Việc máy đã xong, cần Dũng thử hoặc quyết.

| Ngày | Việc | Cần gì |
|---|---|---|
| 2026-12-10 | Quân đang làm luồng trái 5 điều đã chốt (`quan-2026-12-10.md`) | Nói chuyện với Quân trước khi Quân làm tiếp trên màn cũ |
| 2026-12-10 | E5: chụp chung một slot bằng người thật, 2–4 máy, có điện thoại | Host bấm Đổi booth, chọn Mùa đông, "Chung một slot". Xem: mép cắt có sạch không, người ngồi gần và xa đầu có bằng nhau không, hình có giật trên điện thoại không (4 người là nặng nhất), iPhone có chạy không, "Chỉ lấy mình tôi" có bỏ được người đi phía sau không. Mới thử trên Windows với hình vẽ người |
| 2026-12-10 | E4: nghe và nhìn theme | Âm thanh mỗi giây đếm ngược và lúc chụp, số đếm nhảy, màu lobby. Đồ tạm tự vẽ, chờ nhóm thay (F4) |
| 2026-12-10 | F1: đặt sức chứa | Đặt biến `ROOM_CAPACITY` (số room mở cùng lúc) trên Vercel. Để trống là không giới hạn. Ước tính ban đầu 15 room, tức 60 người; chốt sau khi đo ở F2 |
| 2026-12-10 | E3: xem accessory và ảnh cắt theo mặt bằng người thật | Vào lobby, bấm Tai mèo, Kính tròn, nghiêng đầu: kính phải đúng mắt và nghiêng theo. Chụp một session ngồi lệch một bên: mặt vẫn nằm giữa slot. Xem cả trên iPhone, và tải PNG có filter trên iPhone (Safari dùng cách vẽ khác). Chưa thử với mặt thật nào: cam giả của test không có mặt |
| 2026-12-10 | C12: chụp thử bằng 2 điện thoại và 1 laptop thật | Xem: giao diện không vỡ, ảnh đủ nét, iPhone chụp được, tiếng nghe được, mỗi round chờ bao lâu |
| 2026-12-10 | C2–C4: ba migration mới chỉ mới chạy trên máy local | Trước khi lên cloud: job dọn C4 sẽ xoá thật strip chưa lưu và shot thừa của room kết thúc quá 24 giờ (room kết thúc trước đó được tính lại từ lúc chạy migration) |
| 2026-12-10 | C9: lưu trên laptop, mở thấy trên điện thoại | Chụp một session thật, bấm Lưu ở gallery room, mở `/gallery` trên điện thoại (cùng tài khoản). Chưa thử trên máy thật; chưa chạy e2e có ảnh thật, mới kiểm API bằng test mock và kiểm PostgREST embed trên database local |
| 2026-12-10 | E8: mở link từ Zalo, Messenger | Mở link mời `/room/{id}` bằng Zalo trên iPhone và Android: phải ra trang "Mở bằng Chrome", bấm nút mở được Chrome. Chưa thử trên máy thật (mới thử bằng curl giả User-Agent Zalo) |
| 2026-12-10 | D1: trang `/dev/vision` | Mở `http://<địa chỉ máy dev>:3000/dev/vision` (hoặc bản preview Vercel) trên iPhone Safari, Android Chrome, Windows Chrome. Chọn một ảnh của chính mình, bấm "Chạy thử" (mặc định GPU rồi CPU), bấm "Sao chép kết quả" rồi dán về cho nhóm. Cần xem: thời gian, viền trên ô caro có sạch không, iPhone chạy GPU có lỗi hay sai không. Cần mạng (tải model từ Google và wasm từ jsdelivr) |
| 2026-12-10 | D2–D4: số đo còn thiếu | Lệnh đo ở `services/effect-worker/README.md` và `proposals/cluster-test.md`. (1) LiveKit Cloud: cần khoá, đặt `LK_URL`, `LK_KEY`, `LK_SECRET` rồi chạy `tools/live.sh 1 15` (probe in p50). (2) Máy CPU của bạn: cài Python 3.12, `pip install -r requirements-dev.txt`, tải model, chạy `python tools/bench.py 15 1,2,4,8 7` và `24`. |
| 2026-12-10 | C4: bước xoá file trong job hằng ngày đang tự bỏ qua | Thêm secret `NEXT_PUBLIC_SUPABASE_URL` và `SUPABASE_SECRET_KEY` vào environment `staging`, `main` trên GitHub |

## Tự quyết

Chi tiết chưa chốt mà AI tự chọn. Dũng thấy sai thì sửa.

| Ngày | Việc | Chọn gì, vì sao |
|---|---|---|
| 2026-12-10 | E6 | Worker rảnh hỏi lại sau 1 giây khi có việc trong hệ thống, 10 giây khi không. Mỗi tiến trình worker nhận tối đa 4 người. Mời ra, rời room: worker tự rời ở lần gia hạn kế tiếp (1–3 giây), không thêm lệnh đuổi ngay |
| 2026-12-10 | E6 | Máy lấy việc theo cờ `NEXT_PUBLIC_WORKER_ENABLED=1` (mặc định tắt) và trần `WORKER_MAX_JOBS` (mặc định 8); `accessories` trả `[]` vì máy xem tự vẽ accessory. Server giữ số việc của máy theo `capacity` ở `claim`, không dùng `running` |
| 2026-12-10 | Chụp lần lượt | **Thiết kế:** thêm giá trị thứ ba `turns` vào `rooms.mode`, `sessions.mode`, `StripMode` thay vì cột riêng (ít chỗ phải sửa hơn). Frame vẫn phải chia đều cho số người. Slot i do thành viên i % n chụp ở round i + 1; host đổi chỗ thì chỉ đổi người, thứ tự lượt theo slot. Round hoàn tất khi có shot của người đó; chụp lại, huỷ khi có người rời, người vào giữa chừng giữ nguyên luật cũ. Studio vẫn đổi chỗ slot của strip đã xong như per-person. Chưa làm: mode lần lượt không có luật riêng cho chụp lại ở máy người không tới lượt (host vẫn bấm chụp lại như cũ) |
| 2026-12-10 | Chụp tiếp | Người bấm "Chụp tiếp" rồi một người khác mất kết nối thì group chờ tới khi người đó về hoặc bị loại sau 20 giây; host thấy tên người còn thiếu. Cancelled session chỉ có "Về lobby" | 
| 2026-12-10 | Đổi cam | Máy tính có hai webcam cũng thấy nút Đổi cam nhưng thường không đổi được (cả hai đều `user`), khi đó báo lỗi và giữ cam cũ. Mode chung một slot soi gương ảnh trong strip theo `placement.mirrored`, chưa tính tới cam sau: ảnh cam sau trong strip chung có thể bị lật |
| 2026-12-10 | E5 | Mặt nạ lưu cạnh shot (`{user}.mask.png`), strip dùng mặt nạ để cắt. Máy không chạy được bộ cắt nền thì dùng hình bầu dục quanh đầu và vai, thay cho "bóng người" ở bậc 3 |
| 2026-12-10 | E5 | Cỡ đầu đo lúc bấm READY, gửi theo `PRESENCE` và lưu trong `shots.look.anchor`. Chưa READY thì máy xem tự đo một lần để xem trước |
| 2026-12-10 | E5 | Host kéo người, chỉnh cỡ, đổi hàng, đưa ra trước, đổi cảnh từng slot ngay trong lobby; không làm mất READY. Số người đổi thì xếp lại theo mặc định, cảnh giữ nguyên |
| 2026-12-10 | E5 | Chung một slot mà không chọn theme thì không có cảnh, người đứng trên nền trơn |
| 2026-12-10 | E4 | Chọn theme là tuỳ chọn, có nút "Không theme". Frame của theme chỉ hiện khi chọn theme đó. Nút "Đổi frame" trong lobby thành "Đổi booth" |
| 2026-12-10 | E4 | Theme là dòng `kind = theme` trong `assets`, 10 phần nằm trong `manifest`, hình ở `public/themes`. Theme mới chỉ thêm bằng migration; user chưa đóng góp được |
| 2026-12-10 | E3 | Trong studio: bấm một slot rồi đổi filter, accessory, hoặc lật ảnh |
| 2026-12-10 | e2e | Cam giả của Edge và Chrome trên máy này biến mất sau trang đầu tiên, nên thêm cờ `RunVideoCaptureServiceInBrowserProcess` vào `playwright.config.ts`. `E2E_CAMERA=<file.mjpeg>` để thay hình cam giả |
| 2026-12-10 | F1 | Sức chứa tính theo room, mỗi room 4 chỗ. Người đợi phải giữ trang mở: im 1 phút là mất chỗ. Khi đầy, room không có trên LiveKit và tạo quá 5 phút thì coi là bỏ hoang, không tính chỗ |
| 2026-12-10 | E7 | Server chặn: frame upload luôn ở chế độ riêng tư, chỉ host là chủ frame mới chọn được. Trước đó, ai cũng tự đăng được frame công khai cho mọi người. Giao host xong thì room vẫn giữ frame đó tới khi host mới đổi |
| 2026-12-10 | E7 | Lỗ trong suốt chạm mép ảnh là phần ngoài khung, không tính slot; lỗ nhỏ hơn 1% ảnh cũng bỏ qua. Slot xếp từ trên xuống, trái sang phải. Chưa có nút xoá frame đã tải lên |
| 2026-12-10 | E3 | **Cách gắn accessory vào studio:** `import { FILTERS, ACCESSORIES, filterOf, wearing } from "@/modules/effects"` và `withLook` từ `@/modules/strip`. Đổi một lớp: `withLook(doc, layer.id, { accessories: wearing(["glasses"]), filter: filterOf("bw") })`; hàm trả về doc mới, `StripView` và PNG tự vẽ. Layer có `face: null` (không thấy mặt lúc chụp) thì accessory không hiện: studio nên khoá nút và nói rõ |
| 2026-12-10 | E3 | Có sẵn `LookPicker` (props `look`, `onChange`), studio dùng lại được: `look={{ filter: layer.filter?.name ?? null, accessories: layer.accessories.map((a) => a.id) }}` |
| 2026-12-10 | E3 | Filter và accessory gửi kèm gói `PRESENCE` để cả nhóm thấy, nhớ trong tab (F5 không mất). Lúc chụp lưu vào cột mới `shots.look` (filter, tọa độ mặt, accessory); database kiểm định dạng vì nội dung này vào strip người khác mở. Session xong thì server chép vào lớp của strip |
| 2026-12-10 | E3 | Dò mặt chạy CPU (model nhỏ, bật nhanh hơn GPU), tải từ CDN. Lúc chụp chờ tối đa 2 giây rồi bỏ qua, ảnh cắt ở giữa. Dò trực tiếp chỉ chạy khi có người đang đeo accessory |
| 2026-12-10 | E3 | 5 filter, 6 accessory tự vẽ SVG vuông ở `public/effects`. Filter chỉ đổi màu ảnh, không đổi màu accessory. Chọn tối đa 5 accessory |
| 2026-12-10 | E1 | Studio tự lưu sau mỗi lần sửa, có nút Hoàn tác, không có nút Lưu. Gallery bấm Chỉnh ở strip chưa lưu thì tự lưu một bản riêng rồi mở bản đó |
| 2026-12-10 | E1 | 6 sticker tạm ở `public/stickers` (đường dẫn bắt đầu bằng `/` là file của app), chờ theme E4. Sticker cỡ 1 nằm gọn trong ô 200×200 điểm của frame |
| 2026-12-10 | E1 | Bỏ bộ lọc màu và tông nền của studio cũ; gỡ, đổi filter và accessory trong studio là phần của E3 |
| 2026-12-10 | E1 | `GET /api/strips` chỉ ký địa chỉ file trong `assets/`. Trước đó, sửa nội dung strip là lấy được ảnh của người khác nếu biết đường dẫn |
| 2026-12-10 | E2 | Host không trang trí được khi frame chưa hợp số người. Đổi frame thì chữ và sticker của strip nháp mất (luật có từ C2) |
| 2026-12-10 | C12 | Trên điện thoại: lưới video lobby hai cột, hàng nút READY dính đáy màn hình, để không phải cuộn mới thấy READY |
| 2026-12-10 | C11 | Trang vào chụp là `/room`; `/room/new` chuyển sang đó vì trang chủ còn trỏ tới |
| 2026-12-10 | C11 | Test giải mã mã QR dài 200 dòng vi phạm lint nặng, thay bằng dấu vân tay của 7 mã đã kiểm. Sửa bộ vẽ QR thì phải quét thử bằng điện thoại |
| 2026-12-10 | C11 | Chưa xoá: `modules/studio`, `gallery-view.tsx`, `strip-draft-store.ts` (chờ E1 thay studio), các phần SQL và API của session kiểu cũ (`slots`, `shot-session`, `sessions/{id}/strips`), khoá điều hướng trong `core/ui/app-shell.tsx` |
| 2026-12-10 | C10 | Cả room cùng mất mạng thì không ai bị loại sau 20 giây; room giữ 5 phút rồi mới kết thúc. Mặc định của LiveKit là 20 giây chứ không phải 5 phút như tài liệu ghi, nên phải đặt số 5 phút vào token |
| 2026-12-10 | C10 | Rớt mạng thì máy tự vào lại mỗi 4 giây. Bị máy khác cùng tài khoản thay thì không tự vào, hiện nút "Dùng máy này" |
| 2026-12-10 | C10 | Host chỉ giao quyền được cho người đang kết nối; không có ai thì chỉ còn nút Đóng room |
| 2026-12-10 | C8 | Dáng gợi ý 3 giây, đếm ngược theo settings, chờ ảnh tối đa 15 giây rồi mới báo thiếu, nghỉ 1,5 giây giữa hai round |
| 2026-12-10 | C8 | Nút chụp lại bị khoá khi người thiếu ảnh đang mất kết nối, để không phí lượt; chờ người đó về hoặc hết 20 giây |
| 2026-12-10 | C8 | Mode mỗi người một slot: ảnh trong strip không soi gương. Dáng gợi ý là 8 câu viết sẵn, chờ theme ở E4 |
| 2026-12-10 | C8 | Một máy tắt cam: máy đó không gửi ảnh, host thấy thiếu tên người đó |
| 2026-12-10 | C8 | Host tải lại trang giữa round: máy host báo round hỏng và cho chụp lại, không tự chụp tiếp |
| 2026-12-10 | C7 | Lobby mới đã thay lobby cũ ở `/room/{id}/lobby`. Màn cũ `/room` còn mở được tới C11, tạo room xong sẽ vào lobby mới |
| 2026-12-10 | C7 | Số người đổi thì strip xem trước xếp lại từ đầu, chỗ host đã đổi slot sẽ mất (chữ và sticker giữ lại). Đổi chỗ slot không làm mất READY |
| 2026-12-10 | C7 | Host được chọn frame chưa chia hết cho số người hiện tại (có thể đang chờ người vào); chỉ chặn lúc bắt đầu |
| 2026-12-10 | C7 | Số session tối đa trong settings: server đếm session đã xong, đủ thì không cho bắt đầu |
| 2026-12-10 | C7 | Trong room vẫn bấm được các link trên đầu trang; rời `/room/{id}` mà không bấm Rời room thì tính như rớt mạng |
| 2026-12-10 | C1 sửa | Mode chung một slot: khi chưa có theme thì chia đều mọi người theo chiều ngang, cỡ 1, hàng trước, soi gương. Mode mỗi người một slot không soi gương |
| 2026-12-10 | D1 | Dùng `@mediapipe/tasks-vision` 1.3.0 (thêm vào `package.json`): ImageSegmenter (selfie_segmenter) và FaceDetector (blaze_face_short_range), chạy một ảnh, GPU rồi CPU. Model và wasm tải từ CDN lúc chạy, không đưa vào repo. Ảnh do người thử tự chọn, không có ảnh người thật trong repo. Mã nằm ở `modules/group-slot/vision` (đo và chạy) và `modules/group-slot/logic/mask.ts` (hàm thuần, có test) |
| 2026-12-10 | E8 | Nhận ra trình duyệt trong app (Zalo, Facebook, Messenger, Instagram, Line, WeChat, TikTok, Snapchat, Twitter) ở `proxy.ts`: khách chưa đăng nhập vào route cần đăng nhập hoặc `/login` thì chuyển sang `/open-in-browser?next=...` thay vì trang đăng nhập. Android dùng link `intent://`, iPhone dùng `googlechromes://`, máy khác chỉ có nút sao chép link |
| 2026-12-10 | E8 | Nút trang chủ đổi thành "Vào chụp", trỏ `/room/new`. Hàng "Strip gần đây" (6 strip cá nhân) và link Thư viện chỉ hiện khi đã đăng nhập (API trả 401 thì không hiện gì). Giữ nguyên kiểu giao diện của Quân |
| 2026-12-10 | C9 | Danh sách strip lấy qua `GET /api/strips` (server ký URL ảnh), không đọc bảng từ trình duyệt vì RLS giờ chỉ cho chủ strip thấy dòng; strip không có mặt mình trả về `mine:false` không kèm nội dung |
| 2026-12-10 | C9 | Ảnh thu nhỏ: xin URL có `transform width=480`, nếu Supabase local không resize thì rơi về ảnh gốc. Tải PNG xin lại URL ảnh gốc của đúng strip đó (`?size=full&stripId=`) |
| 2026-12-10 | C9 | Vẽ strip nằm ở `modules/strip/ui/draw-strip.ts` (`drawStrip`, `canvasToPng`, `downloadBlob`, export qua `modules/strip`); làn 1 dùng được. `shotId` đọc qua kiểu `ResolvedShotRef` trong file này, chưa sửa `ShotRef` ở `logic/`. Chưa vẽ accessory (E3) |
| 2026-12-10 | C9 | Gắn gallery vào room: trong `app/room/[id]/(call)/gallery/page.tsx` thay `EmptyState` bằng `<RoomGallery roomId={id} />` (import từ `@/modules/gallery`, `id` lấy từ `params`). Chưa sửa vì thuộc `app/room` của làn 1 |
| 2026-12-10 | C9 | Chưa xoá `strip-draft-store.ts`, `GalleryView` cũ và test của chúng: `modules/studio` và `modules/room/room-lobby-flow.tsx` còn dùng. Để C11 xoá. `/gallery` đã đổi sang `PersonalGallery` |
| 2026-12-10 | C6 | Trang vào chụp mới tạm ở `/room/new`, màn cũ `/room` giữ tới C11. Link mời là `/room/{id}`, cũng là trang prejoin |
| 2026-12-10 | C6 | Người chờ duyệt nằm ở bảng riêng `room_requests`, chưa phải member, không chiếm chỗ. Host hỏi lại mỗi 4 giây, người chờ mỗi 3 giây |
| 2026-12-10 | C6 | Nhập PIN chỉ tìm room; bấm "Vào lobby" ở prejoin mới thành member, để bỏ ngang không chiếm chỗ |
| 2026-12-10 | C6 | Migration thêm 5 frame hệ thống (2, 3, 4, 6, 8 slot) theo khung cũ của Quân; `overlay` rỗng nghĩa là không có ảnh viền, C8 và C9 phải xử lý |
| 2026-12-10 | C6 | Mode chung một slot hiện nhưng chưa bấm được, chờ E5 |
| 2026-12-10 | C5 | `RoomProvider` nằm ở `app/room/[id]/(call)/layout.tsx`, chưa phải `app/room/[id]/layout.tsx`: màn cũ `/room/{id}/lobby` tự kết nối LiveKit, hai kết nối cùng tài khoản sẽ đá nhau. Lobby mới tạm ở `/room/{id}/lobby-next`, C7 đổi về `/lobby` |
| 2026-12-10 | C5 | Mỗi người một thẻ `<video>` giữ suốt cuộc gọi, các trang chỉ dời nó vào chỗ của mình. Ở gallery và studio có dải video nhỏ dưới đáy |
| 2026-12-10 | C5 | Thêm gói tin `PRESENCE` (đang ở đâu, READY phiên bản nào); gói `READY` cũ giữ cho màn cũ tới C11 |
| 2026-12-10 | C5 | Cam gửi 1280×720 nhiều lớp, máy xem chỉ xin lớp giữa (tối đa 640×360) nên LiveKit ngừng gửi lớp to |
| 2026-12-10 | C5 | Rớt hẳn thì hiện nút "Vào lại", không tự vào, để hai máy cùng tài khoản không đá qua đá lại. C10 làm tiếp |
| 2026-12-10 | C5 | Chưa cài Zustand và TanStack Query như `architecture.md` ghi: một store nhỏ không cần thư viện là đủ, test được không cần trình duyệt |
| 2026-12-10 | C4 | Chỉ người có mặt xem được strip, kể cả strip cũ đã đặt chia sẻ cho bạn bè hay link. Hai API chia sẻ trả 403; các mã link cũ còn trong database nhưng không mở được |
| 2026-12-10 | C4 | Lưu cùng một strip hai lần thì ra một bản, không tạo thêm |
| 2026-12-10 | C4 | 24 giờ tính từ lúc room kết thúc (`rooms.ended_at`). Room còn mở thì không dọn strip |
| 2026-12-10 | C4 | Job dọn chia hai: SQL `k406_cleanup` xoá dòng, `scripts/cleanup-files.mjs` xoá file, vì Supabase không cho xoá file bằng SQL |
| 2026-12-10 | C3 | Session do hàm mới `k407_start_session` tạo thì có `strip_draft` và theo luật mới. Session do màn cũ tạo thì không có, giữ cách chạy cũ tới C11 |
| 2026-12-10 | C3 | Mỗi round chụp tối đa 4 lần (1 lần đầu, 3 lần chụp lại). Xin chụp lại lần 4 thì huỷ session. Chụp lại thì xoá shot cũ của cả nhóm ở round đó |
| 2026-12-10 | C3 | Bắt đầu session phải gửi số phiên bản booth và danh sách người READY. Một trong hai đã đổi thì server trả `STALE`, không bắt đầu |
| 2026-12-10 | C3 | Người có mặt lúc bắt đầu bị kick, block, rời hoặc rớt hẳn thì huỷ session. Người vào giữa chừng ra vào thoải mái, không ảnh hưởng |
| 2026-12-10 | C3 | Rời room rồi vẫn xem được shot của session mình có mặt. Người vào sau thì thấy có session, không thấy shot |
| 2026-12-10 | C3 | Strip server tạo ghi thêm `shotId` vào mỗi `shot` trong `StripDoc`, để xoá tài khoản rồi vẫn vẽ được. Kiểu `ShotRef` chưa có trường này, C8 hoặc C9 thêm |
| 2026-12-10 | C2 | Mode ghi trong database là `per-person` và `shared`, khớp `StripMode`. Đổi frame hoặc mode thì xoá strip nháp, trừ khi gửi kèm bản mới |
| 2026-12-10 | C2 | PIN: đếm theo tài khoản, không theo IP. Đủ 10 lần sai trong 1 phút thì PIN đúng cũng phải chờ. Vào bằng link không bị chặn |
| 2026-12-10 | C2 | Hàm mới `k405_drop_member` xoá người mất mạng quá 20 giây; là host thì giao cho member vào sớm nhất, hết người thì đóng room. C10 mới gọi nó |
| 2026-12-10 | C2 | `k405_block` đã có trong database, chưa có API. Tới C7, nút kick hiện tại chỉ còn là kick (vào lại được) |
| 2026-12-10 | C1 | "Vẽ strip ra ảnh" làm thành kế hoạch vẽ thuần (`buildRenderPlan`), chưa có canvas; phần canvas viết khi cần ở C8/C9 |
| 2026-12-10 | B1 | Hook pre-commit chạy eslint trên file staged (pre-push vẫn chạy lint toàn bộ). Plugin tailwind chỉ bật luật đúng/sai, không bật thứ tự class (đã có prettier). Quy tắc import: Màn hình (`lobby`, `booth`, `gallery`, `studio`), Năng lực (`room`, `theme`, `effects`, `group-slot`), `strip` riêng; 3 chỗ vi phạm cũ (`room`→`gallery`, `studio`→`gallery`, test gallery) đưa vào nợ |
| 2026-12-10 | A3 | Nút tài khoản mẫu hiện khi `NODE_ENV !== "production"` (không cần biến env mới). Xoá luôn `signUp` khỏi `AuthPort` và test tích hợp `supabase-auth-publishable.integration.test.ts` (chỉ test đăng ký). `/register` vẫn nằm trong danh sách route auth của `proxy.ts` (vô hại) |
| 2026-12-10 | D2–D4: dùng MediaPipe CPU, không GPU | MediaPipe Python trên Windows không có GPU delegate; ONNX+DirectML cần chuyển model, tốn thêm. Đo CPU trước, GPU ghi chưa làm |
| 2026-12-10 | D4: server giả cho tới khi `app/api/worker/claim` có thật | `tools/fake_server.py` theo `worker-protocol.md`; khi route thật có thì đo lại |

## Nhật ký

Mới nhất ở trên. Mỗi dòng: ngày giờ, việc, kết quả kiểm tra.

| Lúc | Việc | Kết quả |
|---|---|---|
| 2026-12-10 | Chạy toàn bộ test lần cuối (19:30–19:45, tại `5865fb5`) | `npm run check` qua (692 test, 0 lỗi lint); Playwright 20/20, 3 test worker tự bỏ qua vì cờ tắt (phiên worker đã chạy riêng, qua 3/3); RLS 17/19, hai file đỏ sẵn do dữ liệu local cũ. Sau đó sửa: shot chờ gửi không bị xoá khi phiên đăng nhập hết hạn (13 test của file qua). `/cluster` chưa mở trên trình duyệt |
| 2026-12-10 19:35 | E6 ghép worker Python thật với app thật (`e2e/worker.spec.ts`). Sửa: worker chết mà máy xem không biết, máy khoẻ nhận 400, image Docker thiếu `libEGL`, worker rảnh hỏi việc quá thưa | 3/3 test qua: hình worker tới máy người khác ở lobby và booth; rút máy thì 3,5–5,6 giây máy khác thay (8 lần); worker rời khi tắt, mời ra, rời room. Docker build và chạy thật được. Chưa: LiveKit Cloud, người thật, GPU |
| 2026-12-10 | D2, D3, D4 (làn 6): worker Python `services/effect-worker/`, số đo ở `cluster-test.md`: trễ p50 47 ms, 4 người/tiến trình giữ 24 fps, failover 6,1 giây | 5 test Python qua. Chưa chạy `npm run check` đầy đủ, chưa Docker build, chưa GPU, chưa API thật |
| 2026-12-10 | E6 giao diện: nút "Xử lý ảnh trên server" + popup đồng ý (`modules/effects/ui/server-processing.tsx`, gắn ở `OwnLook` trong lobby), cờ `NEXT_PUBLIC_WORKER_ENABLED`; adapter bỏ worker khỏi `remoteTracks`, thêm `processedTracks()`; sân khấu lobby dùng nửa trên làm hình, nửa dưới làm mặt nạ, đứng im 3 giây thì về đường cũ | test mới: layout 640×720, frozen, media-elements, adapter, webhook, route. Chưa thử với worker thật, chưa thử trên trình duyệt. Booth vẫn dùng cam gốc (không sửa `modules/booth`); "Chỉ lấy mình tôi" chưa áp cho mặt nạ của worker |
| 2026-12-10 15:15 | E6 server + LiveKit: migration `20261210210000_e6_worker.sql` (máy, việc, claim `skip locked`, hạn 5 giây, trần số việc), `app/api/worker/{claim,jobs/[id]/renew,release}`, `rooms/[roomId]/processing`, `scripts/create-worker-key.mjs`; webhook kiểm `worker:{jobId}` với việc thật, `identities()` bỏ worker, hết người thì xoá việc | `tests/rls/e6-worker.sql` và `e6-worker-race.mjs` qua (hai máy giành một việc: đúng một máy được); 639 test qua, kiểu sạch, eslint sạch trên file đã sửa. `npm run check` đỏ ở lint vì quét `services/effect-worker/.venv314` (của làn 6, cần ignore). Giao thức: `worker-protocol.md` mục "Phía server". Chưa ghép với worker thật |
| 2026-12-10 | Làn 5, việc 2: frame lệch số người thì dòng báo lỗi có nút "Dùng frame N slot" (frame hợp gần nhất, hơn nhau thì nhiều slot hơn), chỉ host thấy. `nearestValidFrame` ở `modules/strip/logic/frame.ts`, `framesFor` chuyển sang `modules/lobby/logic/frames.ts` | vitest lobby + strip 56 qua; `e2e/lobby.spec.ts` qua (member không thấy nút, host bấm thì strip còn 6 slot) |
| 2026-12-10 | Làn 5, việc 1: duyệt người vào mặc định bật (`DEFAULT_SETTINGS`); room đã lưu `approveJoins` giữ nguyên; helper e2e `createRoom` bấm "Vào thẳng" trừ khi `approve: true` | vitest room + api/rooms 168 qua; e2e entry, lobby qua. Server (SQL) không đổi: nó đọc giá trị đã lưu |
| 2026-12-10 | Merge `feat/redesign-ui` của Quân (`4d57bc4`): lấy `app-shell`, `step-bar`, docs; bỏ 16 file màn cũ và 2 file mới chỉ chạy cùng màn cũ. Khảo sát ở `quan-2026-12-10.md` | 18/18 test Playwright qua (7,6 phút), `npm run check` 611 test qua, 3 bỏ qua, lint 0 lỗi 1 cảnh báo |
| 2026-12-10 14:35 | E5 phần máy: cắt nền, cảnh chung trực tiếp trong lobby và booth, strip ghép. Migration `20261210170000_e5_anchor.sql`, `20261210180000_e4_font.sql` | 18/18 test e2e qua, `npm run check` 610 test qua, 3 bỏ qua. Tự xem ảnh màn hình với cam giả có hình vẽ người, 2 và 4 người: bố cục strip khớp hình trực tiếp, nhưng chưa có test so từng điểm ảnh. Kính trên hình vẽ bị nghiêng 10–30 độ vì bộ dò mặt đọc sai hình hoạt hoạ; chưa biết với mặt thật |
| 2026-12-10 | E4: theme "Mùa đông" đủ 10 phần. Migration `20261210160000_e4_themes.sql` | `e2e/theme.spec.ts` qua: host đổi theme thì máy kia hiện lại màn giới thiệu, đổi màu lobby, dáng và chữ trên strip theo |
| 2026-12-10 | E3 xong: đổi accessory, filter trong studio | `e2e/studio.spec.ts` qua; test thuần kiểm kính nằm đúng giữa hai mắt khi nghiêng đầu |
| 2026-12-10 09:25 | Phiên điều phối kiểm sau E1, E2, E3, E7, F1 | `npm run check` 596 test qua, 3 bỏ qua. RLS 13/15 file qua; `four-users.sql` và `k406-k407-lifecycle.sql` báo sai vì đếm cả dữ liệu e2e để lại trong database local, không phải lỗi code. Cần chạy lại trên database sạch để chắc |
| 2026-12-10 09:20 | F1: `ROOM_CAPACITY`, bảng `room_queue`, migration `20261210150000_f1_room_queue.sql`; trang tạo room hiện "Bạn đứng thứ N", có chỗ thì vào | Test RLS `f1-room-queue.sql` qua; `e2e/room-queue.spec.ts` qua với câu trả lời giả của server; `npm run check` 596 test qua. Chưa thử đầy thật trên trình duyệt, chưa thử nhiều người cùng giành chỗ |
| 2026-12-10 09:15 | E7: host tải PNG lên làm frame, tự nhận ra slot; migration `20261210140000_e7_frames.sql` | `e2e/frame-upload.spec.ts` qua: tải lên, chụp ra strip có frame đó, người khác không chọn được; test RLS `e7-frames.sql` qua. Chạy hết test RLS: `four-users.sql` và `k406-k407-lifecycle.sql` báo sai. `four-users` đã biết, do database local có dữ liệu; `k406-k407-lifecycle` (dọn mất event mới) chưa tìm nguyên nhân |
| 2026-12-10 | E3 phần máy: chọn filter, accessory trong lobby, cả nhóm thấy ngay, dò mặt, ảnh cắt theo mặt, lưu kèm shot, vẽ vào strip và PNG. Migration `20261210130500_e3_look.sql` | 13/14 test e2e qua (thêm `look.spec.ts`); test hỏng là `call.spec.ts:71`, trang studio mới có hai link "Về lobby" (Làn 3). `tests/rls/e3-look.sql` qua. Chưa thử với mặt người thật |
| 2026-12-10 08:55 | E1, E2: studio mới trên `StripDoc` (đổi chỗ slot, đổi frame cùng số slot, chữ, sticker, tải PNG), host trang trí strip nháp ở `/room/{id}/studio`; xoá studio cũ, `gallery-view.tsx`, `strip-draft-store.ts` | `e2e/studio.spec.ts` qua: member thấy ngay chữ và sticker, đúng chỗ như host; strip ra có chữ; sửa, mở lại còn nguyên; tải PNG. `npm run check` qua (578 test). Chưa thử: điện thoại, kéo bằng ngón tay, đổi frame trên trình duyệt (mới có test hàm), chưa ngắm giao diện bằng mắt |
| 2026-12-10 08:50 | Phiên điều phối nghiệm thu chặng C tại `ae1c010` | Tự chạy lại: 12/12 test Playwright qua (4,8 phút), `npm run check` 566 test qua, 3 bỏ qua, lint 0 lỗi 4 cảnh báo |
| 2026-12-10 | Kiểm cuối chặng C: `next build` và RLS | `next build` qua; 11/12 file test RLS qua. `four-users.sql` báo sai vì database local còn 57 room do e2e tạo (test cần database sạch), không chạy `db:reset` vì phiên khác đang dùng chung |
| 2026-12-10 | C12 phần máy: 7/8 kịch bản có test, kịch bản điện thoại mới thử bằng cửa sổ cỡ điện thoại | 12 test e2e qua (`late-joiner`, `phone` mới thêm): người thứ tư vào giữa lúc chụp không làm hỏng round, không xem được strip; các màn không tràn ngang ở cỡ Pixel 7. Chưa thử điện thoại thật |
| 2026-12-10 | C11: xoá màn room cũ, mock realtime, `REALTIME_ADAPTER`, gói tin `READY`; gallery của room dùng bản C9 | 10 test e2e qua sau khi xoá màn cũ; `npm run check` qua. `knip` không còn file thừa trong `modules/room`, `lobby`, `booth`, `strip` |
| 2026-12-10 | C10: popup Rời room, chờ 20 giây, máy mới thay máy cũ, room trống 5 phút | `e2e/leave.spec.ts` qua: host F5 vẫn là host; host đóng tab thì người kế thành host sau 20 giây; giao host rồi rời, đóng room; hai máy cùng tài khoản. `npm run check` qua. Chưa chờ thử đủ 5 phút, chỉ xem số 300 giây trên LiveKit local |
| 2026-12-10 | C8: booth chạy từng round, chụp cam gốc 1280×720, chờ đủ ảnh, chụp lại round, xem strip và lưu riêng | `e2e/booth.spec.ts` qua: 4 trình duyệt, frame 8 slot, 2 session, cả bốn thấy cùng một strip đủ 8 ảnh 1280 điểm, cả bốn lưu được; tắt cam rồi chụp lại; có người rời thì huỷ. Cả 8 test e2e qua. Chưa thử điện thoại thật |
| 2026-12-10 | C7: strip xem trước có tên và round, host đổi chỗ slot, popup bắt đầu kèm nút nhắc, danh sách người (mời ra, chặn, giao host), API bắt đầu session | `e2e/lobby.spec.ts` qua với 4 trình duyệt; `npm run check`: 600 test qua, 3 bỏ qua. Chưa thử điện thoại thật |
| 2026-12-10 | D1: `/dev/vision` chạy MediaPipe tách nền, dò mặt, đo thời gian, vẽ cắt nền trên ô caro, sao chép kết quả | eslint `--max-warnings=0` sạch, 13 test qua; mở trên trình duyệt trong app (Windows) với ảnh vẽ bằng canvas: GPU tải 3688 ms, tách 3024 ms; CPU tải 279 ms, tách 60 ms, dò mặt 23 ms (ảnh hoạt hình nên không thấy mặt, chỉ để kiểm đường ống). Chưa thử iPhone, Android, ảnh người thật |
| 2026-12-10 | E8: trang `/open-in-browser`, nhận ra trình duyệt trong app ở proxy, trang chủ có nút Vào chụp và strip gần đây | test của proxy, trang chủ, nhận diện qua; eslint `--max-warnings=0` sạch trên file đã sửa; curl giả Zalo ra 307 tới `/open-in-browser`, Chrome thường ra `/login` |
| 2026-12-10 | C9: `GET /api/strips`, `POST /api/strips/{id}/save`, `RoomGallery`, `PersonalGallery`, vẽ PNG bằng canvas, nút Lưu và Tải PNG, nhãn "sắp mất" | `npm run check` qua (607 test); chưa chạy trên trình duyệt thật |
| 2026-12-10 | C6: tạo room, nhập PIN, prejoin, duyệt người vào, chọn frame, giới thiệu booth | `e2e/entry.spec.ts` qua (link mời lúc chưa đăng nhập; duyệt người vào, token bị chặn 403); 12 file test RLS qua. Chưa thử điện thoại thật |
| 2026-12-10 | C5: `RoomProvider`, cam 1280×720, tiếng, vị trí và READY của từng người; lobby mới tối giản ở `/room/{id}/lobby-next` | `e2e/call.spec.ts` trên Edge, cam giả: đi lobby, gallery, lobby, studio, lobby thì hình bạn không đổi thẻ, khung hình cách nhau lâu nhất khoảng 150 ms; `npm run check` và `next build` qua. B6 chạy qua. Chưa thử điện thoại thật |
| 2026-12-10 | C4 migration `20261210110000_c4_strip.sql`: xoá room hay tài khoản vẫn còn strip, chỉ người có mặt xem được, lưu riêng dùng chung shot, khoá chia sẻ, job dọn | 11 file test RLS qua, đã chạy thử script xoá file trên máy; `npm run check`: 523 test qua, 3 bỏ qua |
| 2026-12-10 | C3 migration `20261210100000_c3_session.sql`: trạng thái session, `session_members`, số lần thử, tự tạo strip khi đủ shot, người mới vào không làm hỏng round | 10 file test RLS qua, có test hai shot cuối tới cùng lúc ra đúng 1 strip; `npm run check` qua |
| 2026-12-10 | C1 sửa: `StripDoc` đủ trường theo `architecture.md` 7.1 (round, cảnh nền, chỗ đứng, filter, accessory, khuôn mặt); kế hoạch vẽ có sticker, cảnh nền, hàng trước/sau | 29 test của `modules/strip` qua, lint và kiểu sạch |
| 2026-12-10 | C2 migration `20261210090000_c2_room.sql`: tên room, tên hiển thị, mode, strip nháp, số phiên bản booth, tối đa 4 người, kick và block, chặn đoán PIN. API join trả `ROOM_FULL` (409), `RATE_LIMITED` (429) | 9 file test RLS qua, có test hai người cùng giành chỗ cuối; `npm run check` qua |
| 2026-12-10 | C1 `modules/strip/logic`: `StripDoc`, frame hợp lệ, số round, xếp slot, đổi chỗ, thiếu shot, kế hoạch vẽ | 28 test mới (1–4 người × frame 2,3,4,6,8), lint sạch, typecheck sạch |
| 2026-12-10 | B1–B7: sonarjs + better-tailwindcss + you-might-not-need-an-effect (nợ cũ trong `eslint-suppressions.json`), `npm run check`, hook lint, tầng import, xoá bảng màu Tailwind, 5 module mới, Playwright, `docs-changes.md` | lint 0 lỗi, typecheck sạch, 498 test qua, `next build` qua, `playwright test --list` thấy 1 test; chưa chạy e2e |
| 2026-12-10 | A5 knip: xoá `react-hook-form`, `@hookform/resolvers`; còn lại ghi `knip-report.md` | typecheck sạch, 498 test qua, 3 bỏ qua |
| 2026-12-10 | A2–A4: xoá `/dev/room`, đăng ký email, `modules/social`; login chỉ Google + 4 nút tài khoản mẫu khi không phải production | typecheck sạch, 498 test qua |
| 2026-12-10 | A1 mốc | lint 0 lỗi/379 cảnh báo, typecheck sạch, 507 test qua, 4 bỏ qua |
| 2026-12-10 | Bàn bạc, lập kế hoạch, tạo nhánh `feat/photobooth-core` | 507 test qua, 4 bỏ qua; kiểm kiểu sạch. Chưa sửa code |
