---
name: photobooth-code
description: >
  Cách viết code qua lint ngay lần đầu cho repo Phô tô bút: ternary, độ phức tạp, effect React, màu Tailwind,
  tầng import, viết giao diện, test. Nạp TRƯỚC khi viết hoặc sửa bất kỳ file .ts, .tsx, .mjs, .css hay migration SQL nào trong
  repo này. Không dùng cho việc chỉ sửa docs.
---

# Viết code Phô tô bút

Mục tiêu: 0 lỗi và 0 cảnh báo lint mới ở file mình sửa.

## Vòng làm

1. Sửa một nhóm file nhỏ.
2. Chạy `npx eslint --max-warnings=0 <file vừa sửa>`. Sửa hết rồi mới sang nhóm khác.
3. Hết việc: `npm run check`, rồi commit.

File cũ còn cảnh báo từ trước thì không cần dọn, chỉ không thêm cảnh báo mới.

**Không lách luật:** không `eslint-disable`, không `--suppress-all` hay tự sửa số trong `eslint-suppressions.json`, không
`any`, không `@ts-ignore`, không `.skip` test, không `--no-verify`. Lỗi cũ sửa xong thì chạy `npx eslint --prune-suppressions`.
Luật sai thật thì ghi lý do cho người làm quyết.

## Theo loại code

Đọc đúng một file trước khi viết loại code đó. Mỗi file có hợp đồng bắt buộc, file mẫu thật và mục "đừng làm".

| Viết | Đọc |
|---|---|
| Route API | `references/api.md` |
| Hàm trong `logic/` | `references/logic.md` |
| Component, màn hình | `references/ui.md` |
| Migration, RLS | `references/migration.md` |

## Lỗi hay gặp, viết thế này

### Ternary lồng nhau (`sonarjs/no-nested-conditional`)

Lỗi nhiều nhất repo. Ternary chỉ một tầng; từ ba nhánh trở lên thì dùng hàm có `return` sớm hoặc bảng tra.

```ts
// Sai
const status = code === "FULL" ? 409 : code === "LIMIT" ? 429 : 500;
// Đúng
const STATUS: Record<string, number> = { FULL: 409, LIMIT: 429 };
const status = STATUS[code] ?? 500;
```

Trong JSX: tách thành component nhỏ, mỗi nhánh một `return`.

### Hàm quá rối (`sonarjs/cognitive-complexity`, trần 15)

- Điều kiện sai thì `return` sớm, không bọc `if` trong `if`.
- Luật nghiệp vụ là hàm thuần trong `logic/`, có test. Component chỉ gọi và vẽ.
- Component dài: tách theo phần màn hình, không gom vào một file như `room-lobby-flow.tsx`.
- Hàm lồng quá 4 tầng: đưa hàm trong ra ngoài (`sonarjs/no-nested-functions`).

### Effect thừa (`react-you-might-not-need-an-effect`)

| Muốn | Đừng | Làm |
|---|---|---|
| Giá trị suy ra từ props, state | `useEffect` + `setState` | Tính thẳng lúc render |
| Phản ứng khi user bấm | state cờ rồi effect nghe cờ | Làm luôn trong event handler |
| Đặt lại state khi đổi id | effect `setState` | `key={id}` |
| Nghe store, media query | effect subscribe | `useSyncExternalStore` |
| Báo dữ liệu lên cha | effect gọi callback | Đưa state lên cha |

Effect chỉ để nối với bên ngoài: LiveKit, camera, timer, DOM. Luôn trả hàm dọn. `cacheComponents` đang bật: chuyển trang là effect
bị dọn rồi chạy lại.

### Các lỗi khác

| Luật | Cách viết |
|---|---|
| `no-nested-assignment` | Gán ở dòng riêng, không gán trong điều kiện |
| `super-linear-regex` | Tránh `.*`, `.+` nối nhau; ưu tiên `split`, `startsWith`, `URL` |
| `no-unused-vars` | Xoá biến và import thừa |
| `no-parameter-reassignment` | Tạo `const` mới |
| `no-img-element` | Dùng `next/image` như màn đang có |
| `void-use`, promise bỏ rơi | `await` và xử lý lỗi |

## Tầng import

`app` → màn hình (`lobby`, `booth`, `gallery`, `studio`) → năng lực (`room`, `theme`, `effects`, `group-slot`) → `strip` → `core`.

- Chỉ import module khác qua `index.ts`.
- Hai màn hình không import nhau, hai năng lực cũng vậy. Hai bên cùng cần thì ghép ở `app/`, hoặc đưa xuống `strip` hay `core`.

## Màu và class Tailwind

Bảng màu mặc định đã xoá: `bg-red-500`, `text-white` đều sai. Chỉ dùng token ở `app/globals.css` (`bg-primary`,
`text-muted-foreground`, `border-border`...). Tìm class đã có trong màn gần giống trước khi viết class mới.

## Thứ tự trong file `.tsx`

