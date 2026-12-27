---
id: 20261212-1543-dung-dieu-phoi-ca-3-cong-cu
chu_de: agent/pham-vi
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [AGENTS.md]
tags: [agent]
test_giu: []
---
Luật hiện giờ: Luật điều phối chung ghi trong AGENTS.md, không nêu tên model. Mỗi công cụ chỉ gọi model thấp hơn cùng họ (Claude gọi Claude, Codex gọi Codex); Antigravity dùng chế độ Orchestrator. Bảng vai trò sang model nằm ở .claude/agents, .codex/agents. Điều phối là khuyến nghị.
Thay đổi: Trước đó định chỉ làm cho Claude.
Giữ nguyên: Không gọi chéo họ model; bàn giao giữa công cụ là việc riêng.
Vì sao: Thành viên dùng Claude, Codex, Antigravity; luật chung giúp chất lượng đều.
Lời gốc: "A nhé, nhưng nên nhớ là mình muốn làm chung cho cả antigravity và codex luôn. Tức là ai dùng claude thì chủ động gọi model thấp hơn của claude. Ai dùng codex thì chủ động gọi model tương ứng"
Đã thử, bỏ: Chỉ áp cho Claude.
