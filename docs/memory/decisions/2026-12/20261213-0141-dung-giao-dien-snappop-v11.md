---
id: 20261213-0141-dung-giao-dien-snappop-v11
chu_de: ui/snappop-v11
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [app/globals.css, core/ui/**, docs/design/ui.md]
tags: [ui, theme]
test_giu: []
---
Luật hiện giờ: Giao diện theo bản handoff Gemini v11 (SnapPop): nền giấy kem, coral là màu brand, mint cho xác nhận/lưu/cứu hộ, crimson cho huỷ/xoá/lỗi, font Nunito, nút có gờ nhấn, không linh vật. thêm viewfinder camera theo theme, cuộn phim 1/4 → 4/4, countdown 3-2-1, strip in ra từ khe máy kèm TTL 3 mức, gợn sóng khi đổi theme, bố cục riêng cho 390, 1366, 1920, 2560px. FX vẫn 3 mức `lite`, `partial`, `full` như quyết định 20261213-0015-dung-fx-theo-theme; v11 chỉ có 2 mức thì `lite` của v11 ứng với `lite`.
Thay đổi: Thay hệ token "album hình dán" trong `docs/design/ui.md` §2 bằng token SnapPop; làm trên nhánh `feat/ui-snappop`.
Giữ nguyên: Luồng 20 màn, thời gian các stage, chuỗi i18n, 3 mức FX.
Vì sao: Dũng chọn theo bản thiết kế v11 đã chốt với Gemini, giữ 3 mức FX đã duyệt.
Lời gốc: "Theo v11 nhé, giữ 3 mức FX, làm tại nhánh ui-snappop"
Đã thử, bỏ: Lite Mode 2 mức (`full`, `lite`) của v11.
