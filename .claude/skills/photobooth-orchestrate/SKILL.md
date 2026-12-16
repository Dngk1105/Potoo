---
name: photobooth-orchestrate
description: >
  Chia việc cho agent con trong repo Phô tô bút: khi nào tự làm, khi nào giao scout, worker, reviewer; viết đặc tả
  giao việc; chọn model cùng họ; chọn mức rà theo cờ rủi ro. Dùng khi việc đọc nhiều file, việc sửa lặp lại hoặc
  việc sửa có vòng lint/test dài. Không dùng cho việc vài tool call là xong.
---

# Điều phối agent con

Mục tiêu theo thứ tự: chất lượng đều, nhanh, ít token. Điều phối là khuyến nghị. Luật không lách lint, test, hook là bắt buộc.

## 1. Tự làm hay giao

Tự làm khi:

- Vài tool call là xong: viết đặc tả còn tốn hơn tự làm.
- Chưa rõ đường đi: debug tìm gốc lỗi, kiến trúc, bảo mật, biến ý mơ hồ thành kế hoạch.

Giao khi:

- Đọc nhiều file để trả lời một câu hỏi: giao scout, chạy ngay, không cần hỏi.
- Một mẫu áp vào nhiều chỗ: tự làm chỗ đầu tiên, giao phần còn lại kèm chỗ đó làm mẫu.
- Code ngắn nhưng vòng lint, test, chụp màn dài: giao worker.
- Việc lặp lại rất nhiều: tự quyết viết script thay vì giao. Không chắc thì hỏi người làm.

Chia theo tầng: điều phối viết phần ngữ nghĩa (kiểu, interface, chữ ký hàm, test). Worker viết phần implement.

## 2. Vai và model

Chỉ gọi agent cùng họ model. Không gọi chéo công cụ.

| Vai | Claude (`.claude/agents/`) | Codex (`.codex/agents/`) | Antigravity |
|---|---|---|---|
| scout: đọc, dò luồng, tóm tắt | `scout` (Haiku) | `scout` (luna) | Orchestrator tự chia |
| worker-ui: sửa giao diện | `worker-ui` (Haiku, Sonnet) | `worker` (luna, sol) | Orchestrator tự chia |
| worker-logic: logic người làm kiểm được bằng mắt | `worker-logic` (Haiku, Sonnet) | `worker` (luna, sol) | Orchestrator tự chia |
| reviewer | `reviewer` (Sonnet) | `reviewer` (sol) | Orchestrator tự chia |

Chọn model worker: đặc tả rõ, 1–2 file, làm theo mẫu thì model rẻ. Nhiều file hoặc phải tự quyết chi tiết thì model giữa.
Luôn ghi model khi gọi agent; bỏ trống thì agent con dùng model đắt của phiên chính.

## 3. Trước khi giao việc sửa

1. Hỏi người làm chọn model, theo mục "Việc cần người làm duyệt hoặc chốt" của skill `photobooth-vn`. Người làm cho auto: xác nhận lại một lần; auto hết khi xong việc đó.
2. Commit ở máy để revert được. Không push.
3. Mỗi lúc chỉ một worker sửa. Việc sửa mới xếp hàng. Trong lúc worker chạy nền, điều phối làm việc đọc hoặc soạn đặc tả kế tiếp.

## 4. Đặc tả giao việc

```text
Mục tiêu: <một câu, kết quả người dùng thấy>
File: <đường dẫn sẽ sửa>; không đụng: <đường dẫn>
Loại code: <api|logic|ui|migration> -> đọc .agents/skills/photobooth-code/references/<loại>.md
Mẫu: <file:dòng đã làm xong, nếu việc lặp lại>
Ràng buộc: <kết quả của npm run memory -- why <file>>
Kiểm: npx eslint --max-warnings=0 <file>; npx vitest run <test>; npm run screens (nếu đổi UI)
Xong khi: <điều kiện đo được>
```

## 5. Luật cho worker

- Không `eslint-disable`, `.skip`, `--no-verify`, `any`, `@ts-ignore`; không sửa test cho xanh.
- Test có vẻ sai: dừng, trả `test-sai` kèm lý do. Chỉ model cấp cao sửa test.
- Lặp cùng lỗi 3 lần hoặc quá 50 lượt: dừng, trả `bo-cuoc`.
- Báo cáo theo khuôn, tối đa khoảng 30 dòng:

