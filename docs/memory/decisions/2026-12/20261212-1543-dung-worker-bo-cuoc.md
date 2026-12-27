---
id: 20261212-1543-dung-worker-bo-cuoc
chu_de: agent/gioi-han-worker
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [AGENTS.md]
tags: [agent]
test_giu: []
---
Luật hiện giờ: Agent con model thấp được sửa lại nhiều lần. Lặp cùng lỗi 3 lần hoặc quá 50 lượt thì dừng, giao lại điều phối để chuyển model cao hơn (Claude: Sonnet, Opus).
Thay đổi: …
Giữ nguyên: …
Vì sao: Model rẻ tốn 2-3 lần số lượt; cần điểm dừng để không đốt token vô ích.
Lời gốc: "Cho phép sửa lại nhiều lần, nếu cảm thấy không làm được thì bỏ cuộc, bàn giao lại cho điều phối để giao model cao hơn (sonnet, opus)." / "Đồng ý 3 lần hoặc 50 lượt"
Đã thử, bỏ: …
