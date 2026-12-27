---
id: 20261216-2322-dung-gom-telemetry-bang-commit
chu_de: agent/telemetry-ca-nhom
trang_thai: de-xuat
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [scripts/memory/team.mjs, scripts/memory/memory.mjs]
tags: [telemetry, bao-cao]
test_giu: []
---
Luật hiện giờ: Mỗi người chạy `npm run memory -- export` trước khi mở PR, commit `docs/memory/telemetry/<slug>.jsonl` cùng PR. `memory report --md` gộp mọi file trong `docs/memory/telemetry/` với `.events.jsonl` của máy đang chạy.
Thay đổi: Trước đây telemetry chỉ nằm trên từng máy (`.events.jsonl`, không lên git), báo cáo chỉ thấy một người.
Giữ nguyên: `.events.jsonl` và `.index.sqlite` vẫn không lên git. File xuất bỏ mảng `requests`, `fields` và sự kiện hook chặn (`deny`, `pass`, `context`).
Vì sao: Báo cáo đồ án cần số liệu cả nhóm; commit file có lịch sử git, không cần Drive hay quyền ngoài repo.
Lời gốc: "làm tiếp đi bạn ơi. Cần gom cả nhóm lại nhá" ; chọn "Commit file xuất (Recommended)"
Đã thử, bỏ: Upload Google Drive (thao tác tay, cần quyền Drive). Hook Stop tự xuất và stage file (mỗi commit kéo theo file telemetry, dễ xung đột).
