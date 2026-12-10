---
name: photobooth-code
description: >
  Cách viết code qua lint ngay lần đầu cho repo Phô tô bút: ternary, độ phức tạp, effect React, màu Tailwind,
  tầng import, test. Nạp TRƯỚC khi viết hoặc sửa bất kỳ file .ts, .tsx, .mjs, .css hay migration SQL nào trong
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

## Trước khi viết

- Next.js bản này khác bản quen: đọc phần liên quan trong `node_modules/next/dist/docs/`.
- Tìm hàm, component có sẵn trong `core/ui`, `modules/room`, `modules/strip` trước khi viết mới.
- Route API: kiểm đăng nhập và quyền như route bên cạnh; không tin `userId` hay vai trò do máy người dùng gửi lên.
- Migration: file mới, không sửa file đã commit; bảng mới phải có RLS và test RLS. Sau đó `npm run gen:types`.
- Comment tiếng Anh, chỉ ghi lý do.

## Test

- Hàm trong `logic/` và mỗi lỗi vừa sửa đều có test.
- Test kiểm kết quả, không kiểm cách làm bên trong. Không chờ bằng thời gian cố định: dùng fake timer, hoặc `expect.poll` trong Playwright.
