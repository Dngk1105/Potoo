# Phân loại 36 lỗi Gemini báo

Ngày 2026-12-10. Nguồn: `gemini-findings.md`. Đã đọc code và định nghĩa hàm SQL đang chạy trong database local. Chưa chạy lại từng kịch bản,
chưa chạy test. Không lỗi nào bịa; 6/7 lỗi "nghiêm trọng" bị chấm nặng hơn thực tế (trừ lỗi 3).

## Dũng chốt

| # | Chuyện | Chốt |
|---|---|---|
| 1 | 8 lỗi cụm máy (8, 16, 17, 18, 24, 26, 27, 34) | Sửa sau luồng chính. Hết giờ thì demo tạm tắt nút worker |
| 2 | "Chụp tiếp" khi có người mới ở lobby (lỗi 13) | Người ở lobby thấy popup "An, Bình muốn chụp tiếp. Vào cùng?" với nút READY và Để sau. Đủ người thì chia lại slot rồi chụp; không chia đều được thì cả nhóm về lobby đổi frame. Để sau: những người kia vẫn chờ |
| 3 | Host về lobby, member bấm "Chụp tiếp" (lỗi 14) | Tính là READY. Host tự bấm "Bắt đầu chụp". Máy member hiện "Chờ host bắt đầu" |
| 4 | Worker xem được cả phòng (lỗi 5) | Tin máy của nhóm. Chỉ sửa chỗ worker giả danh người khác; ghi giới hạn vào docs |

## Bảng phân loại

### Sửa ngay (19)

| Lỗi | Nói gọn | Ghi chú khi sửa |
|---|---|---|
| 1 | Client tự insert `rooms`, `sessions` | Bỏ hai policy insert và grant. Test RLS đang insert bằng `authenticated` phải sửa theo |
| 2 | Ký link frame riêng không hỏi quyền | Hỏi `can_use_asset` trước khi ký. Coi chừng strip cá nhân đã lưu dùng frame của bạn: phải vẫn hiện frame |
| 3 | Route strip cũ còn mở | Xoá route POST. Bỏ nhánh sửa strip chung trong PATCH; sau này làm chỉnh chung thì mở lại |
| 7 | Accessory không lọc link | Dùng `assetUrlOf` trong `ShotImage` |
| 9 | Tắt cam vẫn READY | Tắt cam thì tự bỏ READY |
| 10 | F5 bị đá oan do lần rớt trước | Cần lưu mốc rời phòng trên `room_members` |
| 11 | Bị đá khỏi DB nhưng còn trong call | Thêm `liveKit.remove` |
| 12 | Room đóng mà đèn cam còn sáng | Tắt thiết bị khi `info.status === "ended"` |
| 13 | "Chụp tiếp" lỗi khi đổi người | Theo điều chốt 2 |
| 14 | Host và member chờ nhau mãi | Theo điều chốt 3 |
| 15 | "Chụp tiếp" khi đang tắt cam | Khoá nút như READY |
| 19 | Người bị block vẫn thấy danh sách strip | Thêm lọc `kicked_at is null` |
| 20 | Chụp khi chưa tải xong session | Chờ tải xong rồi mới chụp |
| 22 | Đổi chỗ slot trong studio ở mode `turns` làm đảo round | Dùng `swapTurns` cho draft |
| 23 | PNG và cảnh live cắt mất mũ, tai ở mode `shared` | Bỏ lần clip theo khung layer, giữ clip theo slot |
| 30 | Room khoá thì F5 không vào lại được | Chưa có nút khoá trên giao diện; sửa một dòng |
| 32 | Hết số session trả 503 | Thêm `SESSION_LIMIT` vào `REFUSALS` |
| 35 | Nối lại ngắn thì lệch READY | Hỏi lại `PRESENCE` khi `Reconnected` |
| 36 | `approveJoins` thiếu thì server hiểu là tắt | Giao diện luôn gửi nên chưa gặp; sửa SQL cho khớp vòng 15 |

### Sửa sau (16)

