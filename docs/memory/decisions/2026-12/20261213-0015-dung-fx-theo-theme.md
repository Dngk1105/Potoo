---
id: 20261213-0015-dung-fx-theo-theme
chu_de: ui/fx-theme
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [modules/theme/**, core/fx/**, app/globals.css]
tags: [ui, fx, theme]
test_giu: []
---
Luật hiện giờ: Hiệu ứng (FX) chỉ vẽ trên giao diện, không ghi vào ảnh strip. Có 3 mức, mỗi máy tự chọn: `lite`, `partial`, `full`. Một nút cạnh nút sáng/tối, mỗi lần bấm chuyển lite → partial → full → lite. Mặc định `full`. Máy bật `prefers-reduced-motion: reduce` mà người dùng chưa bấm nút thì bắt đầu ở `lite`; lựa chọn đã lưu luôn thắng. `lite`: chỉ đổi trạng thái, không hạt. `partial`: burst nhỏ, countdown, flash, FX của accessory và filter; không có nền trời trôi. `full`: tất cả. Hiệu ứng nhỏ (burst khi bấm) vẽ bằng DOM/CSS; hiệu ứng nhiều hạt (nền trời trôi, FX accessory) vẽ trên OffscreenCanvas trong một worker FX dùng chung. Theme của phòng khai FX trong `manifest.fx` (manifest v2) và màu riêng cho sáng và tối; code vẫn đọc manifest v1. Theme áp trong phòng và cả studio cá nhân, nên strip lưu `theme_id`. Theme không ghi đè được nhóm màu `ready*` và `destructive*`. Theme cũ đã đặt `foreground`, `muted-foreground` nên hai màu này vẫn cho ghi đè, chỉ cần qua kiểm tương phản.
Thay đổi: Thêm manifest v2, `core/fx`, nút mức FX, cột `strips.theme_id`, migration đưa 4 theme của handoff Gemini v10 lên v2.
Giữ nguyên: Luồng, thời gian các stage, chuỗi i18n. Accessory và filter vẫn vẽ vào ảnh như cũ; chỉ FX đi kèm thì không.
Vì sao: Dũng muốn UI, animation, hiệu ứng đổi theo theme của phòng, và accessory, filter cũng tạo được hiệu ứng. Ba mức giúp máy yếu không giật và người cần thì tắt được (WCAG 2.2.2, 2.3.3).
Lời gốc: "Tôi cần có sự đa dạng và hiệu ứng, UI, animation, effects,... nói chung tất tần tật mọi thứ  có thể thay đổi theo theme mà phòng sử dụng, accessory cũng có khả năng tạo hiệu ứng, filter cũng vậy"; "Phụ thuộc mức độ, lite->partial->full, không tạo ba nút nhé, click nút lite thì ra partial và click lần nữa ra full rồi ấn tiếp quay vòng về lite"
Đã thử, bỏ: Vẽ mọi FX qua worker (phải viết lại burst DOM). Theme ép một chế độ sáng/tối. Ghi FX vào ảnh.
