# Thiết kế giao diện và Design System

Gói 5 (`ui-shell`) chịu trách nhiệm hệ thống giao diện dùng chung cho toàn bộ ứng dụng Phô tô bút trên điện thoại và laptop. Tài liệu này ghi lại 5 quyết định thiết kế đã chốt, hệ thống token, bảng ánh xạ component Figma → code và luật viết UI cho người làm cùng agent.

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

## 2. Hệ thống token: album hình dán

Giao diện lấy ý từ album hình dán: trang nền màu lạnh, ảnh viền trắng như hình dán, mỗi người một màu. Màu nằm trong
`app/globals.css`; component không viết mã màu.

### 2.1. Token màu

| Token | Dùng cho |
|---|---|
| `background`, `foreground` | Nền trang, chữ chính |
| `card`, `card-foreground` | Thẻ, hộp thoại, nút `outline` |
| `primary`, `primary-foreground` | Hành động chính, lựa chọn đang chọn |
| `secondary`, `muted`, `accent` và cặp `-foreground` | Bề mặt phụ, chữ phụ, hover |
| `destructive` | Lỗi, việc nguy hiểm, cam hoặc mic đang tắt |
| `border`, `ring` | Viền, focus bàn phím |
| `sticker` | Viền trắng quanh video, ảnh, nút có hình. Trắng ở cả light và dark |
| `ready`, `ready-ink` | Người đã READY, round đã xong |
| `sun`, `sun-ink` | Nút READY, số countdown, thông báo cần chú ý |
| `person-1` … `person-4` và cặp `-ink` | Màu của từng người, theo thứ tự vào room |

- Màu của một người giống nhau ở thẻ tên và ở slot trống trên strip. Lấy qua `personTone()`, `personFill()` của `modules/room`.
- Theme của booth ghi đè các token từ `background` tới `ring` cho mọi màn trong room. Không ghi đè `sticker`, `ready`, `sun`, `person-*`.
- Nền sáng là mặc định, kể cả khi máy đặt nền tối: màn hình sáng rọi lên mặt người ngồi trước cam. User tự đổi sang nền tối bằng `ThemeToggle`.
- Bo góc gốc `--radius` là `0.875rem`. Video và nút có hình dùng `rounded-2xl`; `Button` dùng `rounded-full`.

### 2.2. Chữ

| Class | Font | Dùng cho |
|---|---|---|
| `font-sans` | Be Vietnam Pro, 400–700 | Nội dung, form, nhãn |
| `font-display` | Paytone One, một độ đậm | Tiêu đề, nút lớn, PIN, số countdown |

`font-display` không có bản đậm, nên `app/globals.css` tắt đậm giả.

### 2.3. Chuyển động

| Class | Khi nào |
|---|---|
| `animate-pop` | Mỗi số của countdown |
| `animate-flash` | Lúc chụp |
| `animate-print` | Strip vừa ra, hiện từ trên xuống |

Mọi chuyển động tắt khi máy bật giảm chuyển động (`motion-reduce`).

### 2.4. Hiệu ứng (FX) và theme

- FX chỉ vẽ trên màn hình, không vào ảnh strip. Một lớp `canvas` phủ cả app (`core/fx`), vẽ trong worker.
- Ba mức, mỗi máy tự chọn bằng `FxToggle` (cạnh nút sáng/tối): `lite` → `partial` → `full` → `lite`.

| Mức | Vẽ gì |
|---|---|
| `lite` | Không hạt. Chỉ đổi trạng thái |
| `partial` | Mưa hạt lúc chụp và khi chọn accessory, filter, số hạt còn một nửa |
| `full` | Thêm hình trôi nền (`ambient`) theo theme của room |

- Mặc định `full`. Máy bật giảm chuyển động mà chưa chọn thì bắt đầu ở `lite`.
- Theme khai FX trong `manifest.fx` (`look.shapes`, `look.colors`, `ambient`, `burst`) và màu tối trong `manifest.colorsDark`. Hình dùng được: `FX_SHAPES` trong `core/fx/shapes.ts`.
- Theme không đổi được màu `ready*`, `destructive*`: lưu, an toàn, xoá giữ một nghĩa ở mọi theme.
- Accessory và filter có FX trong `modules/effects/logic/catalog.ts` (`ITEM_FX`). Chọn item thì gửi event `FX` cho cả room.
- Studio cá nhân mở strip theo theme lúc chụp (`strips.theme_id`).

### 2.5. Màn trong room

