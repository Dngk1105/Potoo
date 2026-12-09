# Kế hoạch làm việc

**Nhánh:** `feat/photobooth-core`, tách từ nhánh của Quân tại `c12ae61`. Không gộp vào `dev` cho tới khi Dũng đề xuất nhóm.
**Session mới:** đọc `README.md` trước. Tiến độ ở `progress.md`.
**Luồng sử dụng:** `ux-flow.md`. **Kiến trúc:** `architecture.md`. **Quyết định:** `grill-log.md`.

## 1. Nhìn nhanh

| Chặng | Ra được gì | Ước tính | Chờ chặng |
|---|---|---|---|
| A. Dọn code cũ | Repo bớt thứ thừa, vẫn chạy như cũ | Nửa ngày | |
| B. Dựng cấu trúc | Thư mục mới, lint mới, test 4 trình duyệt | 1–2 ngày | A |
| C. Luồng chính | 4 người chụp trọn một session, lưu được strip | 1–1,5 tuần | B |
| D. Thử cụm máy | Biết hình trễ bao nhiêu, có nên làm tiếp | 2–3 ngày, song song A–C | |
| E. Làm tiếp | Studio, hiệu ứng, theme, cảnh chung, worker thật | 1,5–2 tuần | C; riêng worker chờ D |
| F. Chuẩn bị demo | Chạy trên main, có hàng đợi, đo đạc | 3–4 ngày | E |

Ước tính theo nhịp một người làm cùng AI. Tổng khoảng 4–5 tuần nếu làm hết, vượt hạn 2–4 tuần đã nêu. Không kịp thì cắt
theo mục 9.

**Cách làm mỗi việc:** làm, chạy kiểm tra, cập nhật `progress.md`, sang việc tiếp theo. Chạy liền một mạch, chỉ dừng ở những
chỗ ghi trong `README.md` mục 3. Commit chỉ khi Dũng cho phép, mỗi việc một commit.

**Điều kiện nghiệm thu chung:** lint không lỗi mới, kiểm kiểu qua, test qua, và tự bấm thử trên trình duyệt.

## 2. Chặng A: dọn code cũ

| # | Việc | File | Xong khi |
|---|---|---|---|
| A1 | Chạy kiểm tra, ghi mốc hiện tại. Commit `proposals/` nếu đã được phép | `proposals/` | `progress.md` có mốc |
| A2 | Xoá trang thử `/dev/room` | `app/dev/_components/room-sandbox.tsx`, `_lib/room-sandbox-store.ts`; sửa `dev-modules.ts`, `[module]/page.tsx`, test | `/dev` mở được, không còn mục room |
| A3 | Chỉ còn đăng nhập Google | Xoá `app/(auth)/register/`, `register-form.tsx`, `signUp` trong `core/contracts` và `supabase-auth.ts`; sửa `login-form.tsx` | Bản build chỉ có nút Google. Máy local có thêm nút đăng nhập bằng 4 tài khoản mẫu |
| A4 | Xoá `modules/social` | `modules/social/` | Build qua. Bảng trong database giữ nguyên |
| A5 | Tìm code không ai dùng bằng `knip` | Toàn repo | Xoá thứ nằm trong danh sách đã chốt, còn lại ghi ra cho Dũng duyệt |

**Mock realtime chưa xoá ở đây.** Nó bện vào `room-lobby-flow.tsx`, file sẽ bị thay ở chặng C. Gỡ 41 chỗ trong một file sắp
bỏ là phí công, nên xoá cả hai cùng lúc ở C11.

## 3. Chặng B: dựng cấu trúc

