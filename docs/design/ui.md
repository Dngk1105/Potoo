# Thiết kế giao diện và Design System

Gói 5 (`ui-shell`) chịu trách nhiệm hệ thống giao diện dùng chung cho toàn bộ ứng dụng Phô tô bút trên điện thoại và laptop. Tài liệu này ghi lại 5 quyết định thiết kế đã chốt, hệ thống semantic token, bảng ánh xạ component Figma → code và luật viết UI cho người làm cùng agent.

## 1. Năm quyết định thiết kế

**Vấn đề:** nhóm 5 người dùng gói Figma Education nên không có Code Connect; nhiều module cần dựng giao diện song song trên cùng một ngôn ngữ thị giác và bảo đảm thao tác thuận tiện trên mobile.

**Cách xử lý:** chốt 5 nguyên tắc dùng chung cho toàn repo.

| Hạng mục | Quyết định đã chốt | Lý do và ràng buộc |
|---|---|---|
| Thư viện component | `shadcn/ui` trên Tailwind CSS 4, `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority` và Radix UI primitives | Source component nằm trong `core/ui/` để dễ tuỳ biến, không đặt ở `components/ui/`. Các module ngoài chỉ import qua `core/ui/index.ts` theo luật `eslint-plugin-boundaries` |
| Luồng token | CSS variables cho light (`:root`) và dark (`.dark`) khai báo trong `app/globals.css`, ánh xạ sang Tailwind 4 qua `@theme inline` | Tên biến giữ chuẩn semantic để map 1-1 với Figma Variables khi đồng bộ thiết kế |
| Bảng ánh xạ Figma → code | Duy trì bảng ánh xạ trong mục 4 của file này | Thay thế Code Connect do giới hạn gói Figma Education |
| Nơi designer duyệt component | Trang `/dev/ui` trong `app/dev/` (dựng đầy đủ ở `K5-05`) | Chạy trực tiếp trong Next.js app với dữ liệu mock, không phải duy trì hạ tầng Storybook riêng |
| Luật viết UI cho AI | Chỉ dùng component từ `core/ui/`, cấm hardcode mã màu hex, mọi màu và bo góc đi qua semantic token, touch target tối thiểu `44×44 px` trên mobile | Giữ đồng nhất light/dark, giảm sai lệch khi nhiều người và agent viết UI song song |

## 2. Hệ thống token (Editorial Navy & Ice)

Ứng dụng sử dụng bảng màu Editorial Navy & Ice hỗ trợ đồng thời chế độ light (`:root`) và dark (`.dark`). Mọi token khai báo tại `app/globals.css` và map vào Tailwind 4 qua `@theme inline`.

### 2.1. Semantic color và radius token

| CSS variable | Tailwind utility | Light (`:root`) | Dark (`.dark`) | Vai trò |
|---|---|---|---|---|
| `--background` | `bg-background` | `#f7f9fc` | `#072030` | Nền trang chính |
| `--foreground` | `text-foreground` | `#0e3a53` | `#f4f8fb` | Chữ chính trên nền trang |
| `--card` | `bg-card` | `#ffffff` | `#0e3a53` | Nền thẻ, panel, bề mặt nổi |
| `--card-foreground` | `text-card-foreground` | `#0e3a53` | `#f4f8fb` | Chữ trên `card` |
| `--primary` | `bg-primary`, `text-primary` | `#0e3a53` | `#e6f0f7` | Hành động chính, CTA |
| `--primary-foreground` | `text-primary-foreground` | `#ffffff` | `#072030` | Chữ trên nền `primary` |
| `--secondary` | `bg-secondary` | `#e6f0f7` | `#154b6b` | Nút phụ, nền nhấn nhẹ |
| `--secondary-foreground` | `text-secondary-foreground` | `#0e3a53` | `#f4f8fb` | Chữ trên nền `secondary` |
| `--muted` | `bg-muted` | `#edf2f7` | `#123e59` | Bề mặt trung tính, tab bar, trạng thái vô hiệu |
| `--muted-foreground` | `text-muted-foreground` | `#52677a` | `#9fb8cc` | Chữ phụ, mô tả, placeholder |
| `--accent` | `bg-accent` | `#dcebf5` | `#1a587d` | Trạng thái hover, mục được chọn |
| `--accent-foreground` | `text-accent-foreground` | `#0e3a53` | `#ffffff` | Chữ trên nền `accent` |
| `--destructive` | `bg-destructive`, `text-destructive` | `#dc2626` | `#ef4444` | Hành động nguy hiểm, thông báo lỗi |
| `--destructive-foreground` | `text-destructive-foreground` | `#ffffff` | `#ffffff` | Chữ trên nền `destructive` |
| `--border` | `border-border` | `#d8e2ec` | `#1e5273` | Viền component, đường phân cách |
| `--ring` | `ring-ring` | `#0e3a53` | `#7cc4f8` | Viền focus cho bàn phím và a11y |
| `--radius` | `rounded-lg`, `rounded-md`, `rounded-sm`, `rounded-xl` | `0.75rem` (`12 px`) | `0.75rem` (`12 px`) | Bo góc gốc cho toàn hệ thống |

