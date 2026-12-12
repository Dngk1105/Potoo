---
id: 20261212-2210-dung-stepbar-chi-bao-buoc
chu_de: ui
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [core/ui/step-bar.tsx, app/room/[id]/(call)/room-steps.tsx]
tags: [ui, stepbar]
test_giu: []
---
Luật hiện giờ: `RoomStepBar` trên lobby và booth chỉ báo bước (host `01 Tạo room`, member `01 Vào phòng`, rồi `02 Lobby`, `03 Chụp ảnh`, `04 Kết quả`). Không có nút, không khoá một chiều.
Thay đổi: nhánh `feat/ui-quan` đưa StepBar của Quân vào luồng room; bỏ `oneWay` khi dùng trong room.
Giữ nguyên: lobby, gallery, studio vẫn mở được qua `RoomHeader` bất cứ lúc nào.
Vì sao: luồng hiện giờ cho đi lại giữa lobby, gallery, studio; khoá bước sẽ chặn việc đó.
Lời gốc: "StepBar chỉ báo bước, KHÔNG khoá một chiều, không chặn quay lại lobby/gallery/studio." (chuyển lời từ session gốc, chưa phải nguyên văn của Dũng)
Đã thử, bỏ: không.
