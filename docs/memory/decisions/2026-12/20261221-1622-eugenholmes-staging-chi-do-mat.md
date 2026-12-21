---
id: 20261221-1622-eugenholmes-staging-chi-do-mat
chu_de: hieu-nang/pham-vi-effect
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: eugenholmes
ap_dung: [modules/effects/**, core/adapters/performance.ts]
tags: []
test_giu: []
---
Luật hiện giờ: `face_detect_ms` đo thời gian dò mặt; chưa có phép đo đáng tin cho toàn bộ effect frame.
Thay đổi: Trong đợt staging, ghi `face_detect_ms`; chưa thu `effect_frame_ms`.
Giữ nguyên: Các số đo hiệu năng khác không đổi phạm vi.
Vì sao: Người làm chọn chỉ đo bước dò mặt cho đợt staging.
Lời gốc: "Chỉ dò mặt (Đề xuất)"
Đã thử, bỏ: Chưa chốt cách đo toàn bộ effect frame.