### 2.2. Typography token

Font chữ nạp qua `next/font/google` trong `app/layout.tsx`, hỗ trợ bộ ký tự `latin` và `vietnamese`, gắn CSS variable trên thẻ `<html>` và ánh xạ trong `@theme inline`.

| CSS variable | Tailwind utility | Font family | Vai trò |
|---|---|---|---|
| `--font-sans` | `font-sans` | `Inter` | Nội dung body, nhãn điều khiển, bảng biểu |
| `--font-display` | `font-display` | `Plus Jakarta Sans` | Tiêu đề trang, tiêu đề section, số countdown lớn |

## 3. Bộ component nền tảng trong `core/ui/`

Toàn bộ component nền tảng đặt trong `core/ui/` và export công khai duy nhất qua `core/ui/index.ts`. Thư mục `core/ui/` chỉ được phép import `core/contracts/` và thư viện ngoài.

| Nhóm | File | Export chính | Ghi chú sử dụng |
|---|---|---|---|
| Tiện ích | `core/ui/utils.ts` | `cn` | Gộp class từ `clsx` và `tailwind-merge` |
| Nút bấm | `core/ui/button.tsx` | `Button`, `buttonVariants` | Hỗ trợ `variant`: `default`, `secondary`, `outline`, `ghost`, `destructive`, `link`, `pill`; hỗ trợ `iconBadge` và `asChild` |
| Ô nhập liệu | `core/ui/input.tsx` | `Input` | Chiều cao tối thiểu `44 px` trên mobile (`min-h-11`), hỗ trợ trạng thái `aria-invalid` |
| Thẻ chứa | `core/ui/card.tsx` | `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter`, `cardVariants` | Hỗ trợ `variant`: `default`, `elevated`, `photoFrame` (viền trắng kiểu frame photobooth cho shot và strip) |
| Nhãn trạng thái | `core/ui/badge.tsx` | `Badge`, `badgeVariants` | Hỗ trợ `variant`: `default`, `secondary`, `outline`, `accent`, `destructive` |
| Hộp thoại | `core/ui/dialog.tsx` | `Dialog`, `DialogTrigger`, `DialogPortal`, `DialogOverlay`, `DialogContent`, `DialogHeader`, `DialogFooter`, `DialogTitle`, `DialogDescription`, `DialogClose` | Dùng `@radix-ui/react-dialog`, hỗ trợ đóng bằng phím `Esc` và trap focus |
| Thông báo nhanh | `core/ui/toast.tsx` | `ToastProvider`, `Toaster`, `ToastViewport`, `Toast`, `useToast`, `toast`, `toastVariants` | Provider + hook gọn nhẹ, tự động ẩn sau timeout mặc định `4000 ms`, hỗ trợ `default`, `accent`, `destructive` |
| Menu thả xuống | `core/ui/dropdown-menu.tsx` | `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent`, `DropdownMenuItem`, `DropdownMenuCheckboxItem`, `DropdownMenuRadioGroup`, `DropdownMenuRadioItem`, `DropdownMenuLabel`, `DropdownMenuSeparator`, `DropdownMenuShortcut`, `DropdownMenuGroup`, `DropdownMenuSub`, `DropdownMenuSubTrigger`, `DropdownMenuSubContent` | Dùng `@radix-ui/react-dropdown-menu`, hỗ trợ điều hướng bàn phím |
| Chuyển tab | `core/ui/tabs.tsx` | `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` | Dùng `@radix-ui/react-tabs`, hỗ trợ chuyển tab bằng phím mũi tên |
| Chủ đề sáng/tối | `core/ui/theme.tsx` | `ThemeProvider`, `ThemeToggle`, `useTheme`, `THEME_INIT_SCRIPT`, `THEME_STORAGE_KEY` | Gắn class `.dark` trên `<html>`, lưu `localStorage`, nạp script khởi tạo tránh flash và hydration mismatch |
| Khung điều hướng | `core/ui/app-shell.tsx` | `AppShell`, `DEFAULT_APP_SHELL_NAV_ITEMS`, `getUserInitials`, `isNavHrefActive` | Sticky header, thanh điều hướng desktop, mobile navigation drawer (`@radix-ui/react-dialog`), menu tài khoản avatar (`DropdownMenu`), footer có link `/privacy` |

