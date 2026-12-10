# Thiết kế giao diện và Design System

Gói 5 (`ui-shell`) chịu trách nhiệm hệ thống giao diện dùng chung cho toàn bộ ứng dụng Phô tô bút trên điện thoại và laptop. Tài liệu này ghi lại 5 quyết định thiết kế đã chốt, hệ thống semantic token Minimal Monochrome (Trắng – Đen – Xám), bảng ánh xạ component Figma → code và luật viết UI cho người làm cùng agent.

## 1. Năm quyết định thiết kế

**Vấn đề:** nhóm 5 người dùng gói Figma Education nên không có Code Connect; nhiều module cần dựng giao diện song song trên cùng một ngôn ngữ thị giác gọn gàng, dễ mở rộng và bảo đảm thao tác thuận tiện trên mobile.

**Cách xử lý:** chốt 5 nguyên tắc dùng chung cho toàn repo.

| Hạng mục | Quyết định đã chốt | Lý do và ràng buộc |
|---|---|---|
| Thư viện component | `shadcn/ui` trên Tailwind CSS 4, `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority` và Radix UI primitives | Source component nằm trong `core/ui/` để dễ tuỳ biến, không đặt ở `components/ui/`. Các module ngoài chỉ import qua `core/ui/index.ts` theo luật `eslint-plugin-boundaries` |
| Luồng token | CSS variables cho light (`:root`) và dark (`.dark`) khai báo trong `app/globals.css`, ánh xạ sang Tailwind 4 qua `@theme inline` | Tên biến giữ chuẩn semantic để map 1-1 với Figma Variables khi đồng bộ thiết kế |
| Bảng ánh xạ Figma → code | Duy trì bảng ánh xạ trong mục 4 của file này | Thay thế Code Connect do giới hạn gói Figma Education |
| Nơi designer duyệt component | Trang `/dev/ui` trong `app/dev/` | Chạy trực tiếp trong Next.js app với dữ liệu mock, không phải duy trì hạ tầng Storybook riêng |
| Luật viết UI cho AI | Chỉ dùng component từ `core/ui/`, cấm hardcode mã màu hex, mọi màu và bo góc đi qua semantic token, touch target tối thiểu `44×44 px` trên mobile | Giữ đồng nhất light/dark, giảm sai lệch khi nhiều người và agent viết UI song song |

## 2. Hệ thống token (Minimal Monochrome)

Ứng dụng sử dụng bảng màu Minimal Monochrome (Trắng – Đen – Xám) phẳng, tối giản, hỗ trợ đồng thời chế độ light (`:root`) và dark (`.dark`). Mọi token khai báo tại `app/globals.css` và ánh xạ vào Tailwind 4 qua `@theme inline`.

### 2.1. Semantic color và radius token

