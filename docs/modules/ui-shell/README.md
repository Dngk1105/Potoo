# Gói 5: Giao diện khung và luồng room

Người phụ trách: Quân. Mã checklist: `K5-01` đến `K5-08`.

| | |
|---|---|
| Màn hình | [`screens.md`](screens.md) |
| Thiết kế liên quan | `docs/design/ui.md`, `docs/design/realtime.md`, `docs/design/strip.md`, `docs/design/permissions.md` |

## Việc

1. Chọn thư viện component và cách đưa thiết kế Figma vào code (ghi ở `docs/design/ui.md`).
2. Dựng `core/ui/`: token, component dùng chung, light và dark.
3. Dựng layout, routing, đăng nhập, route guard.
4. Dựng màn room: tạo room, prejoin, lobby, booth, gallery, studio.
5. Dựng trang `/dev/*`, trang lỗi, hướng dẫn bật camera.

## Ràng buộc đã biết

| Ràng buộc | Ảnh hưởng |
|---|---|
| Cả nhóm dùng gói Figma Education | Figma MCP: ghế Full hoặc Dev gọi tối đa 200 lần/ngày, 10 lần/phút. Ghế View, Collab: 20 lần/tháng |
| Code Connect chỉ có ở gói Organization, Enterprise | Không dùng được; cần bảng ánh xạ trong docs |
| UI gọi port, không gọi thẳng SDK LiveKit hay webcam | Màn trong room lấy call qua `useRoom()` của `modules/room` |
| Hiện hay ẩn nút theo quyền dùng `isHost` của `useRoom()` | Server vẫn kiểm tra quyền lại |

## Sở hữu

| File, thư mục | Ghi chú |
|---|---|
| `core/ui/` | Token, component dùng chung |
| `app/(auth)/`, `app/room/`, `app/gallery/`, `app/studio/`, `app/dev/` | Route |
| `modules/room/`, `modules/lobby/`, `modules/booth/`, `modules/gallery/`, `modules/studio/` | Màn hình và kết nối room |

## Export qua `index.ts`

| Tên | Loại (component, hook, hàm) | Dùng bởi |
|---|---|---|
| `cn` | hàm | `app/`, toàn bộ `modules/*` |
| `Button`, `buttonVariants` | component, helper | `app/`, toàn bộ `modules/*` |
| `Input` | component | `app/`, toàn bộ `modules/*` |
| `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter`, `cardVariants` | component, helper | `app/`, toàn bộ `modules/*` |
| `Badge`, `badgeVariants` | component, helper | `app/`, toàn bộ `modules/*` |
| `Dialog`, `DialogTrigger`, `DialogPortal`, `DialogOverlay`, `DialogContent`, `DialogHeader`, `DialogFooter`, `DialogTitle`, `DialogDescription`, `DialogClose` | component | `app/`, toàn bộ `modules/*` |
| `ToastProvider`, `Toaster`, `ToastViewport`, `Toast`, `useToast`, `toast`, `dismissToast`, `clearToasts`, `toastVariants` | component, hook, hàm | `app/`, toàn bộ `modules/*` |
| `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent`, `DropdownMenuItem`, `DropdownMenuCheckboxItem`, `DropdownMenuRadioGroup`, `DropdownMenuRadioItem`, `DropdownMenuLabel`, `DropdownMenuSeparator`, `DropdownMenuShortcut`, `DropdownMenuGroup`, `DropdownMenuSub`, `DropdownMenuSubTrigger`, `DropdownMenuSubContent` | component | `app/`, toàn bộ `modules/*` |
| `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` | component | `app/`, toàn bộ `modules/*` |
| `FolderTabs`, `FolderTabsList`, `FolderTabsTrigger`, `FolderTabsContent` | component | `app/`, toàn bộ `modules/*` |
| `StepBar`, `DEFAULT_STEP_BAR_ITEMS`, `resolveActiveStepIndex` | component, hằng số, hàm | `app/`, `modules/room/`, `modules/booth/` |
| `ThemeProvider`, `ThemeToggle`, `useTheme`, `THEME_INIT_SCRIPT`, `THEME_STORAGE_KEY`, `applyThemeToDocument`, `readStoredTheme`, `resolveClientTheme`, `setTheme`, `toggleTheme` | component, hook, hằng số, hàm | `app/`, toàn bộ `modules/*` |
| `BOOTH_THEMES`, `BOOTH_THEME_ASSET_ID`, `BOOTH_THEME_STORAGE_KEY`, `useBoothTheme`, `setBoothTheme`, `readStoredBoothTheme`, `applyBoothThemeToDocument`, `isBoothThemeKey`, `fireHomeIrisRipple`, `fireHomeShockwave` | hằng số, hook, hàm | `app/`, `core/ui/`, `modules/lobby/` |
| `AppShell`, `DEFAULT_APP_SHELL_NAV_ITEMS`, `DEFAULT_CAPTURE_LOCK_NOTICE`, `RoomNavigationLockContext`, `RoomNavigationUnlock`, `useRoomNavigationLock`, `isActiveRoomCapturePath`, `getUserInitials`, `isNavHrefActive` | component, context, hook, hằng số, hàm | `app/`, toàn bộ `modules/*` |
| `EmptyState` | component | `app/`, toàn bộ `modules/*` |
| `OfflineBanner`, `useNetworkStatus`, `readNavigatorOnline`, `subscribeNetworkStatus` | component, hook, hàm | `app/`, toàn bộ `modules/*` |
| `CameraPermissionGuide`, `CAMERA_ERROR_COPY`, `CAMERA_GUIDE_PLATFORMS`, `detectCameraGuidePlatform`, `mapMediaErrorToReason` | component, hằng số, hàm | `app/`, `modules/room/`, `modules/booth/` |

Module khác xem file `index.ts` của module đó:

| Module | Màn hoặc phần chính |
|---|---|
| `room` | `RoomProvider`, `useRoom`, `NewRoomScreen`, `PrejoinScreen`, `CallGate`, `CallDock`, `JoinRequests`, `LeaveRoomButton`, `ParticipantTile`, `roomClient` |
| `lobby` | `LobbyScreen`, `useDraft` |
| `booth` | `BoothScreen` |
| `gallery` | `RoomGallery`, `PersonalGallery`, `RecentStrips` |
| `studio` | `DraftStudio`, `SavedStripStudio` |
| `strip` | `StripDoc`, `StripView`, `drawStrip`, luật frame và round, `fetchOwnStrips`, `fetchRoomStrips`, `saveStrip` |
| `theme` | `ThemeProvider`, `useTheme`, `useFrames`, `FrameUpload` |
| `effects` | `LookPicker`, `LiveLook`, `FILTERS`, `ACCESSORIES`, `ServerProcessing` |
| `group-slot` | `GroupStage`, `shotMask` |

## Cần từ ai

| Cần | Từ | Để làm |
|---|---|---|
| File Figma: Variables light/dark, text style, component có variant | Người thiết kế | `K5-01` |
| `core/contracts/`, video mẫu thay webcam | Gói 3 | Dựng UI không cần webcam |
| Real Auth adapter | Gói 4 | `K5-03` |