## 4. Bảng ánh xạ component Figma → code

Bảng này là nguồn đối chiếu chuẩn giữa file Figma và code trong `core/ui/`. Khi designer thêm component hoặc variant mới trên Figma, Gói 5 cập nhật bảng này cùng commit với code.

| Component Figma | Component code (`core/ui`) | Variant / Property Figma | Prop tương ứng trong code |
|---|---|---|---|
| `Button` | `Button` | `Style`: Primary, Secondary, Outline, Ghost, Destructive, Link, Pill | `variant`: `"default" \| "secondary" \| "outline" \| "ghost" \| "destructive" \| "link" \| "pill"` |
| `Button` | `Button` | `Size`: Sm, Md, Lg, Icon | `size`: `"sm" \| "default" \| "lg" \| "icon"` |
| `Button / Pill` | `Button` | `Style=Pill` + `Leading Badge` | `variant="pill"` + `iconBadge={<Icon />}` |
| `Input` | `Input` | `State`: Default, Focus, Error, Disabled | `disabled`, `aria-invalid` |
| `Card` | `Card` | `Style`: Default, Elevated, Photo Frame | `variant`: `"default" \| "elevated" \| "photoFrame"` |
| `Badge` | `Badge` | `Style`: Primary, Secondary, Outline, Accent, Destructive | `variant`: `"default" \| "secondary" \| "outline" \| "accent" \| "destructive"` |
| `Modal / Dialog` | `Dialog` | `Open`, `Header`, `Footer` | `Dialog`, `DialogContent`, `DialogHeader`, `DialogFooter` |
| `Toast` | `Toast` / `useToast` | `Tone`: Neutral, Accent, Error | `variant`: `"default" \| "accent" \| "destructive"` |
| `Dropdown` | `DropdownMenu` | `Item`, `Destructive Item`, `Separator`, `Label` | `DropdownMenuItem` (`variant="default" \| "destructive"`), `DropdownMenuSeparator`, `DropdownMenuLabel` |
| `Tabs` | `Tabs` | `Active Tab`, `Panel` | `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` |
| `Theme Toggle` | `ThemeToggle` | `Mode`: Icon, With Label | `showLabel`: `false \| true` |
| `App Shell` | `AppShell` | `Auth`: Guest, Signed In; `Footer`: Shown, Hidden | `user`: `AppShellUser \| null`, `hideFooter`: `boolean`, `navItems` |

## 5. Luật viết UI cho người làm và AI

Mọi màn hình trong `app/` và `modules/` tuân thủ 6 luật sau:

1. Chỉ import component nền tảng từ `@/core/ui` (tức `core/ui/index.ts`). Không import sâu vào file nội bộ như `@/core/ui/button` và không tạo lại primitive cùng chức năng ở module khác.
2. Cấm hardcode mã màu hex (`#...`), `rgb(...)` hoặc `hsl(...)` trong component UI. Mọi màu sắc đi qua semantic token (`bg-background`, `text-foreground`, `bg-primary`, `border-border`, `text-muted-foreground`, `bg-destructive`).
3. Mọi bo góc dùng token radius từ `--radius` (`rounded-sm`, `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-full` cho pill hoặc avatar). Không dùng giá trị tuỳ ý như `rounded-[13px]` hoặc `text-[#0e3a53]`.
4. Mọi phần tử tương tác (`Button`, `Input`, `TabsTrigger`, nút đóng `Dialog`, mục `DropdownMenuItem`) bảo đảm touch target tối thiểu `44×44 px` trên mobile (`min-h-11` và tối thiểu `min-w-11` với nút icon); có thể thu gọn từ breakpoint `sm:` nếu cần cho mật độ desktop.
5. Tiêu đề chính dùng `font-display`; nội dung body giữ mặc định `font-sans`.
6. Kiểm tra đồng thời light mode và dark mode (`.dark` trên `<html>`) trước khi hoàn tất giao diện, bảo đảm độ tương phản chữ và viền focus (`ring-ring`) hiển thị rõ.
