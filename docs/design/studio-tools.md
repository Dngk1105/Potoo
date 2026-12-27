# Studio: hướng mở rộng

Trạng thái: đề xuất. Dũng chọn hướng ngày 13/12/2026, chưa code, chờ nhóm bàn.

## Vấn đề

Studio có hai tab cố định (`Chữ, sticker` và tab ảnh hoặc khung), viết thẳng trong `StripEditor`. Thêm công cụ mới
phải sửa `StripEditor`, `room-studio.tsx` và `saved-strip-studio.tsx` cùng lúc.

## Hướng đề xuất: registry công cụ

Mỗi công cụ là một module nhỏ, tự khai:

| Phần | Việc |
|---|---|
| `id`, nhãn, icon | Tab trong thanh công cụ |
| `panel(editor)` | Nội dung tab |
| Thao tác trên `StripDoc` | Hàm thuần trong `logic/`, có test; mọi công cụ dùng chung undo |
| `availableIn` | `room`, `personal` hoặc cả hai |

Theme góp thêm sticker, font, khung cho công cụ qua manifest, như đang làm với `stickers`.

## Công cụ ứng viên

1. Undo, redo cho mọi thao tác.
2. Vẽ tay.
3. Lớp: đưa sticker lên, xuống.
4. Cắt, xoay ảnh trong slot.
5. Sticker động theo theme (chỉ hiện trên màn hình, như FX).

## Cần nhóm chốt

1. Undo lưu trong bộ nhớ hay theo `StripDoc` đã lưu.
2. Chuyển hai tab hiện có sang registry trong cùng một PR, hay tách.
