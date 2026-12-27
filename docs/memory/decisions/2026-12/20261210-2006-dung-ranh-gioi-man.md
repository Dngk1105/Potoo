---
id: 20261210-2006-dung-ranh-gioi-man
chu_de: kien-truc/ranh-gioi
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [modules/booth/**, modules/studio/**, modules/gallery/**, modules/effects/**]
tags: [kien-truc, dinh-vi]
test_giu: []
---
Luật hiện giờ: photobooth chụp, studio chỉnh, gallery giữ, effect lo hình trực tiếp. Ba màn trao đổi qua cấu trúc dữ liệu strip, frame, slot, round, shot; chỉ đổi sang PNG khi UI cần hiển thị.
Vì sao: Mỗi phần phát triển riêng, nói chuyện qua một cấu trúc chung.
Lời gốc: "galllery, studio, photobooth sẽ lưu trữ và nói chuyện với nhau thông qua các cấu trúc dữ liệu này. Nếu UI cần hiển thị ảnh thì sẽ có công cụ để conver sang png." (proposals/user-words.md, mục 3)
