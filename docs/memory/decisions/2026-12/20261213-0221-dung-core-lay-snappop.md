---
id: 20261213-0221-dung-core-lay-snappop
trang_thai: hieu-luc
nguoi_chot: Dũng
de_len: 20261212-2212-dung-hai-nhanh-ui
nhan: doi-y
---
Luật hiện giờ: `feat/photobooth-core` lấy giao diện SnapPop (gộp `feat/ui-snappop` vào) và là bản demo chờ merge vào `dev`. `feat/ui-quan` vẫn là nhánh UI riêng để so sánh, chạy cùng luồng.
Thay đổi: Trước đây core giữ UI cũ, SnapPop nằm riêng ở `feat/ui-snappop`.
Giữ nguyên: Luồng, logic, route, thời gian, chuỗi i18n giống nhau ở core và `feat/ui-quan`. Sửa logic làm ở core hoặc `dev`, rồi merge sang `feat/ui-quan`. StepBar của `feat/ui-quan` chỉ báo bước, không khoá.
Vì sao: Dũng muốn core là bản demo hoàn chỉnh có giao diện SnapPop v11 trước khi lên `dev`.
Lời gốc: "gộp ui-snappop vào core nhé, nó là cái demo cho core đề chờ merge vào dev."; "Thay, core lấy SnapPop, ui-quan giữ riêng"
Đã thử, bỏ: Giữ core với UI cũ và SnapPop ở nhánh riêng.
