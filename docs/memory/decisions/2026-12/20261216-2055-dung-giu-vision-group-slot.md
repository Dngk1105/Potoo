---
id: 20261216-2055-dung-giu-vision-group-slot
chu_de: kien-truc/vision-ngoai-le
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [modules/group-slot/AGENTS.md, docs/architecture.md]
tags: []
test_giu: []
---
Luật hiện giờ: `modules/group-slot/vision/` là ngoại lệ có chủ đích của khuôn 4 tầng (`logic/`, `data/`, `state/`, `ui/`), dành cho pipeline MediaPipe chạy trong Web Worker.
Thay đổi: Ghi ngoại lệ vào `docs/architecture.md` và `modules/group-slot/AGENTS.md`.
Giữ nguyên: Không chuyển `vision/` vào `logic/`.
Vì sao: Code worker và MediaPipe khác loại với hàm thuần trong `logic/`.
Lời gốc: "Giữ nguyên làm ngoại lệ có chủ đích cho pipeline MediaPipe / Web Worker, ghi rõ vào `docs/architecture.md` và `modules/group-slot/AGENTS.md` (không chuyển vào `logic/`)."
Đã thử, bỏ: Chuyển `vision/` vào `logic/`.