| # | Việc | File | Xong khi |
|---|---|---|---|
| B1 | Cài bộ kiểm: sonarjs, better-tailwindcss, you-might-not-need-an-effect. Bỏ lint các thư mục skill (379 cảnh báo). Ghi lỗi cũ vào danh sách nợ | `package.json`, `eslint.config.mjs`, `eslint-suppressions.json` | Code cũ không báo đỏ, code mới sai là báo |
| B2 | Lệnh `npm run check` gồm lint, kiểu, test. Lint chạy trước mỗi commit | `package.json`, `lefthook.yml`, `AGENTS.md` | Cố tình viết sai thì không commit được |
| B3 | Luật import một chiều | `eslint.config.mjs` | Thử cho `strip` import `booth` thì báo lỗi |
| B4 | Xoá bảng màu mặc định của Tailwind | `app/globals.css`, sửa 2 chỗ ở `app/privacy/page.tsx` | `bg-red-500` báo lỗi, giao diện không đổi |
| B5 | Tạo thư mục module mới, mỗi cái có `index.ts` và `AGENTS.md` ngắn | `modules/strip`, `lobby`, `theme`, `effects`, `group-slot` | Build qua |
| B6 | Cài Playwright, test khói: 4 trình duyệt đăng nhập 4 tài khoản mẫu, cam giả, cùng vào một room | `e2e/`, `playwright.config.ts` | Chạy được trên máy Dũng với Docker bật |
| B7 | Mở sổ ghi chỗ code lệch `docs/` | `proposals/docs-changes.md` | Có file. Sửa `docs/` thật ở F6, sau khi nhóm đồng ý |

## 4. Chặng C: luồng chính

Chỉ làm mode mỗi người một slot. Màn mới viết trong module mới, lấy lại giao diện của Quân. Màn cũ giữ tới C11 để lúc nào
cũng có bản chạy được.

### C1. Luật của strip, chưa đụng database

- **Làm:** kiểu dữ liệu `StripDoc`, và các hàm thuần: frame nào hợp lệ, mấy round, ai vào slot nào, đổi chỗ hai slot, còn
  thiếu shot của ai, vẽ strip ra ảnh.
- **File:** `modules/strip/logic/`.
- **Xong khi:** test đủ 1–4 người với frame 2, 3, 4, 6, 8 slot.

### C2. Database: room

| Sửa | Vì sao |
|---|---|
| `rooms` thêm mode, strip nháp, số phiên bản của booth | Đang nằm lẫn trong `settings` |
| `room_members` thêm tên hiển thị; `rooms` thêm tên room | Prejoin cho đặt tên; tên room in lên strip |
| Rời room là xoá dòng `room_members` | Đóng tab hiện vẫn chiếm một chỗ trong 4 |
| Vào room: tối đa 4 người | Hiện không giới hạn |
| Kick: xoá khỏi room, vào lại được. Block: giữ nguyên cách kick hiện tại | Hiện kick là cấm vĩnh viễn |
| Nhập sai PIN 10 lần mỗi phút thì chặn | Hiện không chặn |

**Xong khi:** test SQL: người thứ 5 bị từ chối; hai người vào cùng lúc khi còn một chỗ thì chỉ một người được.

### C3. Database: session và round

| Sửa | Vì sao |
|---|---|
| `sessions` thêm trạng thái (đang chụp, xong, huỷ) và bản chụp strip nháp | Hiện không ai giữ state này |
| Bảng mới `session_members` | Biết ai phải có shot |
| Lệnh chụp và shot thêm số lần thử | Mỗi round hiện chỉ chụp được một lần |
| Server nhận đủ shot thì tự tạo strip, trong cùng một transaction | Không phụ thuộc máy host |
| Người mới vào room không làm hỏng lệnh chụp đang chạy | Trigger `k407_member_changed` hiện huỷ lệnh chụp mỗi khi có người vào room |

**Xong khi:** test SQL: đủ shot ra đúng 1 strip; chụp lại lần 4 thì session huỷ; có người vào room giữa round mà round vẫn
xong.

### C4. Database: strip sống độc lập

| Sửa | Vì sao |
|---|---|
| Xoá room, session: strip đã lưu còn nguyên | Hiện xoá dây chuyền |
| Xoá tài khoản: shot còn nguyên | Hiện xoá dây chuyền |
| Chỉ người có mặt xem được strip | Hiện cả room xem được |
| Lưu riêng: tạo bản của mình, dùng chung shot gốc | Không tốn thêm chỗ |
| Khoá API chia sẻ link | Hiện một mình người lưu là chia sẻ được |
| Job dọn mỗi ngày: strip chưa lưu và shot không ai giữ, quá 24 giờ | Docs có ghi nhưng chưa có job nào |

