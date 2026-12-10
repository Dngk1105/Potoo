# Đọc file này trước

Dành cho session mới, AI khác hoặc người mới nhận việc trên nhánh `feat/photobooth-core`.

**Đã có đủ để làm. Không cần hỏi lại từ đầu.** Mọi điều đã bàn ngày 2026-12-10 nằm trong thư mục này.

## 1. Đọc theo thứ tự

| # | File | Trả lời câu gì | Bắt buộc |
|---|---|---|---|
| 1 | `README.md` | Luật làm việc, chỗ dễ sai | Có |
| 2 | `progress.md` | Đang làm tới đâu | Có |
| 3 | `plan.md` | Làm gì, theo thứ tự nào, thế nào là xong | Có |
| 4 | `ux-flow.md` | Người dùng thấy gì, luật gì | Có |
| 5 | `architecture.md` | Vì sao làm như vậy | Có |
| 6 | `grill-log.md` | Danh sách quyết định theo vòng | Khi nghi ngờ |
| 7 | `user-words.md` | Nguyên văn lời Dũng | Khi các file trên không rõ |
| 8 | `stage-preview.html`, `theme-preview.html` | Hình dung cảnh chung, theme. Là hình minh hoạ, **không phải** thiết kế UI | Khi làm E4, E5 |

`brief-for-ai.md` là bản rút gọn để hỏi ý kiến AI ngoài, không dùng để làm việc.

**Hai file mâu thuẫn thì tin theo thứ tự:** `user-words.md` (câu nói sau thắng câu trước), `grill-log.md`, `ux-flow.md`,
`architecture.md`, `plan.md`, rồi mới tới `docs/`.

## 2. Nhánh này khác `docs/` ở đâu

`docs/` và phần mô tả trong `AGENTS.md` còn theo kiến trúc cũ: chỉnh ảnh chung, room tới 8 người, mock realtime, đăng ký
email. **Trên nhánh này, làm theo `proposals/`.**

- Không sửa `docs/`. Chỗ nào code lệch docs thì ghi vào `docs-changes.md`, chờ Dũng đề xuất nhóm.
- Luật "module của ai người đó sửa" và "hỏi trước khi sửa `core/contracts/`": Dũng đã cho phép sửa mọi module trên nhánh
  này. Dũng tự quyết lúc nào báo nhóm.
- Tiến độ ghi vào `progress.md`, không ghi vào `BUILD-TRACK.md` của từng gói.
- Luật còn lại trong `AGENTS.md` giữ nguyên: không sửa migration đã push, không lộ secret, đọc docs Next.js trong
  `node_modules` trước khi viết.

## 3. Chạy một mạch

Dũng muốn chạy liền không dừng. Cứ làm hết việc này sang việc kia theo `plan.md`, và sau mỗi việc:

1. Chạy kiểm tra: lint, kiểu, test.
2. Cập nhật `progress.md`: xong gì, số đo, chỗ nào tự quyết.
3. Sang việc tiếp theo.

### Phải dừng và hỏi

- Push, hoặc gộp vào `dev`, `staging`, `main`.
- Chạy migration lên cloud, sửa cấu hình Supabase, Vercel, LiveKit, Google.
- Tốn tiền, hoặc cần khoá bí mật.
- Xoá bảng, xoá cột, xoá dữ liệu thật.
- Thấy một luật đã chốt không làm được, hoặc hai luật đã chốt mâu thuẫn nhau.

**Commit:** Dũng nói chỉ commit khi Dũng đồng ý. Xem dòng "Commit" trong `progress.md` trước khi commit. Không ghi
Co-Authored-By hay "Generated with Claude Code".

### Không cần dừng