- Lobby, booth, gallery và studio của room không có thanh đầu trang của app; thay bằng `RoomBar`.
- Điện thoại: nút hành động dính đáy màn hình, nút cam, mic chỉ hiện hình, chữ dành cho trình đọc màn hình. Nút trong `RoomBar` có chữ nhỏ dưới hình.
- Thông báo `Toast` hiện trên cùng để không che nút. Chạm hoặc rê chuột vào thì không tự ẩn.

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
| Thông báo nhanh | `core/ui/toast.tsx` | `ToastProvider`, `Toaster`, `ToastViewport`, `Toast`, `useToast`, `toast`, `toastVariants` | Provider + hook gọn nhẹ, tự động ẩn sau `4000 ms`, lỗi sau `8000 ms`, hỗ trợ `default`, `accent`, `destructive` |
| Menu thả xuống | `core/ui/dropdown-menu.tsx` | `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent`, `DropdownMenuItem`, `DropdownMenuCheckboxItem`, `DropdownMenuRadioGroup`, `DropdownMenuRadioItem`, `DropdownMenuLabel`, `DropdownMenuSeparator`, `DropdownMenuShortcut`, `DropdownMenuGroup`, `DropdownMenuSub`, `DropdownMenuSubTrigger`, `DropdownMenuSubContent` | Dùng `@radix-ui/react-dropdown-menu`, hỗ trợ điều hướng bàn phím |
| Chuyển tab | `core/ui/tabs.tsx` | `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` | Dùng `@radix-ui/react-tabs`, hỗ trợ chuyển tab bằng phím mũi tên |
| Tab panel phẳng | `core/ui/folder-tabs.tsx` | `FolderTabs`, `FolderTabsList`, `FolderTabsTrigger`, `FolderTabsContent` | Tab viền `border-border` tối giản trên nền `bg-secondary`, tab đang chọn dùng `bg-background text-foreground`, panel phẳng (`surface`: `folder` dùng `bg-card`, `paper` dùng `bg-background`), giữ prop `ruled` cho tương thích ngược, touch target tối thiểu `44×44 px` |
| Thanh tiến trình | `core/ui/step-bar.tsx` | `StepBar`, `DEFAULT_STEP_BAR_ITEMS`, `resolveActiveStepIndex` | Hiện chỉ trang `/dev/ui` dùng. Thanh 3 bước mặc định (`01 Chọn khung ảnh` → `02 Chụp ảnh` → `03 Tải về máy`), bước đang chọn dùng `bg-primary text-primary-foreground`, các bước còn lại dùng nền trung tính `bg-secondary` / `bg-background`; hỗ trợ nút `← Trang chủ`, slot `Mã phòng` kèm nút `Copy` và `rightSlot` |
| Chủ đề sáng/tối | `core/ui/theme.tsx` | `ThemeProvider`, `ThemeToggle`, `useTheme`, `THEME_INIT_SCRIPT`, `THEME_STORAGE_KEY` | Gắn class `.dark` trên `<html>`, lưu `localStorage`, nạp script khởi tạo tránh flash và hydration mismatch (qua `app/theme-init-script.tsx`) |
| Khung điều hướng | `core/ui/app-shell.tsx` | `AppShell`, `DEFAULT_APP_SHELL_NAV_ITEMS`, `getUserInitials`, `isNavHrefActive` | Sticky header phẳng gồm 3 mục `Chụp ảnh` (`/room`), `Gallery` (`/gallery`), `Studio` (`/studio`), mobile navigation drawer (`@radix-ui/react-dialog`), `ThemeToggle`, menu tài khoản avatar (`DropdownMenu`), `OfflineBanner`, footer có link `/privacy` |
| Trạng thái rỗng | `core/ui/empty-state.tsx` | `EmptyState` | Hiển thị icon, badge, tiêu đề `font-display`, mô tả ngắn và action slot; hỗ trợ `tone`: `default`, `muted`, `destructive` và `compact` |
| Trạng thái mất mạng | `core/ui/offline-banner.tsx` | `OfflineBanner`, `useNetworkStatus`, `readNavigatorOnline`, `subscribeNetworkStatus` | Lắng nghe sự kiện `online`/`offline` qua `useSyncExternalStore`, vùng `aria-live="polite"`, tích hợp sẵn trong `AppShell` |
| Hướng dẫn quyền camera | `core/ui/camera-permission-guide.tsx` | `CameraPermissionGuide`, `CAMERA_ERROR_COPY`, `CAMERA_GUIDE_PLATFORMS`, `detectCameraGuidePlatform`, `mapMediaErrorToReason` | Hướng dẫn bật quyền camera và micro theo trình duyệt đang dùng: Chrome (máy tính, Android), Safari (iOS, macOS); nhận `errorReason` (`denied`, `not-found`, `in-use`, `unknown`) và `onRetry` |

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
| `Camera Permission Guide` | `CameraPermissionGuide` | `Reason`: Denied, Not Found, In Use, Unknown; `Platform`: Chrome PC/Android, Safari iOS/macOS | `errorReason`: `"denied" \| "not-found" \| "in-use" \| "unknown"`, `platform`, `onRetry`, `isRetrying`, `secondaryAction` |

## 5. Luật viết UI cho người làm và AI

Mọi màn hình trong `app/` và `modules/` tuân thủ 6 luật sau:

1. Chỉ import component nền tảng từ `@/core/ui` (tức `core/ui/index.ts`). Không import sâu vào file nội bộ như `@/core/ui/button` và không tạo lại primitive cùng chức năng ở module khác.
2. Cấm hardcode mã màu hex (`#...`), `rgb(...)` hoặc `hsl(...)` trong component UI. Mọi màu sắc đi qua semantic token (`bg-background`, `text-foreground`, `bg-primary`, `bg-secondary`, `border-border`, `text-muted-foreground`, `bg-destructive`).
3. Mọi bo góc dùng token radius từ `--radius` (`rounded-sm`, `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-full` cho pill hoặc avatar). Không dùng giá trị tuỳ ý như `rounded-[13px]` hoặc `text-[#111111]`.
4. Mọi phần tử tương tác (`Button`, `Input`, `TabsTrigger`, `FolderTabsTrigger`, nút trong `StepBar`, nút đóng `Dialog`, mục `DropdownMenuItem`) bảo đảm touch target tối thiểu `44×44 px` trên mobile (`min-h-11` và tối thiểu `min-w-11` với nút icon); có thể thu gọn từ breakpoint `sm:` nếu cần cho mật độ desktop.
5. Chỉ dùng hai font ở mục 2.2; không dùng hiệu ứng xoay nghiêng (`rotate-*`) hay ký tự trang trí thừa.
6. Kiểm tra đồng thời light mode và dark mode (`.dark` trên `<html>`) trước khi hoàn tất giao diện, bảo đảm độ tương phản chữ và viền focus (`ring-ring`) hiển thị rõ.