| CSS variable | Tailwind utility | Light (`:root`) | Dark (`.dark`) | Vai trò |
|---|---|---|---|---|
| `--background` | `bg-background` | `#ffffff` | `#09090b` | Nền trang chính |
| `--foreground` | `text-foreground` | `#111111` | `#fafafa` | Chữ chính |
| `--card` | `bg-card` | `#ffffff` | `#18181b` | Nền thẻ, panel, hộp thoại |
| `--card-foreground` | `text-card-foreground` | `#111111` | `#fafafa` | Chữ trên `card` |
| `--primary` | `bg-primary`, `text-primary` | `#111111` | `#fafafa` | Hành động chính, CTA, bước đang chọn |
| `--primary-foreground` | `text-primary-foreground` | `#ffffff` | `#09090b` | Chữ trên nền `primary` |
| `--secondary` | `bg-secondary` | `#f4f4f5` | `#27272a` | Nút phụ, thanh tab, bề mặt nhấn nhẹ |
| `--secondary-foreground` | `text-secondary-foreground` | `#111111` | `#fafafa` | Chữ trên nền `secondary` |
| `--muted` | `bg-muted` | `#f4f4f5` | `#27272a` | Bề mặt trung tính, nền placeholder, trạng thái vô hiệu |
| `--muted-foreground` | `text-muted-foreground` | `#71717a` | `#a1a1aa` | Chữ phụ, mô tả, nhãn mờ |
| `--accent` | `bg-accent` | `#e4e4e7` | `#27272a` | Trạng thái hover, bề mặt nhấn trung tính |
| `--accent-foreground` | `text-accent-foreground` | `#111111` | `#fafafa` | Chữ trên nền `accent` |
| `--destructive` | `bg-destructive`, `text-destructive` | `#dc2626` | `#ef4444` | Hành động nguy hiểm, thông báo lỗi |
| `--destructive-foreground` | `text-destructive-foreground` | `#ffffff` | `#ffffff` | Chữ trên nền `destructive` |
| `--border` | `border-border` | `#e4e4e7` | `#27272a` | Viền component, đường phân cách |
| `--ring` | `ring-ring` | `#111111` | `#d4d4d8` | Viền focus cho bàn phím và a11y |
| `--radius` | `rounded-lg`, `rounded-md`, `rounded-sm`, `rounded-xl` | `0.5rem` (`8 px`) | `0.5rem` (`8 px`) | Bo góc gốc cho toàn hệ thống |

### 2.2. Typography token

Toàn bộ giao diện dùng duy nhất font `Montserrat` nạp qua `next/font/google` trong `app/layout.tsx` (subset `latin` và `vietnamese`), gắn CSS variable `--font-montserrat` trên thẻ `<html>` và ánh xạ vào cả `--font-sans` lẫn `--font-display` trong `@theme inline`.

| CSS variable | Tailwind utility | Font family | Vai trò |
|---|---|---|---|
| `--font-sans` | `font-sans` | `Montserrat` | Nội dung body, nút bấm, form, nhãn điều khiển |
| `--font-display` | `font-display` | `Montserrat` | Tiêu đề trang, tiêu đề section, số bước và số countdown lớn |

## 3. Bộ component nền tảng trong `core/ui/`

Toàn bộ component nền tảng đặt trong `core/ui/` và export công khai duy nhất qua `core/ui/index.ts`. Thư mục `core/ui/` chỉ được phép import `core/contracts/` và thư viện ngoài.

