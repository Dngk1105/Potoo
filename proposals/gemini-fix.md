# Việc cho Gemini: sửa lỗi theo bảng phân loại

Sửa các lỗi trong `proposals/gemini-triage.md` trên nhánh `feat/photobooth-core`. Chi tiết từng lỗi ở `gemini-findings.md`.
Hai file khác nhau thì theo `gemini-triage.md`: cột "Ghi chú khi sửa" và mục "Dũng chốt" đã được kiểm lại.

## Đọc trước khi viết

1. `proposals/README.md`, nhất là mục 3 và 5.
2. `.agents/skills/photobooth-code/SKILL.md`: cách viết để qua lint.
3. `proposals/gemini-triage.md`, rồi "Vòng 15" trong `proposals/grill-log.md`.
4. Gói E đọc thêm `proposals/worker-protocol.md`.

## Làm theo thứ tự

| Thứ tự | Gói | Lỗi |
|---|---|---|
| 1 | A. Quyền và API | 1, 2, 3, 19, 32, 36 |
| 2 | B. Call và rớt mạng | 9, 10, 11, 12, 30, 35 |
| 3 | C. Chụp tiếp | 13, 14, 15, 20 |
| 4 | D. Strip | 7, 22, 23 |
| 5 | E. Cụm máy | 8 trước, rồi 16, 18, 24, 26, 27, 17, 34, 4, 5, 6 |

Không làm lỗi 33 và gói F (21, 25, 28, 29, 31). Làm hết một gói rồi mới sang gói sau, **không chạy nhiều agent cùng lúc** trên
thư mục này. Nếu không chắc làm được gói E thì dừng sau gói D và nói rõ.

## Mỗi lỗi

1. Mở code, đọc chỗ gọi hàm. Viết test trước, chạy thấy test **đỏ** đúng vì lỗi đó. Không viết test tự động được thì ghi lý do.
2. Sửa ít nhất có thể. Không dọn dẹp, đổi tên, đổi giao diện ở chỗ không liên quan.
3. Chạy `npx eslint --max-warnings=0 <file vừa sửa>` và test đó, thấy **xanh**.
4. Xong một hai lỗi liền nhau thì `npm run check`, rồi commit đúng file mình sửa:
   `git commit -m "fix(<module>): <mô tả tiếng Anh> (G<số lỗi>)" -- <file>`

Sửa 3 lần không được thì bỏ phần dở của lỗi đó (chỉ những file mình vừa sửa), ghi "chưa sửa được" kèm lý do, sang lỗi khác.

## Cấm

- Push, đổi nhánh, merge, rebase, `git add -A`, `git reset`, `git stash`, `--no-verify`.
- Sửa migration đã có. Phải đổi SQL thì tạo file mới `supabase/migrations/2026121022xxxx_<tên>.sql`.
- `create or replace` chép từ bản cũ: cùng một hàm có nhiều bản trong nhiều migration, phải lấy bản **mới nhất**. Chép nhầm là
  mất tính năng. Xem bản đang chạy:
  `docker exec supabase_db_potoo psql -U postgres -Atc "select pg_get_functiondef(oid) from pg_proc where proname='TÊN_HÀM'"`
- `npm run db:reset`, `npm run infra:stop`, đụng Supabase cloud, Vercel, LiveKit Cloud.
- In hay commit nội dung `.env*`.
- `eslint-disable`, `@ts-ignore`, `any`, `.skip` test, nới lỏng điều kiện của test có sẵn để cho qua. Test cũ sai vì luật đã đổi thì
  được sửa, nhưng phải ghi lại test nào, vì sao.
- Sửa `docs/`, `AGENTS.md`, `CLAUDE.md`. Ghi Co-Authored-By.

## Chỗ dễ làm hỏng

| Gói | Coi chừng |
|---|---|
| A, lỗi 1 | App tạo room, session qua API của server. Bỏ policy xong phải thử: tạo room, vào room, chụp vẫn chạy |
| A, lỗi 2 | Strip đã lưu dùng frame riêng của bạn mình: người có mặt trong strip vẫn phải thấy frame |
| A, lỗi 3 | Xoá route thì tìm hết chỗ còn gọi tới nó |
| B, lỗi 10, 11 | Host F5 trong 20 giây vẫn phải là host. Worker `worker:{jobId}` không bị đuổi |
| B, lỗi 9 | Tắt cam giữa lúc đang chụp **không** được huỷ session: máy đó không gửi shot, host thấy thiếu ai và chụp lại được |
| C, lỗi 13 | Nút popup là READY và Để sau. Server vẫn là bên quyết định session có bắt đầu không |
| C, lỗi 14 | Host ở lobby phải tự bấm "Bắt đầu chụp", không tự chạy |
| D, lỗi 23 | Vẫn cắt theo slot: hình không được tràn sang slot bên cạnh |
| E, lỗi 8 | Đo thật trên trình duyệt: track `processed:{userId}` phải tới được máy xem |
| E | Cờ `NEXT_PUBLIC_WORKER_ENABLED` tắt thì app phải y như cũ |

## Lệnh

| Việc | Lệnh |
|---|---|
| Áp migration | `npx supabase migration up --local --include-all`, rồi `npm run gen:types`, `npm run db:check` |
| Test quyền database | `npm run test:rls`. Hai file `four-users.sql`, `k406-k407-lifecycle.sql` đỏ sẵn do dữ liệu cũ, bỏ qua |
| Test trình duyệt | `npx playwright test`, khoảng 8 phút. Chạy khi Docker và dev server cổng 3000 đang bật. Chạy toàn bộ sau gói D, và sau gói E |

`booth.spec.ts` (frame 8 slot) đôi khi đỏ khi chạy chung; chạy riêng lại hai lần, vẫn đỏ thì là lỗi thật.

## Báo cáo

Ghi vào `proposals/gemini-fix-report.md`, cập nhật sau mỗi gói:

| Lỗi | Trạng thái (đã sửa, chưa sửa được, không làm) | Commit | Test chứng minh | Chưa kiểm được gì |
|---|---|---|---|---|

Cuối file dán nguyên dòng kết quả của `npm run check`, `npm run test:rls`, `npx playwright test`. Chưa chạy lệnh nào thì ghi chưa
chạy. Phiên Claude sẽ kiểm lại từng commit.