| Lỗi | Nói gọn | Ghi chú |
|---|---|---|
| 8 | Trình duyệt không nhận hình worker | Nặng nhất của cụm máy, làm trước. Đọc thư viện LiveKit thấy đúng, chưa đo |
| 16 | Lúc chụp không dùng worker | Truyền `processed` trong `BoothStage` |
| 18 | Worker kéo méo hình điện thoại dọc | Thêm viền, mask = 0; tọa độ mặt (`anchor`) đo trên cam gốc phải đổi theo |
| 24, 26 | Worker sập hoặc kẹt lại khi dừng | Cùng `session.py`, làm chung |
| 27 | Worker mất việc khi mạng chậm | Lấy mốc lúc gửi |
| 17 | F5 làm mất worker mà nút vẫn sáng | Chờ 20 giây như chỗ khác |
| 34 | "Chỉ lấy mình tôi" không áp cho worker | |
| 4, 5, 6 | Tắt cờ, giả danh, đuổi worker | Worker thật tự ra sau khoảng 2–3 giây. Lỗi 5 theo điều chốt 4 |
| 21 | Bấm chụp lại bị đốt một lượt | Hiếm, cần mạng host lỗi đúng lúc |
| 25 | iPhone có thể không có tiếng | Chưa rõ: cam đang bật thì Safari có thể cho phát. Thử iPhone thật trước |
| 28 | Strip độc hại làm treo tab | Chỉ khi bạn cùng phòng cố phá; lỗi 3 xong thì còn rất ít đường |
| 29 | Đèn cam nháy khi đổi cam rồi rời | |
| 31 | Ảnh cũ nằm lại trong máy | Không sai kết quả, chỉ gửi lại thừa |

### Không sửa (1)

Lỗi 33: URL có UUID chữ hoa. App luôn dùng chữ thường.

### Gemini sai hẳn

Không có.

## Việc giao, chia theo file

Bốn gói không sửa chung file mã nguồn. Migration mới và `core/db/types.ts` chỉ gói A và B đụng: làm A xong rồi tới B. C dùng nút cam của B
nhưng không cần chờ.

| Gói | Lỗi | File chính | Xong khi |
|---|---|---|---|
| A. Quyền và API | 1, 2, 3, 19, 32, 36 | migration mới, `app/api/strips/**`, `app/api/sessions/[sessionId]/strips/**` (xoá), `app/api/rooms/[roomId]/sessions/route.ts`, `tests/rls/**` | Test RLS: insert thẳng `rooms`, `sessions` bị từ chối. Test API: PATCH strip chung trả 403; frame riêng của người khác không có link; người bị block nhận 403 |
| B. Call và rớt mạng | 9, 10, 11, 12, 30, 35 | migration mới, `modules/room/state/**`, `app/api/livekit/webhook/route.ts`, `app/api/livekit-reconcile.ts`, `app/api/rooms/[roomId]/livekit-token/route.ts`, `core/adapters/real/realtime.ts` | Test cho từng lỗi: rớt, vào lại, F5 trong cùng 20 giây không bị đá; room đóng thì cam tắt; tắt cam thì mất READY |
| C. Chụp tiếp | 13, 14, 15, 20 | `modules/booth/ui/again-controls.tsx`, `modules/booth/logic/again.ts`, `modules/booth/state/booth-run.ts`, `modules/lobby/ui/**` | Test: 2 người frame 6 slot thêm người thứ 3 rồi chụp tiếp được; host ở lobby bắt đầu được; popup hiện ở lobby |
| D. Strip | 7, 22, 23 | `modules/strip/**`, `modules/studio/ui/strip-editor.tsx` | Test: link ngoài không được vẽ; đổi slot ở `turns` giữ round; mũ không bị cắt trong PNG |
| E. Cụm máy (sau A–D) | 4, 5, 6, 8, 16, 17, 18, 24, 26, 27, 34 | `services/effect-worker/**`, `app/api/worker/**`, `modules/group-slot/**`, `modules/room/state/media-elements.ts`, `booth-stage.tsx`, và file của B | Chạy worker thật, trình duyệt nhận hình và dùng lúc chụp, hình dọc không méo |
| F. Lặt vặt (nếu còn giờ) | 21, 25, 28, 29, 31 | theo `gemini-findings.md` | |

Gói B sửa file `core/adapters/real/realtime.ts`: hỏi Dũng trước nếu phải đổi `core/contracts/`.
