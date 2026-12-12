---
id: 20261212-2345-dung-chay-bo-kiem-khi-sua-ui
chu_de: ui/bo-kiem
trang_thai: de-xuat
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [app/**, modules/**, core/ui/**]
tags: [ui, kiem-tra, nhom]
test_giu: []
---
Luật hiện giờ: Agent sửa UI thì ở bước cuối chạy bộ kiểm UI trước khi bàn giao. Áp dụng cho cả nhóm, mọi họ agent. Bộ kiểm cụ thể và chỗ đặt (luật trong `AGENTS.md`, skill `photobooth-code`, 3 skill trong `.agents/skills/`) chờ nhóm bàn.
Vì sao: Cùng một bộ chuẩn với Gemini, người nghiệm thu thiết kế, để lỗi kỹ thuật bị chặn trước khi tới vòng chấm thẩm mỹ.
Lời gốc: "à tôi nếu chỉnh UI thì cũng cần có lời nhắc trong nhóm chạy bộ kiểm ở bước cuối cùng, ở mức độ cả nhóm nhé."
Đã thử, bỏ: …