**Xong khi:** test RLS với 4 tài khoản mẫu: người vào sau không xem được; xoá room mà strip đã lưu còn mở được.

### C5. Kết nối room

- **Làm:** `RoomProvider` đặt ở `app/room/[id]/layout.tsx`, giữ LiveKit, cam, mic, danh sách người. Cam 1280×720, video call
  phát bản nhỏ. Báo mỗi người đang ở lobby, gallery hay studio. READY kèm số phiên bản của booth.
- **File:** `modules/room/state/`, `core/adapters/real/realtime.ts`, `core/contracts/` (thêm event).
- **Xong khi:** đi lobby, gallery, lobby mà hình bạn bè không chớp tắt.

### C6. Đường vào room

- **Làm:** tạo room (settings: tên room, duyệt người vào, số session tối đa, thời gian countdown) và nhập PIN; prejoin (tên,
  thử cam, mic); host chọn frame và mode; member xem giới thiệu booth. "Duyệt người vào" chặn ở chỗ cấp token chứ không
  chỉ ở giao diện. Có người vào thì cả room được báo.
- **File:** `app/room/`, `modules/room/ui/`.
- **Xong khi:** mở link mời lúc chưa đăng nhập, đăng nhập xong vào đúng room đó.

### C7. Lobby

- **Làm:** lưới video, mỗi người ghi rõ READY hoặc đang ở đâu; strip xem trước ghi tên và round; host đổi frame, đổi chỗ
  slot; READY; popup bắt đầu báo ai chưa READY, kèm nút nhắc họ; danh sách người (kick, block, giao host). Đổi frame thì mọi
  người thấy lại phần giới thiệu. Mở studio là mất READY.
- **File:** `modules/lobby/`.
- **Xong khi:** đổi frame thì mọi máy mất READY; người thứ 4 rời thì frame 8 slot báo hết hợp lệ với 3 người.

### C8. Booth

- **Làm:** chạy từng round: dáng gợi ý, đếm ngược, mỗi máy chụp cam của mình, upload, chờ đủ, hiện lên strip dở, sang
  round sau. Thiếu shot thì hỏi host chụp lại. Xong thì cả nhóm xem strip. Ảnh tạm cắt ở giữa, tới E3 mới bám theo mặt.
- **File:** `modules/booth/`. Các bước chuyển trạng thái là hàm thuần trong `logic/`, có test.
- **Xong khi:** Playwright: 4 trình duyệt ra cùng một strip, đúng 8 ảnh nét.

### C9. Gallery và lưu

- **Làm:** gallery của room, gallery cá nhân, nút Lưu, tải PNG. Danh sách chỉ tải ảnh thu nhỏ. Strip không có mặt mình thì
  chỉ hiện là có. Strip chưa lưu của room đã kết thúc ghi "sắp mất" trong 24 giờ.
- **File:** `modules/gallery/`. Bỏ `strip-draft-store.ts` (lưu trong trình duyệt).
- **Xong khi:** lưu trên laptop, mở thấy trên điện thoại.

### C10. Rời room và rớt mạng

- **Làm:** popup Rời room (giao host rồi rời, hoặc đóng room); chờ 20 giây mới tính là rời; máy mới đá máy cũ; room
  trống 5 phút thì kết thúc (webhook đã có).
- **File:** `modules/room/`, `app/api/livekit-reconcile.ts`. Chờ 20 giây bằng `after()` của Next.js trong webhook, rồi kiểm
  lại người đó đã quay lại chưa.
- **Xong khi:** host F5 vẫn là host; host tắt máy thì sau 20 giây có host mới.

### C11. Bỏ màn cũ

