---
id: 20261213-2258-dung-fx-phu-kien-2-diem
trang_thai: hieu-luc
nguoi_chot: Dũng
de_len: 20261213-0015-dung-fx-theo-theme
nhan: doi-y
---
Luật hiện giờ: Hiệu ứng (FX) chỉ vẽ trên giao diện, không ghi vào ảnh strip. Có 3 mức, mỗi máy tự chọn: `lite`, `partial`, `full`, một nút xoay vòng lite → partial → full, mặc định `full`, máy bật `prefers-reduced-motion` mà chưa bấm thì bắt đầu ở `lite`. Chọn accessory hoặc filter không còn mưa rơi 36 hạt (`SHOWER = 36` trong `use-item-fx.ts`) mà dùng phản hồi 2 điểm, chỉ animate `transform` và `opacity`. Đeo accessory: chip nảy `pbChipOn` 260ms sang nền Mint, 6–8 micro-sparkle quanh chip (bán kính 30–48px, tự dọn 380ms); camera của chính user lóe viền Mint `pbRimTing` 340ms và 4 sao ở 2 góc trên `pbCamStar` 380ms. Tháo accessory: chỉ `pbChipOff` 180ms, không hạt, không "ting!". Đổi filter: `pbChipOn` và vệt `pbLensGleam` 280–300ms lướt qua camera của chính user, không hạt. `full`: đủ cả. `partial`: chip nảy và Lens Gleam, tắt micro-sparkle và sao. `lite`: đổi màu và áp filter tức thì, không animation.
Thay đổi: Bỏ mưa rơi 36 hạt khi chọn accessory/filter; thay bằng micro-sparkle quanh chip và "ting!"/Lens Gleam trên camera.
Giữ nguyên: 3 mức FX, nền trời theo theme, `manifest.fx`, màu sáng/tối riêng theo theme, không ghi đè `ready*` và `destructive*`.
Vì sao: Mưa rơi khắp màn bị chê "phèn" và không có trong wireframe V12; phản hồi 2 điểm cho biết rõ đeo vào hay tháo ra.
Lời gốc: "Thay vì bỏ trống hoàn toàn sau khi xóa mưa rơi 36 hạt (SHOWER = 36), hãy triển khai đúng cặp phản hồi định vị 2 điểm (100% compositor-only transform/opacity)"; "ghi rõ chuyển từ mưa rơi 36 hạt sang cơ chế phản hồi 2 điểm (micro-sparkle quanh chip + "ting!" / Lens Gleam trên camera)."
Đã thử, bỏ: Mưa rơi 36 hạt khắp màn hình (`SHOWER = 36`).
