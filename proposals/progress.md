# Tiến độ

Cập nhật sau mỗi việc. Session mới đọc file này để biết làm tiếp từ đâu.

**Commit:** được commit trên `feat/photobooth-core` (Dũng cho phép 2026-12-10). Không push. Không ghi Co-Authored-By.

**Đang ở:** xong chặng A. Việc tiếp theo: B1.

`[ ]` chưa, `[~]` đang làm, `[x]` xong và đã kiểm, `[!]` kẹt, `[?]` xong phần máy, chờ Dũng thử.

## Danh sách

| Chặng A | | Chặng B | | Chặng C | |
|---|---|---|---|---|---|
| A1 Ghi mốc | [x] | B1 Bộ kiểm | [ ] | C1 Luật strip | [ ] |
| A2 Xoá `/dev/room` | [x] | B2 `npm run check` | [ ] | C2 Database room | [ ] |
| A3 Chỉ Google | [x] | B3 Import một chiều | [ ] | C3 Database session | [ ] |
| A4 Xoá social | [x] | B4 Bảng màu | [ ] | C4 Database strip | [ ] |
| A5 knip | [x] | B5 Thư mục module | [ ] | C5 Kết nối room | [ ] |
| | | B6 Playwright | [ ] | C6 Vào room | [ ] |
| | | B7 Sổ lệch docs | [ ] | C7 Lobby | [ ] |
| | | | | C8 Booth | [ ] |
| | | | | C9 Gallery | [ ] |
| | | | | C10 Rời, rớt mạng | [ ] |
| | | | | C11 Bỏ màn cũ | [ ] |
| | | | | C12 Nghiệm thu | [ ] |

| Chặng D | | Chặng E | | Chặng F | |
|---|---|---|---|---|---|
| D1 Trang thử ảnh | [ ] | E1 Studio | [ ] | F1 Hàng đợi | [ ] |
| D2 Một worker | [ ] | E2 Strip nháp | [ ] | F2 Đo thật | [ ] |
| D3 Tách nền trên worker | [ ] | E3 Hiệu ứng | [ ] | F3 Chuẩn bị main | [ ] |
| D4 Hai worker | [ ] | E4 Theme | [ ] | F4 Theme đẹp | [ ] |
| D5 Quyết | [ ] | E5 Mode chung | [ ] | F5 Tập demo | [ ] |
| | | E6 Worker thật | [ ] | F6 Đề xuất nhóm | [ ] |
| | | E7 Upload frame | [ ] | | |
| | | E8 Trang chủ | [ ] | | |
| | | E9 Trang theo dõi | [ ] | | |

## Chờ Dũng

Việc máy đã xong, cần Dũng thử hoặc quyết.

| Ngày | Việc | Cần gì |
|---|---|---|

## Tự quyết

Chi tiết chưa chốt mà AI tự chọn. Dũng thấy sai thì sửa.

| Ngày | Việc | Chọn gì, vì sao |
|---|---|---|
| 2026-12-10 | A3 | Nút tài khoản mẫu hiện khi `NODE_ENV !== "production"` (không cần biến env mới). Xoá luôn `signUp` khỏi `AuthPort` và test tích hợp `supabase-auth-publishable.integration.test.ts` (chỉ test đăng ký). `/register` vẫn nằm trong danh sách route auth của `proxy.ts` (vô hại) |

## Nhật ký

Mới nhất ở trên. Mỗi dòng: ngày giờ, việc, kết quả kiểm tra.

| Lúc | Việc | Kết quả |
|---|---|---|
| 2026-12-10 | A5 knip: xoá `react-hook-form`, `@hookform/resolvers`; còn lại ghi `knip-report.md` | typecheck sạch, 498 test qua, 3 bỏ qua |
| 2026-12-10 | A2–A4: xoá `/dev/room`, đăng ký email, `modules/social`; login chỉ Google + 4 nút tài khoản mẫu khi không phải production | typecheck sạch, 498 test qua |
| 2026-12-10 | A1 mốc | lint 0 lỗi/379 cảnh báo, typecheck sạch, 507 test qua, 4 bỏ qua |
| 2026-12-10 | Bàn bạc, lập kế hoạch, tạo nhánh `feat/photobooth-core` | 507 test qua, 4 bỏ qua; kiểm kiểu sạch. Chưa sửa code |