| Gặp chuyện | Làm thế nào |
|---|---|
| Chi tiết chưa chốt | Chọn cách đơn giản nhất, dễ đổi, ghi vào `progress.md` mục "Tự quyết" |
| Cần Dũng thử điện thoại (D1, cuối C) | Ghi vào mục "Chờ Dũng", làm việc khác |
| A5 tìm ra code thừa | Chỉ xoá thứ `knip` báo mà cũng nằm trong danh sách xoá đã chốt. Còn lại ghi danh sách |
| D5 chưa có kết quả mà tới E6 | Làm E6 theo thiết kế, mặc định tắt |
| Test hỏng, sửa 3 lần không được | Ghi lại, làm việc không phụ thuộc vào nó. Không tắt test cho qua |
| Quân có commit mới | Merge nhánh của Quân vào. Đụng ở file sắp bỏ thì giữ bản mới của mình, ghi lại phần UI cần chép |

## 4. Đã bàn và loại, đừng đề xuất lại

| Ý | Vì sao loại |
|---|---|
| Monorepo, Turborepo, tách FE và BE | Một app, một worker Python; công cụ đó không giúp Python |
| FSD đầy đủ | 4 màn, 5 người chưa cần; một tính năng rải nhiều tầng |
| Chặn số dòng mỗi file | Dũng thấy khó chịu; chặn độ rối thay thế |
| Ultracite, Storybook, SonarCloud | Trùng hoặc thay mất cấu hình đang có |
| Một lệnh chụp cho cả session | Dũng muốn chờ đủ shot mỗi round |
| Mỗi máy chụp lại lưới video call | Ảnh mờ, mỗi người ra một strip khác |
| Chụp dư rồi chọn, thay shot, chụp lại vì ảnh xấu | Nhóm đã bỏ |
| Chỉnh chung, khách không cần đăng nhập, đăng ký email | Nhóm hoặc Dũng đã bỏ |
| Bắt buộc duyệt từng người vào room | Thành mục settings, mặc định bật (đổi ở vòng 15 của `grill-log.md`) |
| Host rời là room đóng ngay không hỏi | Phải có popup cho giao host hoặc đóng |
| Luồng từng bước Lobby, Frame, Chụp, Kết quả | Một lobby duy nhất |
| Studio dạng khung nổi đè lên lobby | Lobby, studio, gallery là trang con của room |
| Nền xanh rồi xoá màu xanh | Lem viền; dùng mặt nạ đen trắng |
| Một worker ghép cả 4 người | Không chia được việc cho nhiều máy |
| LiveKit Agents để chia việc | Chưa tìm thấy tài liệu nói máy chết thì chuyển việc thế nào, mà đó là thứ cần nhất; gói miễn phí giới hạn 5 phiên |
| Server lưu ảnh trên máy dev | Máy tắt là mất ảnh; ước tính chưa đầy 1 GB |
| Ảnh WebP | Kho ảnh chỉ nhận PNG, JPEG |

## 5. Chỗ dễ sai trong code

Đã kiểm bằng cách đọc code tại `c12ae61`, chưa chạy thử từng mục.

**Database và lệnh chụp**

- Trigger `k407_member_changed` tăng `generation` mỗi khi `room_members` đổi. Có người vào room giữa round là lệnh chụp
  thành `STALE`, round hỏng.
- `k407_shot_events` có `unique (session_id, round)`; đã có máy nhận thì không phát lại được. `shots` có
  `unique (session_id, round, user_id)`. Chụp lại round phải xử lý cả hai.
- Lệnh chụp hết hạn sau 30 giây, `delayMs` tối đa 60 giây. Dáng 3 giây cộng countdown 3 giây thì `delayMs` là 6000.
- Đóng tab không xoá dòng `room_members`. Không dọn thì người đã đi vẫn chiếm một trong 4 chỗ. Hết 20 giây chờ phải xoá.
- `k405_patch_room` thay **toàn bộ** `rooms.settings`, không trộn.
- `k405_leave_room` không cho host rời khi chưa giao quyền, trả `CONFLICT`.
- Bảng luật trong `can()` (`core/auth/`) phải khớp hàm SQL.
- Sửa schema xong: `npm run db:check`, `npm run gen:types`, `npm run test:rls`. Các lệnh này cần Docker.

**Ảnh**

