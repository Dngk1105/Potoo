# Kho quyết định

Ghi **vì sao** code được làm như vậy, để AI không sửa ngược điều đã chốt. Lịch sử thay đổi xem bằng `git log`.

| Thư mục | Chứa | Ai viết |
| --- | --- | --- |
| `decisions/YYYY-MM/` | Một lớp quyết định một file | AI nháp (`de-xuat`), người chốt duyệt (`hieu-luc`) |
| `journal/YYYY-MM/` | Đoạn chat dẫn tới quyết định | AI trích, người xem lại |
| `mistakes/YYYY-MM/` | Lỗi AI từng mắc, để đếm lỗi lặp | AI |
| `people.yaml` | Tên, git `user.name`, tài khoản GitHub | Mỗi người tự thêm mình |

`.index.sqlite` và `.events.jsonl` sinh trên máy, không đẩy lên git. Bản rút gọn để gom cả nhóm nằm ở `telemetry/<slug>.jsonl`, có commit.

## Lệnh

```text
npm run memory -- why <file>        luật đang hiệu lực của file
npm run memory -- find <từ khoá>
npm run memory -- show <id> [--full]
npm run memory -- history <id>
npm run memory -- add --chu-de room/so-nguoi --slug toi-da-4 --ap-dung modules/a.ts --do-chac cung
npm run memory -- supersede <id> --nhan doi-y|bo-sung|loi-thoi|bo --slug ...
npm run memory -- revert <id bị bỏ> --to <id khôi phục> --slug ...
npm run memory -- log-task --task <id> --tool claude|codex|antigravity --tier 1|2|3 --check pass|fail [--role reviewer]
npm run memory -- export   ghi sự kiện máy này vào telemetry/<slug>.jsonl, rồi commit
npm run memory -- report --md [--out file]   git + eslint-suppressions.json + telemetry cả nhóm ra Markdown
npm run memory -- check | report | doctor
```

## Luật

- Không sửa nội dung lớp cũ. Đổi ý thì thêm lớp mới, `de_len` trỏ lớp dưới, ghi `nhan`. Trường để trống thì lấy từ lớp dưới.
- Quay về quyết định cũ: lớp mới có `nhan: bo`, `khoi_phuc: <id>`, chỉ ghi "Vì sao". Luật lấy nguyên vẹn từ lớp được khôi phục.
- Lớp `de-xuat` không thay lớp `hieu-luc` bên dưới: cả hai cùng hiện cho tới khi người chốt duyệt.
- `do_chac: cung`: hook chặn lần sửa đầu, cho sửa khi AI đã đọc quyết định. `mem`: chỉ hiện, không chặn.
- "Lời gốc": nguyên văn tối đa 3 câu của người chốt. Không dán secret.
- Commit ghi dòng `Decision: <id>` hoặc `Decision: none`. Hiện chỉ nhắc, chưa chặn.

## Hook

Một file `scripts/memory/hook.mjs` cho cả ba công cụ. Kiểm đã bật chưa: `npm run memory -- doctor`.

- Claude: `.claude/settings.json`, có sẵn.
- Codex: `.codex/hooks.json`. Mỗi người phải bấm tin cậy hook một lần.
- Antigravity: `.agents/hooks.json`, nhóm `memory`.
