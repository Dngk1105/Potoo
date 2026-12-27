---
id: 20261212-2212-dung-hai-nhanh-ui
chu_de: ui/nhanh-giao-dien
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [app/globals.css, core/ui/step-bar.tsx, docs/design/ui.md]
tags: [ui, nhanh]
test_giu: []
---
Luật hiện giờ: luồng nằm ở `feat/photobooth-core`, nhánh này giữ UI hiện tại và merge vào `dev`. Giao diện tách hai nhánh từ đó: `feat/ui-snappop` (reskin SnapPop, particle burst đúng như handoff, kể cả lúc chụp) và `feat/ui-quan` (UI của Quân: StepBar trên cùng, lobby 3 cột). Mỗi nhánh UI tự sửa `docs/design/ui.md` của nó.
Thay đổi: trước đây chỉ có một bộ UI trên `feat/photobooth-core`.
Giữ nguyên: luồng, logic, route, thời gian, chuỗi i18n giống nhau ở cả hai nhánh UI. Sửa logic làm ở `feat/photobooth-core` hoặc `dev`, rồi merge `dev` vào hai nhánh UI. StepBar ở `feat/ui-quan` chỉ báo bước, không khoá một chiều, không chặn quay lại lobby, gallery, studio.
Vì sao: bản SnapPop trái `docs/design/ui.md` (font, xoay); giữ hai bản để nhóm so sánh trên cùng một luồng.
Lời gốc: "Có thể nghĩ đến chuyện tách thành hai nhánh UI, nhánh này sẽ thực hiện merge vào dev." "Nhánh của quân sẽ giữ UI của quân (giao diện 3 khối, thanh progess bên trên,...), nhưng được áp cho luồng ta đã thiết kế." StepBar: "Chỉ báo bước, không khoá".
Đã thử, bỏ: StepBar khoá một chiều như bản gốc của Quân (trái luồng nhiều session).
