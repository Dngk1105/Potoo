---
id: 20261213-0015-dung-tin-fx-livekit
chu_de: contracts/tin-fx
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [core/contracts/**, core/adapters/**, modules/effects/**]
tags: [livekit, fx, contracts]
test_giu: []
---
Luật hiện giờ: Chọn accessory hoặc filter có FX thì máy người chọn gửi tin `FX` qua LiveKit (`RoomEventPayloads["FX"]` trong `core/contracts`), gửi kiểu lossy, mỗi người tối đa 2 tin mỗi giây. Tin chỉ mang tên item, không mang hình. Máy nhận tự vẽ theo mức FX của chính nó; máy đang `lite` bỏ qua tin.
Thay đổi: Thêm loại tin `FX` vào `core/contracts` và bộ mã hoá ở `core/adapters/real/room-packet.ts`; `RoomBus.send` nhận thêm tuỳ chọn `lossy`.
Giữ nguyên: Các tin khác vẫn gửi kiểu reliable.
Vì sao: Ai trong phòng cũng thấy hiệu ứng của người khác mà không phải gửi hình hay video thêm. Tin mất cũng không sao vì chỉ là trang trí.
Lời gốc: "Gửi một bản dữ liệu ngắn để thông báo có bật, máy người khác render lại hoặc có worker xử lí."; "Trước khi gôp dev thì mặc định sẽ có người khác gộp rồi, nên làm thế nào để người đó nhìn thấy quyết định này nhé"
Đã thử, bỏ: Chỉ máy người đeo thấy FX.
