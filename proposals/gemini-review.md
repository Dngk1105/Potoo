# Đề bài cho Gemini: bắt lỗi nhánh `feat/photobooth-core`

Bạn là người kiểm code độc lập. Tìm lỗi thật, **không sửa code, không commit, không push**. Kết quả ghi vào đúng một file:
`proposals/gemini-findings.md`.

## Đọc trước

1. `proposals/README.md`: luật và chỗ dễ sai.
2. `proposals/grill-log.md`, mục "Vòng 15": quyết định mới nhất, thắng mọi file khác.
3. `proposals/ux-flow.md`: người dùng phải thấy gì.
4. `proposals/worker-protocol.md`: giao thức worker.

`docs/` mô tả bản cũ. Code lệch `docs/` mà khớp `proposals/` thì không phải lỗi.

Xem thay đổi: `git diff c12ae61..HEAD -- . ':!proposals' ':!docs'`. Diff rất lớn nên làm từng nhóm dưới đây, xong nhóm nào ghi nhóm đó.

## Soi theo thứ tự

| # | Nhóm | File | Câu hỏi chính |
|---|---|---|---|
| 1 | Session và chụp | `supabase/migrations/20261210*`, `app/api/sessions`, `app/api/rooms`, `app/api/start-shot*`, `modules/booth` | Hai shot cuối tới cùng lúc, có người rời, chụp lại, mode lần lượt (`turns`): có kẹt, ra hai strip hay mất shot không? |
| 2 | Quyền xem và sửa | RLS trong migration, `app/api/strips`, storage policy, `core/adapters/real/supabase-storage.ts` | Người không có mặt có xem, tải, lưu, đoán đường dẫn được shot hay strip không? Member làm được việc của host không? |
| 3 | Call và rớt mạng | `modules/room/state`, `app/api/livekit*` | F5, hai máy cùng tài khoản, mất mạng 20 giây, đổi cam: có rò cam, mất host, kẹt kết nối không? |
| 4 | Chụp tiếp | `modules/booth/ui/again-controls.tsx`, `modules/booth/logic/again.ts`, `modules/room/logic/presence.ts` | Có lúc nào session tự chạy khi chưa đủ người bấm, hoặc chờ mãi không? |
| 5 | Worker | `app/api/worker`, `app/api/rooms/[roomId]/processing`, migration `20261210210000_e6_worker.sql`, `services/effect-worker` | Giả làm worker, hai máy cùng giữ một việc, video bị gửi khi chưa đồng ý, tắt cờ mà vẫn chạy? |
| 6 | Strip và hiệu ứng | `modules/strip`, `modules/studio`, `modules/effects`, `modules/group-slot`, `modules/theme` | PNG có khác hình trên màn không? Dữ liệu strip do user gửi có gây hại cho người mở không? Safari, iPhone có gì không chạy? |

## Đã biết, đừng báo lại

- Chưa thử điện thoại thật, mặt người thật, LiveKit Cloud.
- Test RLS `four-users.sql` và `k406-k407-lifecycle.sql` đỏ trên database local có sẵn dữ liệu.
- Worker rảnh hỏi việc mỗi 10 giây nên đổi máy có thể lâu hơn 10 giây.
- Cam sau trong mode chung một slot có thể bị lật.
- Worker Python chưa ghép với API thật. Docker của worker chưa build.
- Lobby 3 cột, trang theo dõi worker, script đo, kịch bản demo: chưa làm.
- Nợ lint cũ trong `eslint-suppressions.json`.

## Ghi mỗi lỗi thế này

Tối đa 20 lỗi, nặng trước. Không chắc thì ghi "nghi ngờ", đừng viết như chắc chắn. Không báo chuyện phong cách, đặt tên, "nên thêm test"
chung chung. Nhóm nào không thấy lỗi thì ghi đã đọc file nào và không thấy gì.

```md
### 1. <một câu nói lỗi gì>
- Mức: nghiêm trọng | vừa | nhẹ
- Chắc chắn: chắc | nghi ngờ
- Ở đâu: `đường/dẫn/file.ts:dòng`
- Kịch bản: <ai làm gì, theo thứ tự nào, rồi hỏng ra sao>
- Bằng chứng: <đoạn code chép nguyên văn, tối đa 10 dòng>
- Sửa thế nào: <một hai câu>
```

Trước khi ghi, mở lại file kiểm số dòng và đọc chỗ gọi hàm: nhiều "lỗi" đã được chặn ở nơi khác.
