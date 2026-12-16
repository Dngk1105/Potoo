---
id: 20261216-2157-dung-giu-api-khoa-dieu-huong-khong-dung
chu_de: ui/khoa-dieu-huong
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [core/ui/app-shell.tsx]
tags: []
test_giu: []
---
Luật hiện giờ: Giữ API khoá điều hướng trong `core/ui/app-shell.tsx` (`RoomNavigationLockContext`, `useRoomNavigationLock`, `RoomNavigationUnlock`), đánh dấu `@public`, không màn nào bật khoá.
Thay đổi: Khôi phục 3 export đã bị `knip --fix` xoá.
Giữ nguyên: Điều hướng không bị khoá; `lockConfig` luôn `null`.
Vì sao: API này do nhánh `feat/ui-quan` viết, ghi trong `docs/modules/ui-shell/README.md`.
Lời gốc: "Khoá điều hướng hình như cho ui-quan. giữ cũng dược, cho phép nhé." ; "khôi phục lại tức là khoá điều hướng lại rồi à, cứ để không dùng thôi"
Đã thử, bỏ: Xoá hẳn code khoá.