| Nhóm | File | Export chính | Ghi chú sử dụng |
|---|---|---|---|
| Tiện ích | `core/ui/utils.ts` | `cn` | Gộp class từ `clsx` và `tailwind-merge` |
| Nút bấm | `core/ui/button.tsx` | `Button`, `buttonVariants` | Hỗ trợ `variant`: `default`, `secondary`, `outline`, `ghost`, `destructive`, `link`, `pill`; hỗ trợ `iconBadge` và `asChild` |
| Ô nhập liệu | `core/ui/input.tsx` | `Input` | Chiều cao tối thiểu `44 px` trên mobile (`min-h-11`), hỗ trợ trạng thái `aria-invalid` |
| Thẻ chứa | `core/ui/card.tsx` | `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter`, `cardVariants` | Thiết kế phẳng viền `border-border`; hỗ trợ `variant`: `default`, `elevated`, `photoFrame` (khung cho shot và strip) |
| Nhãn trạng thái | `core/ui/badge.tsx` | `Badge`, `badgeVariants` | Hỗ trợ `variant`: `default`, `secondary`, `outline`, `accent`, `destructive` |
| Hộp thoại | `core/ui/dialog.tsx` | `Dialog`, `DialogTrigger`, `DialogPortal`, `DialogOverlay`, `DialogContent`, `DialogHeader`, `DialogFooter`, `DialogTitle`, `DialogDescription`, `DialogClose` | Dùng `@radix-ui/react-dialog`, hỗ trợ đóng bằng phím `Esc` và trap focus |
| Thông báo nhanh | `core/ui/toast.tsx` | `ToastProvider`, `Toaster`, `ToastViewport`, `Toast`, `useToast`, `toast`, `toastVariants` | Provider + hook gọn nhẹ, tự động ẩn sau timeout mặc định `4000 ms`, hỗ trợ `default`, `accent`, `destructive` |
| Menu thả xuống | `core/ui/dropdown-menu.tsx` | `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent`, `DropdownMenuItem`, `DropdownMenuCheckboxItem`, `DropdownMenuRadioGroup`, `DropdownMenuRadioItem`, `DropdownMenuLabel`, `DropdownMenuSeparator`, `DropdownMenuShortcut`, `DropdownMenuGroup`, `DropdownMenuSub`, `DropdownMenuSubTrigger`, `DropdownMenuSubContent` | Dùng `@radix-ui/react-dropdown-menu`, hỗ trợ điều hướng bàn phím |
| Chuyển tab | `core/ui/tabs.tsx` | `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` | Dùng `@radix-ui/react-tabs`, hỗ trợ chuyển tab bằng phím mũi tên |
| Tab panel phẳng | `core/ui/folder-tabs.tsx` | `FolderTabs`, `FolderTabsList`, `FolderTabsTrigger`, `FolderTabsContent` | Tab viền `border-border` tối giản trên nền `bg-secondary`, tab đang chọn dùng `bg-background text-foreground`, panel phẳng (`surface`: `folder` dùng `bg-card`, `paper` dùng `bg-background`), giữ prop `ruled` cho tương thích ngược, touch target tối thiểu `44×44 px` |
| Thanh tiến trình | `core/ui/step-bar.tsx` | `StepBar`, `DEFAULT_STEP_BAR_ITEMS`, `resolveActiveStepIndex` | Hiện chỉ trang `/dev/ui` dùng. Thanh 3 bước mặc định (`01 Chọn khung ảnh` → `02 Chụp ảnh` → `03 Tải về máy`), bước đang chọn dùng `bg-primary text-primary-foreground`, các bước còn lại dùng nền trung tính `bg-secondary` / `bg-background`; hỗ trợ nút `← Trang chủ`, slot `Mã phòng` kèm nút `Copy` và `rightSlot` |
| Chủ đề sáng/tối | `core/ui/theme.tsx` | `ThemeProvider`, `ThemeToggle`, `useTheme`, `THEME_INIT_SCRIPT`, `THEME_STORAGE_KEY` | Gắn class `.dark` trên `<html>`, lưu `localStorage`, nạp script khởi tạo tránh flash và hydration mismatch |
| Khung điều hướng | `core/ui/app-shell.tsx` | `AppShell`, `DEFAULT_APP_SHELL_NAV_ITEMS`, `getUserInitials`, `isNavHrefActive` | Sticky header phẳng gồm 3 mục `Chụp ảnh` (`/room`), `Thư viện ảnh` (`/gallery`), `Chỉnh ảnh` (`/studio`), mobile navigation drawer (`@radix-ui/react-dialog`), `ThemeToggle`, menu tài khoản avatar (`DropdownMenu`), `OfflineBanner`, footer có link `/privacy` |
| Trạng thái rỗng | `core/ui/empty-state.tsx` | `EmptyState` | Hiển thị icon, badge, tiêu đề `font-display`, mô tả ngắn và action slot; hỗ trợ `tone`: `default`, `muted`, `destructive` và `compact` |
| Trạng thái mất mạng | `core/ui/offline-banner.tsx` | `OfflineBanner`, `useNetworkStatus`, `readNavigatorOnline`, `subscribeNetworkStatus` | Lắng nghe sự kiện `online`/`offline` qua `useSyncExternalStore`, vùng `aria-live="polite"`, tích hợp sẵn trong `AppShell` |
| Hướng dẫn quyền camera | `core/ui/camera-permission-guide.tsx` | `CameraPermissionGuide`, `CAMERA_ERROR_COPY`, `CAMERA_GUIDE_PLATFORMS`, `detectCameraGuidePlatform`, `mapMediaErrorToReason` | Hướng dẫn bật quyền camera và micro trên Chrome (máy tính, Android) và Safari (iOS, macOS); nhận `errorReason` (`denied`, `not-found`, `in-use`, `unknown`) và `onRetry` |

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
| `Folder Tabs` | `FolderTabs` | `Surface`: Folder, Paper; `Tab Icon` | `surface`: `"folder" \| "paper"`, `ruled`: `boolean` (tương thích ngược), `icon`: `ReactNode` |
| `Step Bar` | `StepBar` | `Current Step`: 01, 02, 03; `Back Link`; `Room Code + Copy` | `currentStep`: `number \| string`, `steps`, `onStepSelect`, `backHref`, `backLabel`, `onBack`, `hideBack`, `roomCode`, `onCopyRoomCode`, `rightSlot` |
| `Theme Toggle` | `ThemeToggle` | `Mode`: Icon, With Label | `showLabel`: `false \| true` |
| `App Shell` | `AppShell` | `Auth`: Guest, Signed In; `Footer`: Shown, Hidden | `user`: `AppShellUser \| null`, `hideFooter`: `boolean`, `hideOfflineBanner`: `boolean`, `navItems` |
| `Empty State` | `EmptyState` | `Tone`: Default, Muted, Destructive; `Size`: Regular, Compact | `tone`: `"default" \| "muted" \| "destructive"`, `compact`: `boolean`, `icon`, `badge`, `title`, `description`, `action` |
| `Offline Banner` | `OfflineBanner` | `Visibility`: Auto (`navigator.onLine`), Forced Preview | `forceVisible`: `boolean`, `title`, `description`, `onRetry`, `retryLabel` |
| `Camera Permission Guide` | `CameraPermissionGuide` | `Reason`: Denied, Not Found, In Use, Unknown; `Platform`: Chrome PC/Android, Safari iOS/macOS | `errorReason`: `"denied" \| "not-found" \| "in-use" \| "unknown"`, `defaultPlatform`, `onRetry`, `isRetrying`, `secondaryAction` |