Viết theo thứ tự: import → type của props → hằng số → component (state → hook khác → effect → hàm xử lý → JSX) → component con
và hàm phụ. Import tự sắp bằng `eslint --fix` (`perfectionist/sort-imports`), không sắp tay.

## Viết giao diện

Luật lấy từ chuẩn HTML, WCAG và Vercel Web Interface Guidelines. Dấu (máy): ESLint hoặc e2e tự bắt.

**Ghép component**

1. Không đặt `<button>`, `<Link>`, `<a>`, `<input>` trong một `<button>` hoặc `<Link>`. (máy)
2. Trước khi bọc component bằng nút hoặc link: mở file của nó, xem mọi trạng thái (đang tải, lỗi, rỗng). Trạng thái lỗi hay có
   nút "Thử lại". Bên trong có nút thì phủ nút lên trên như `StripOpener` trong `modules/gallery/ui/strip-thumbnail.tsx`.
3. Thêm nút hoặc link vào component dùng chung: grep mọi nơi đang dùng nó, xem có nơi nào đã bọc bằng nút.
4. Một `Button` trông như link: `<Button asChild><Link/></Button>`, không lồng hai cái.
5. Bấm để làm việc thì `<button>`, để sang trang thì `<Link>`. Không `onClick` trên `<div>`, `<span>`. (máy)

**Trạng thái**

6. Màn có tải dữ liệu phải vẽ đủ bốn trạng thái: đang tải, lỗi (có nút thử lại), rỗng (`EmptyState`), có dữ liệu.
7. Thêm hoặc sửa một trạng thái: thêm test vào `e2e/states.spec.ts`, giả API bằng `page.route`.
8. Nút đang gửi thì `disabled`, để bấm hai lần không gửi hai lần.

**Hydration**

9. Lần vẽ đầu ở trình duyệt phải giống server: lúc render không đọc `window`, `localStorage`, `navigator`, `Date.now()`,
   `Math.random()`. Cần thì `useSyncExternalStore` với giá trị riêng cho server.
10. `suppressHydrationWarning` chỉ có ở `<html>` trong `app/layout.tsx`, không thêm chỗ khác.

**Ai cũng dùng được**

11. Nút chỉ có hình: `aria-label` cho nút, `aria-hidden="true"` cho hình. Ô nhập: có `<label>` hoặc `aria-label`. (máy)
12. Không `outline-none` nếu không có `focus-visible:ring-*` thay thế.
13. Chữ báo tự đổi (đang tải, lỗi, đã lưu): đặt trong vùng `role="status"` hoặc `aria-live="polite"`.
14. Chuyển động lặp mãi: thêm `motion-reduce:animate-none`.

## Chữ trong giao diện

1. Mọi câu người dùng đọc nằm trong `core/i18n/messages/<namespace>.json`. Component dùng `useTranslations`; server component async dùng `getTranslations`; hàm thuần, zod schema, server action dùng `translate` từ `core/i18n/translate.ts`. (máy: lint bắt chuỗi có dấu tiếng Việt trong code)
2. Key đặt theo màn hình (`lobby.frameMismatch.hostHint`), không đặt theo nội dung câu. Biến dùng `{name}`, không ghép chuỗi.
3. Đổi chữ: chỉ sửa file JSON. Test Vitest (`renderWithIntl`, `tr()`) và Playwright (`t()` từ `e2e/vi.ts`) đọc cùng file nên không phải sửa.
4. Đổi tên `data-slot`, `aria-label` hoặc vai trò (role) của một phần tử: tìm trong `e2e/` rồi sửa cùng lúc. `npm run check:selectors` bắt `data-slot` bị mất. (máy)
5. Chữ không dấu như "Gallery", "Studio" lint không bắt được; tự để ý.

## Trước khi viết

- Next.js bản này khác bản quen: đọc phần liên quan trong `node_modules/next/dist/docs/`.
- Tìm hàm, component có sẵn trong `core/ui`, `modules/room`, `modules/strip` trước khi viết mới.
- Route API: kiểm đăng nhập và quyền như route bên cạnh; không tin `userId` hay vai trò do máy người dùng gửi lên.
- Migration: file mới, không sửa file đã commit; bảng mới phải có RLS và test RLS. Sau đó `npm run gen:types`.
- Comment tiếng Anh, chỉ ghi lý do.

## Test

- Hàm trong `logic/` và mỗi lỗi vừa sửa đều có test.
- Test kiểm kết quả, không kiểm cách làm bên trong. Không chờ bằng thời gian cố định: dùng fake timer, hoặc `expect.poll` trong Playwright.
- Test không viết câu tiếng Việt trực tiếp: lấy từ messages (xem "Chữ trong giao diện"). Đổi chữ, `data-slot` hay `aria-label` thì sửa `e2e/` trong cùng thay đổi.
- Test e2e lấy `test` từ `e2e/helpers.ts`: test tự đỏ khi trang có lỗi console, lỗi JS hoặc lỗi axe. Đỏ thì sửa trang, không thêm vào
  danh sách bỏ qua trong `e2e/page-health.ts`. Muốn kiểm một trạng thái giữa chừng: `expectAccessible(page)`.