- **Xoá:** `room-lobby-flow.tsx`, `booth-step.tsx`, `frame-step.tsx`, `result-step.tsx`, `mock-room-store.ts`, mock realtime,
  biến `REALTIME_ADAPTER` (cả trong `app/api/livekit-server.ts`), và test của chúng.
- **Xong khi:** `knip` sạch, danh sách nợ lint ngắn hẳn.

### C12. Nghiệm thu chặng C

| Kịch bản | Phải đúng |
|---|---|
| 4 người, frame 8 slot, chụp 2 session | 2 strip, cả bốn lưu được |
| 3 người, frame 6 slot | 2 round, đủ mặt |
| Một máy tắt cam giữa round | Host thấy thiếu ai, chụp lại được |
| Một người bấm rời giữa session | Huỷ, không có strip dở |
| Người thứ tư vào sau session 1 | Biết có strip 1 nhưng không xem được |
| Host F5 trong lobby | Vẫn là host |
| Người thứ tư vào đúng lúc đang chụp | Round đang chạy không hỏng, người đó chờ session sau |
| Hai điện thoại, một laptop | Giao diện không vỡ, ảnh chụp màn hình lưu làm mốc so sánh |

**Dũng làm:** gom 2 điện thoại và 1 laptop chụp thử một buổi thật.

## 5. Chặng D: thử cụm máy

Làm song song với A–C. Code thử nằm ở `services/effect-worker/` và `/dev/vision`, không nối vào luồng chính.

| # | Việc | Đo cái gì | Dũng làm |
|---|---|---|---|
| D1 | Trang `/dev/vision`: chọn một ảnh, tách nền và dò mặt, thử cả GPU lẫn CPU | Mất bao lâu, viền có sạch không, iPhone có sai không | Mở trên iPhone, Android, Windows |
| D2 | Một worker: lấy video một người, thêm hiệu ứng, phát lại | Hình trễ bao nhiêu, qua LiveKit local và LiveKit Cloud | Chạy trên máy RTX 4060 |
| D3 | Tách nền thật trên worker | Một máy GPU và một máy CPU kham được mấy người | Nhờ một bạn có máy CPU |
| D4 | Hai worker, tắt ngang một cái | Bao lâu hình trở lại | |
| D5 | Ghi kết quả, Dũng quyết | `proposals/cluster-test.md` | Chọn một trong ba dòng dưới |

| Kết quả | Quyết định |
|---|---|
| Trễ chấp nhận được | Làm E6 như thiết kế |
| Trễ khó chịu | Cụm máy chỉ cắt nền cho ảnh đã chụp, lúc chụp thì máy người dùng tự lo |
| Không chạy được | Bỏ cụm máy, dồn sức cho E5 chạy trên máy người dùng |

## 6. Chặng E: làm tiếp

| # | Việc | Gồm | Xong khi |
|---|---|---|---|
| E1 | Studio | Mở strip đã lưu: đổi chỗ slot, đổi frame cùng số slot, sticker, chữ, tải PNG. Mỗi lần sửa là một thao tác nhỏ | Sửa, đóng, mở lại còn nguyên |
| E2 | Chỉnh strip nháp từ lobby | Host mở studio đặt chữ, sticker; member thấy ngay | Hai máy thấy giống nhau |
| E3 | Hiệu ứng trên máy người dùng | Filter màu, dò mặt, accessory, ảnh cắt bám theo mặt. Lúc chụp lưu kèm tọa độ khuôn mặt | Vào studio đổi tai mèo sang kính, đúng vị trí mắt |
| E4 | Theme | Theme là một loại asset, 1 theme tạm đủ 10 phần, màn giới thiệu (hiện lại mỗi khi host đổi theme), màu lobby, dáng, âm thanh, chữ in sẵn trên strip | Đổi theme thì cả lobby đổi theo |
| E5 | Mode chung một slot | Xếp chỗ đứng, cắt nền trên máy người dùng, vẽ cảnh chung, 5 bước chống loạn, hình kiểu soi gương, nút "chỉ lấy mình tôi" | Strip ra giống hệt lúc nhìn thấy |
| E6 | Worker thật | Bảng chia việc, hạn 5 giây, mặt nạ đen trắng, accessory, Docker, nút bật kèm popup, trần số suất | Rút điện một máy, hình tự trở lại |
| E7 | User upload frame | Chọn PNG có lỗ trong suốt, tự nhận ra slot, chỉ dùng trong room của mình | Upload xong chụp được ngay |
| E8 | Trang chủ, trang "Mở bằng Chrome" | Nút Vào chụp, strip gần đây, nhận ra trình duyệt của Zalo, Messenger | Mở link từ Zalo không gặp lỗi đỏ |
| E9 | Trang theo dõi cụm máy (không bắt buộc) | Máy nào bật, đang lo cho ai | Rút máy là thấy việc nhảy sang máy khác |