- Kho ảnh không cho ghi đè shot. Chụp lại round phải dùng đường dẫn mới, ví dụ `sessions/{session}/{round}-{lần}/{user}.jpg`.
  Policy chỉ xem thư mục 1, 2 và tên file nên không phải sửa policy.
- `StoragePort` từ chối mọi đường dẫn `sessions/` không đúng mẫu `sessions/{session}/{round}/{user}.jpg`. Đường dẫn chụp lại và
  mặt nạ đều bị chặn: sửa `isShot` trong `core/adapters/real/`.
- Mặt nạ đặt tên `{user}.mask.png` thì qua được policy hiện có.
- `getUserMedia` đang xin 640×360. Một luồng cam 1280×720 dùng cho cả chụp lẫn gọi; `RoomPort.publishTrack` không có chỗ
  chọn chất lượng, phải đặt trong adapter.

**Kết nối room**

- Dự án bật `cacheComponents`: chuyển trang thì Next.js ẩn trang cũ và dọn effect. Kết nối LiveKit phải nằm ở
  `app/room/[id]/layout.tsx`.
- Member không tự sửa được participant attribute (`canUpdateOwnMetadata = false`). Báo "đang ở studio" phải gửi qua
  `RoomBus`.
- `reconcileLeft` không kiểm tra host đã quay lại chưa, nên F5 là mất host.
- Webhook trả lỗi 400 với participant có tên không phải UUID, và đuổi người không có trong `room_members`. Worker dính cả
  hai. `RoomPort.participants()` cũng đếm worker.

**Tên dễ nhầm**

- `core/ui/theme.tsx` là sáng/tối của giao diện. Theme của booth là thứ khác, trong code gọi là `boothTheme`.
- session chụp khác session đăng nhập.

**Worker**

- Worker chỉ giữ khoá riêng của máy đó. Server cấp token LiveKit cho đúng room.
- Lúc rảnh đừng hỏi việc liên tục: 5 máy hỏi mỗi 2 giây là hơn 200.000 lần gọi mỗi ngày. Rảnh thì hỏi thưa, có việc mới
  gia hạn dày.

## 6. Chừa chỗ, chưa làm

Thiết kế không được chặn đường các việc này, nhưng đừng làm ở bản đầu:

- Chỉnh chung strip, cả nhóm cùng kéo chỗ đứng, member cùng đặt chữ và sticker.
- Link công khai, cần mọi người có mặt đồng ý.
- Kho theme, frame, filter chung do user đóng góp, có người duyệt.
- Worker trên máy GPU thuê hoặc Google Colab.
- Clip hậu trường ngắn, GIF, vẽ tay, lịch sử phiên bản.

## 7. Chạy trên máy

| Việc | Lệnh | Cần |
|---|---|---|
| Chạy app, Supabase, LiveKit | `npm run dev:all` | Docker, `.env.local` |
| Tắt | `npm run infra:stop` | |
| Kiểm | `npm run lint`, `npm run typecheck`, `npm test` | |
| Nạp lại database local | `npm run db:reset` | Docker |

4 tài khoản mẫu An, Binh, Chi, Duy và mật khẩu nằm ở `supabase/seed.sql`, chỉ dùng local. Máy Dũng có RTX 4060 Laptop 8 GB,
Windows 11.

Mốc ngày 2026-12-10: 507 test qua, 4 bỏ qua; kiểm kiểu sạch; lint 0 lỗi, 379 cảnh báo đều từ thư mục skill.

## 8. Làm việc với Dũng

- Dũng phụ trách kiến trúc, không rành hết thuật ngữ. Nói tiếng Việt, câu ngắn, có ví dụ. Từ khó thì giải thích ngay.
- Quân phụ trách UI. Giao diện theo nền của Quân, không tự đổi phong cách.
- Nói thật: chưa thử thì nói chưa thử, ước tính thì nói ước tính, sai thì nhận.
- Muốn Dũng chọn thì đưa 2–3 phương án, kèm đề xuất và lý do.
- Repo công khai trên GitHub: đừng để lộ khoá, mật khẩu thật hay thông tin cá nhân.
