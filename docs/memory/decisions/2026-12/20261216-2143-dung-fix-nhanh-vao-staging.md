---
id: 20261216-2143-dung-fix-nhanh-vao-staging
chu_de: nhanh/fix-vao-staging
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [docs/design/environments.md]
tags: []
test_giu: []
---
Luật hiện giờ: Được tạo nhánh `fix/*` từ `staging` và mở PR thẳng vào `staging`, để vá lỗi chỉ xảy ra trên staging. PR này chạy đủ CI. Vá xong thì merge `staging` ngược về `dev`.
Thay đổi: Trước đây docs chỉ ghi `staging` nhận PR từ `dev`, câu "vá lỗi trên `staging`" chưa nói rõ được mở nhánh từ `staging`.
Giữ nguyên: Cấm push thẳng `staging`. `feat/*` vẫn rẽ từ `dev`.
Vì sao: Môi trường chạy của `dev` (local) và `staging` (Vercel, Supabase cloud, LiveKit cloud) khác nhau; có lỗi chỉ phát sinh trên staging.
Lời gốc: "fix/* vào staging cho phép nhé. Vì môi trường thực thi của dev và staging là khác nhau. Có những lỗi chỉ phát sinh trên staging thôi."
Đã thử, bỏ: không có.