**Thứ tự:** E1 → E2 → E3 → E4 → E5 → E6. E7, E8, E9 chen vào lúc nào cũng được.

Với E6, worker vào room phải không bị webhook đuổi và không bị đếm là người thứ 5.

## 7. Chặng F: chuẩn bị demo

| # | Việc | Ai |
|---|---|---|
| F1 | Hàng đợi lúc tạo room, sức chứa là một con số cấu hình | AI |
| F2 | Đo thật: dung lượng một shot, thời gian chờ mỗi round, phút LiveKit. Từ đó đặt sức chứa | Dũng và AI |
| F3 | Chuẩn bị main, xem mục 8 | Dũng |
| F4 | Thay theme tạm bằng theme đẹp | Nhóm |
| F5 | Tập demo: kịch bản 5 phút, có phương án khi mạng hỏng | Nhóm |
| F6 | Sửa `docs/` theo `docs-changes.md`, đề xuất nhóm, merge vào `dev` | Dũng |

## 8. Việc chỉ Dũng làm được

| Khi nào | Việc |
|---|---|
| Ngay | Báo Quân biết có nhánh này. Quân sửa tiếp `room-lobby-flow.tsx` thì phải chép tay sang chỗ mới, vì file đó sẽ bị bỏ |
| Chặng D | Thử trên điện thoại, chạy worker trên máy có GPU |
| Cuối C | Chụp thử một buổi với người thật |
| Trước F | Supabase staging và main: tắt đăng nhập bằng email |
| Trước F | Main chưa có hai khoá ký lệnh chụp (`START_SHOT_SIGNING_KEY`, `START_SHOT_ED25519_PRIVATE_KEY`): tạo và đặt trên Vercel. Thiếu thì trên main không chụp được |
| Trước F | Main chưa đăng ký webhook LiveKit: thiếu thì rớt mạng không ai xử lý |
| Khi có worker | Cấp khoá riêng cho từng máy |
| Trước demo | Dọn kho ảnh, xem có cần nâng gói một tháng không |

## 9. Không kịp thì cắt theo thứ tự này

1. E9 trang theo dõi cụm máy.
2. E7 user upload frame.
3. Âm thanh và kiểu countdown trong theme.
4. F1 hàng đợi, thay bằng giới hạn số người cứng.
5. E6 worker thật, chỉ giữ bản thử D để trình diễn riêng.

Không cắt chặng C và E5: đó là phần làm nên sản phẩm.

## 10. Rủi ro lớn nhất

| Rủi ro | Phòng thế nào |
|---|---|
| Nhánh riêng sống lâu, lúc gộp đụng nhiều | Mỗi ngày kéo commit mới của Quân về. Báo nhóm càng sớm càng tốt |
| Cụm máy trễ quá | Thử sớm ở D, có sẵn ba hướng lui |
| iPhone tách nền sai | Thử ở D1. Đường lui: chạy bằng CPU |
| Database sửa nhiều chỗ | Mỗi lần một migration nhỏ, có test. Không sửa migration cũ |
| Chờ đủ shot mỗi round quá lâu | Đo ở C12. Đường lui: gửi ảnh nhỏ trước, ảnh nét gửi sau |