```text
Trạng thái: xong | bo-cuoc | test-sai
File đã sửa: ...
Lệnh kiểm: <lệnh> -> <kết quả>
Chưa chắc: ...
```

`bo-cuoc`: điều phối giao lại model cao hơn (Claude: Sonnet rồi Opus) hoặc tự làm.

## 6. Thang đo và mức rà

Không dựa vào điểm tự tin model tự khai: tín hiệu này yếu.

**Cờ trước khi làm** (đếm được):

- `cung`: file nằm trong `ap_dung` của quyết định `do_chac: cung` (`npm run memory -- why <file>`).
- `vung-chung`: đụng `core/contracts/`, `server/`, `supabase/migrations/`.
- `nhieu-file`: từ 4 file trở lên.
- `khong-dao-nguoc`: xoá dữ liệu, đổi schema, đổi API công khai.
- `moi-la`: chưa có mẫu tương tự trong repo.
- `mo-ho`: đặc tả còn chỗ phải đoán.

**Tín hiệu sau khi làm**: số vòng sửa, test đỏ lặp lại, kích thước diff, trạng thái báo cáo.

| Mức | Khi nào | Rà |
|---|---|---|
| 0 | Không cờ, tín hiệu sạch | Chỉ máy kiểm |
| 1 | Có `cung` hoặc `vung-chung`, hoặc tín hiệu xấu | Một reviewer |
| 2 | Từ 2 cờ nặng trở lên (`cung`, `vung-chung`, `khong-dao-nguoc`), hoặc điều phối không chắc | Hai reviewer rà mù, độc lập; điều phối đối chiếu |

**Rà mù**: reviewer nhận diff, không nhận đặc tả. Reviewer tự suy ra mục đích lần sửa, rồi điều phối so với đặc tả.
Suy ra lệch đặc tả nghĩa là code không nói rõ ý định: sửa code hoặc đặt tên lại.

## 7. Kiểm bằng mắt

- Đổi giao diện: `npm run screens -- --out <thư mục>` trước và sau, chụp màn bị sửa và luồng vào phòng, lobby, booth ở cỡ mobile và desktop. Đưa người làm xem ảnh, rồi mở app.
- Lỗi người làm bắt bằng mắt: biến thành lint hoặc test trước. Không được mới ghi vào skill.

## 8. Ghi số đo

Hook tự đo, không cần gõ lệnh (`scripts/memory/measure.mjs`):

- Mỗi lượt chính: công cụ, model, token, `solo` (không giao việc) hay `dieu-phoi`.
- Mỗi agent con: vai, model, token, số lượt, thời gian, trạng thái trong báo cáo.
- Claude đọc transcript; Codex đọc `token_usage` của `PostModelRequest`; Antigravity chưa có số token trong docs.

`npm run memory -- report` quy token ra tiền theo `scripts/memory/prices.json` và in dòng "chưa đo được" cho công cụ thiếu dữ liệu. Thấy dòng đó với công cụ mình dùng: sửa hook hoặc báo nhóm.

Số việc giao và trạng thái hook tự đếm. Mức rà và cờ không đo tự động được: việc có mức rà từ 1 hoặc có cờ thì ghi thêm. Antigravity chưa có hook agent con: ghi mọi việc giao.

```text
npm run memory -- event --vai worker-ui --model haiku --muc-ra 1 --trang-thai xong --co cung,nhieu-file
```

Mọi công cụ ghi thêm một dòng `log-task` sau mỗi bước của task: builder sau `npm run check`, reviewer sau lệnh kiểm hẹp. Cùng một `--task` cho mọi bước, để báo cáo tính pass lần đầu, vòng sửa lại và task mức 2–3 có reviewer.

```text
npm run memory -- log-task --task lobby-ripple --tool claude --tier 2 --check pass --role builder --files modules/lobby/ui/a.tsx
npm run memory -- report --md --out bao-cao.md
```

Trước khi mở PR: `npm run memory -- export`, rồi commit `docs/memory/telemetry/<slug>.jsonl` cùng PR. Báo cáo gộp file của cả nhóm; ai chưa xuất thì không có số.