## 5. Luật viết UI cho người làm và AI

Mọi màn hình trong `app/` và `modules/` tuân thủ 6 luật sau:

1. Chỉ import component nền tảng từ `@/core/ui` (tức `core/ui/index.ts`). Không import sâu vào file nội bộ như `@/core/ui/button` và không tạo lại primitive cùng chức năng ở module khác.
2. Cấm hardcode mã màu hex (`#...`), `rgb(...)` hoặc `hsl(...)` trong component UI. Mọi màu sắc đi qua semantic token (`bg-background`, `text-foreground`, `bg-primary`, `bg-secondary`, `border-border`, `text-muted-foreground`, `bg-destructive`).
3. Mọi bo góc dùng token radius từ `--radius` (`rounded-sm`, `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-full` cho pill hoặc avatar). Không dùng giá trị tuỳ ý như `rounded-[13px]` hoặc `text-[#111111]`.
4. Mọi phần tử tương tác (`Button`, `Input`, `TabsTrigger`, `FolderTabsTrigger`, nút trong `StepBar`, nút đóng `Dialog`, mục `DropdownMenuItem`) bảo đảm touch target tối thiểu `44×44 px` trên mobile (`min-h-11` và tối thiểu `min-w-11` với nút icon); có thể thu gọn từ breakpoint `sm:` nếu cần cho mật độ desktop.
5. Toàn bộ giao diện dùng font `Montserrat` qua `font-sans` và `font-display`; không dùng font viết tay, hiệu ứng xoay nghiêng (`rotate-*`) hay ký tự trang trí thừa.
6. Kiểm tra đồng thời light mode và dark mode (`.dark` trên `<html>`) trước khi hoàn tất giao diện, bảo đảm độ tương phản chữ và viền focus (`ring-ring`) hiển thị rõ.
