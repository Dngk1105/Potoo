---
id: 20261212-1739-dung-do-ngam-tu-dong
trang_thai: hieu-luc
nguoi_chot: Dũng
de_len: 20261212-1650-dung-thang-do-muc-ra
nhan: bo-sung
---
Luật hiện giờ: Hook tự đo mọi lượt chính (công cụ, model, token, solo hay dieu-phoi) và mọi agent con (vai, model, token, lượt, thời gian, trạng thái), cho cả Claude, Codex, Antigravity. `memory report` quy ra tiền theo `scripts/memory/prices.json`. Công cụ không đo được thì report in "chưa đo được"; người dùng công cụ đó phải sửa.
Thay đổi: Số token, model, trạng thái không còn ghi tay; `memory event` chỉ còn để ghi mức rà và cờ.
Giữ nguyên: Thang cờ, 3 mức rà, rà mù.
Vì sao: Cần số liệu thật để so Opus (hoặc Astra, Neon) làm một mình với điều phối.
Lời gốc: "Cần Thêm một bộ chạy để đo ngầm được đi bạn ơi, để lấy số liệu" / "Và nên bắt cả trường hợp opus hay astra, neon, làm một mình nhé. Phục vụ so sánh" / "Cứ là cả 3 nhé, antigravity và codex, đến lúc có người dùng chạy thật mà không đo được thì yêu cầu người dùng sửa"
Đã thử, bỏ: Ghi tay bằng `memory event` sau mỗi việc.
