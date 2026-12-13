---
id: 20261213-2303-dung-giao-dien-snappop-v12
trang_thai: hieu-luc
nguoi_chot: Dũng
de_len: 20261213-0141-dung-giao-dien-snappop-v11
nhan: doi-y
---
Luật hiện giờ: Giao diện theo wireframe Gemini V12 "Bùng Cháy" (`photobooth_ui_redesign_v12.html`, nguồn sự thật số 1) và `V12_PARITY_SPEC.md`: nền giấy kem, coral là màu brand, mint cho xác nhận/lưu/cứu hộ, crimson cho huỷ/xoá/lỗi, font Nunito, nút có gờ nhấn, không linh vật. Đủ 20 màn và 10 lớp FX như spec. Mỗi màn khớp theo đúng 4 mốc wireframe: điện thoại 390px, laptop 15.6" (1366×768, Booth không cuộn dọc), màn 24" (1920, sân khấu 1440px), màn 27" (2560, sân khấu 1680px). Vùng chạm nút trên điện thoại ít nhất 44px; nút nào wireframe vẽ nhỏ hơn (ví dụ `Xoá` 28px trên `Frame của tôi`) thì giữ hình 28px, mở rộng vùng chạm lên 44px. FX vẫn 3 mức `lite`, `partial`, `full`.
Thay đổi: Chuẩn từ v11 lên V12; thêm 10 lớp FX (vệt hạt theo chuột, spotlight, tilt 3D, hover phần tử phụ, touch ripple, stagger...) và soát từng màn theo 4 mốc viewport của wireframe.
Giữ nguyên: Luồng 20 màn, thời gian các stage, chuỗi i18n, logic nghiệp vụ/WebRTC/API, 3 mức FX, TTL chỉ ở Gallery.
Vì sao: Bản v11 trên repo lệch wireframe (thiếu 6 lớp FX, 13 sai lệch bố cục); Dũng yêu cầu tái hiện đúng V12 và để ý wireframe đang nói đến cỡ màn nào.
Lời gốc: "tái hiện 100% chính xác wireframe V12 vào codebase thật"; "duyệt Q1, Q2 thì để í wireframe đang nói đến giao diện nào nhé (15.6, 24, 27, mobile)"
Đã thử, bỏ: Vá màu lên cấu trúc UI cũ (v11), soát bằng test tự động mà không soi ảnh.
