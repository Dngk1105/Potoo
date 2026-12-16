# Component giao diện

Mẫu nhỏ: `modules/booth/ui/again-controls.tsx`, test `modules/booth/ui/again-controls.test.tsx`.
Mẫu đủ bốn trạng thái: `modules/gallery/ui/strip-gallery.tsx`. Mẫu bọc nút đúng: `modules/gallery/ui/strip-thumbnail.tsx`.

## Hợp đồng

1. Lấy component từ `@/core/ui` (`Button`, `EmptyState`, `toast`...) trước khi viết mới.
2. Chữ lấy từ `core/i18n/messages/*.json` qua `useTranslations`; không viết câu tiếng Việt trong code.
3. Màu và class chỉ dùng token trong `app/globals.css`.
4. Màn tải dữ liệu vẽ đủ: đang tải, lỗi có nút thử lại, rỗng (`EmptyState`), có dữ liệu.
5. Luật nghiệp vụ gọi từ `logic/`, component chỉ vẽ và gọi handler.
6. Giữ nguyên `data-slot`, `aria-label`, role đang có; đổi thì sửa `e2e/` cùng lúc.
7. Test Vitest dùng `renderWithIntl`; trạng thái mới thêm vào `e2e/states.spec.ts`.

## Đừng làm

- Lồng nút trong nút hoặc link; `onClick` trên `div`.
- `useEffect` để tính giá trị suy ra từ props.
- Đổi bố cục mà không chạy `npm run screens` để so ảnh trước/sau.
