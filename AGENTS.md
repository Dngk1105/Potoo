# Phô tô bút

Photobooth online cho nhóm tối đa 4 người: tạo phòng, video call, đếm ngược chụp cùng lúc, ghép ảnh vào khung,
lưu vào gallery và chỉnh ảnh riêng. Web chạy trên điện thoại và laptop. Next.js + TypeScript, Supabase, LiveKit.

Nhóm 5 người. Mỗi gói có người chịu trách nhiệm chính, nhưng ai cũng được sửa mọi gói. File này là luật chung cho mọi agent (Claude, Antigravity, Codex, Gemini).
Luật riêng của Claude nằm trong `CLAUDE.md`.

## Kiểm tra trước khi commit

- Trước khi viết hoặc sửa code: nạp skill `photobooth-code`. Agent không có skill thì đọc `.agents/skills/photobooth-code/SKILL.md`.
- `npm run check` chạy lint, kiểu, test. Hook pre-commit tự chạy lint trên file đã stage; lỗi mới là không commit được.
- Lỗi cũ nằm trong `eslint-suppressions.json`. Sửa xong một lỗi cũ thì chạy `npx eslint --prune-suppressions`.

## Đọc gì

Không đọc hết `docs/`. Bắt đầu từ `docs/architecture.md`: toàn cảnh, rồi bảng "Gặp vấn đề thì đọc file nào".

## Theo dõi việc

- Danh sách gói, module, người phụ trách: `docs/modules/README.md`.
- Làm việc trong một gói hoặc module: đọc `docs/modules/<tên>/README.md` trước khi sửa.
- Tiến độ nằm ở Google Sheet checklist (link cuối file). Lịch sử thay đổi xem bằng `git log`.
- Gói hoặc module mới: copy `docs/modules/_template/`, thêm một dòng vào `docs/modules/README.md`.
- Gói đã có nhưng thiếu `screens.md` (khi có màn hình) hoặc `api.md` (khi có Route Handler): copy file tương ứng từ `_template/`.
- Chốt xong một ý tưởng (`/idea-refine`): ghi vào `docs/ideas/<tên>.md` (Problem Statement, Recommended Direction, Key
  Assumptions, MVP Scope, Not Doing); ảnh hưởng màn hình thì cập nhật `docs/modules/<tên>/screens.md`.
- Trước khi code một gói: đọc `docs/ideas/` liên quan và chạy `npm run memory -- find <chủ đề>`.

## Quyết định đã chốt

- Trước khi sửa một file: `npm run memory -- why <file>`. Kho ở `docs/memory/`, đọc `docs/memory/README.md`.
- Việc đang làm trái một quyết định: không để lại thay đổi, dừng, trích lời gốc, hỏi người làm giữ hay thay.
- Người làm chốt hoặc đổi ý trong chat: soạn lớp `de-xuat` bằng `npm run memory -- add` hoặc `supersede`, báo người chốt duyệt.

## Chia việc cho agent con

Khuyến nghị, không bắt buộc. Chi tiết: `.agents/skills/photobooth-orchestrate/SKILL.md`. Chỉ gọi agent con cùng họ model với công cụ đang dùng.

| Mức | Khi nào                                          | Cách làm                                                       |
| ---- | ------------------------------------------------- | ---------------------------------------------------------------- |
| 1    | Sửa nhỏ hoặc vừa, một vùng                  | 1 agent, nạp skill theo bảng dưới, pass `npm run check`    |
| 2    | Feature phức tạp, đổi kiến trúc, PR rủi ro | Builder sửa, `reviewer` độc lập rà                        |
| 3    | Tách rõ UI và logic, không trùng file        | `worker-ui` và `worker-logic` song song, `reviewer` chốt |

Antigravity và Codex chưa có đủ 4 vai: mức 2, 3 thì orchestrator tự đóng từng vai theo thứ tự.
Xong mỗi bước (build, review): `npm run memory -- log-task` (cú pháp trong skill `photobooth-orchestrate`). Trước khi mở PR: `npm run memory -- export` và commit file trong `docs/memory/telemetry/`.

- Tự làm khi vài tool call là xong, hoặc chưa rõ đường đi (debug tìm gốc lỗi, kiến trúc, bảo mật).
- Việc đọc nhiều file: giao scout, chạy ngay. Việc sửa: xếp hàng, mỗi lúc một worker, hỏi người làm chọn model trước khi chạy.
- Giao việc bằng đặc tả: file, ràng buộc, lệnh kiểm, điều kiện xong. Commit trước khi giao để revert được.
- Worker lặp cùng lỗi 3 lần hoặc quá 50 lượt: dừng, trả về `bo-cuoc`.
- Việc đụng `core/contracts/`, `server/`, migration hoặc luật `cung` trong kho: phải có reviewer rà.

## Luật

- Không lách lint, test, hook: không `eslint-disable`, `.skip`, `--no-verify`, không sửa test cho xanh. Test sai thì báo, chỉ model cấp cao sửa test.
- Kiến trúc chốt cùng cả nhóm từng phần. Chưa chốt thì bàn trong chat hoặc nhóm, không ghi vào docs.
- Code tuân thủ docs. Thấy code lệch docs: cảnh báo người làm, không tự chọn bên nào đúng.
- Ai cũng được sửa phần của người khác, gồm cả `core/contracts/`, không cần xin phép. Người phụ trách trong `docs/modules/README.md` chịu trách nhiệm chính cho phần đó.
- Sửa `core/contracts/`: báo nhóm trước khi merge, vì mọi gói dùng chung.
- Không push thẳng `staging`, `main`. Không `push --force` lên `dev`, `staging`, `main`.
- Không sửa migration đã push; muốn đổi thì tạo migration mới.
- Không in, commit hoặc dán vào chat giá trị secret (`.env`, key Supabase, secret LiveKit).

## Chọn skill

Skill nằm ở `.agents/skills/` (nguồn). `.claude/skills/` là bản sao: sửa nguồn rồi chạy `node scripts/sync-agents.mjs`.

| Loại việc                                           | Skill cần nạp                                                        | Lệnh kiểm                                                    |
| ----------------------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------- |
| Code `.ts`, `.tsx`, `.mjs`, `.css`, migration | `photobooth-code`                                                    | `npx eslint --max-warnings=0 <file>`, rồi `npm run check` |
| Chia việc cho agent con                              | `photobooth-orchestrate`                                             | như mức đã chọn                                           |
| Docs trong `docs/`, trả lời về kiến trúc       | `photobooth-vn` (+ `docs/writing-docs.md`, `docs/glossary.yaml`) | `npm run docs:check`                                         |
| Test e2e Playwright                                   | `ui-test-playwright`                                                 | `npm run e2e:local`                                          |
| Chuyển động, hiệu ứng                            | `motion-design`, `game-feel`                                       | `npm run check`                                              |

## Viết comment, chat

- Chat với người làm: tiếng Việt, câu ngắn, thuật ngữ viết đúng `term` trong `docs/glossary.yaml`.
- Comment trong code viết tiếng Anh.
- Repo: [github.com/Dngk1105/Potoo](https://github.com/Dngk1105/Potoo). Nhánh mặc định `dev`.
- Checklist tiến độ: [docs.google.com](https://docs.google.com/spreadsheets/d/1vT9GY4fO8CvbNJsM6i5-yVfQ2SiD8umE0ywD-h5S3XU/edit?gid=1289457770#gid=1289457770)

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
