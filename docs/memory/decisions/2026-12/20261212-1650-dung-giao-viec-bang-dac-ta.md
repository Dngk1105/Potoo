---
id: 20261212-1650-dung-giao-viec-bang-dac-ta
chu_de: agent/giao-viec
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [.agents/skills/photobooth-orchestrate/SKILL.md, AGENTS.md]
tags: [agent]
test_giu: []
---
Luật hiện giờ: Điều phối giao việc bằng đặc tả (file, ràng buộc, lệnh kiểm, điều kiện xong), không viết sẵn code. Điều phối viết phần ngữ nghĩa (kiểu, chữ ký hàm, test), worker viết implement. Tự làm khi vài tool call là xong hoặc chưa rõ đường đi. Điều phối tự cân tự làm hay giao thì cái nào tốn hơn.
Thay đổi: Bỏ luật "kế hoạch có code mẫu thì giao Haiku".
Giữ nguyên: Việc lặp lại kèm 1 chỗ đã làm làm mẫu.
Vì sao: Nếu điều phối phải viết hết code thì tự làm còn rẻ hơn giao. Aider, Superpowers đều giao đặc tả.
Lời gốc: "Kế hoạch có code mẫu là sao, nếu điều phối phải viết code thì sao điều phối không làm đi." / "Tôi suy nghĩ đến việc chia tách code theo tầng, model cao viết code sematic và implement cụ thể thì để model cấp dưới. Model cao tự phải đánh giá việc solo hay giao việc là tốn kém hơn"
Đã thử, bỏ: Kế hoạch có code mẫu thì giao Haiku.
