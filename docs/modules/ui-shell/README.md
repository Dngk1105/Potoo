# Gói 5: Giao diện khung và luồng room

Người phụ trách: Quân. Mã checklist: `K5-01` đến `K5-08`.

| | |
|---|---|
| Tiến độ | [`BUILD-TRACK.md`](BUILD-TRACK.md) |
| Màn hình | [`screens.md`](screens.md) |
| Thiết kế liên quan | `docs/design/contracts.md` (port, mock), `docs/design/permissions.md` (`can()`) |

## Việc

1. Chọn thư viện component và cách đưa thiết kế Figma vào code (mục "Gói 5 tự quyết").
2. Dựng `core/ui/`: token, component dùng chung, light và dark.
3. Dựng layout, routing, đăng nhập, route guard.
4. Dựng sảnh tạo/vào room, lobby, khung booth nhận `MediaSource`.
5. Dựng trang `/dev/*` chạy bằng mock, trang lỗi, hướng dẫn bật camera.

## Gói 5 tự quyết

Ghi quyết định vào `docs/design/ui.md` (tạo khi chốt), rồi thêm dòng vào bảng "Gặp vấn đề" của `docs/architecture.md`.

| Cần quyết | Ghi chú |
|---|---|
| Thư viện component (shadcn/ui, thư viện khác, tự viết) | Tailwind 4 đã cài sẵn |
| Token đi từ Figma sang code thế nào | Figma Variables có light và dark là nguồn; file token sinh ra thì không sửa tay |
| Bảng "component Figma → component code, variant → prop" | Thay cho Code Connect (xem mục Ràng buộc) |
| Nơi designer duyệt component | Trang `/dev/ui` hoặc Storybook |
| Luật để AI viết UI đúng | Ví dụ: chỉ dùng component trong `core/ui`, không mã màu hex, không giá trị tuỳ ý của Tailwind |

## Ràng buộc đã biết

| Ràng buộc | Ảnh hưởng |
|---|---|
| Cả nhóm dùng gói Figma Education | Figma MCP: ghế Full hoặc Dev gọi tối đa 200 lần/ngày, 10 lần/phút. Ghế View, Collab: 20 lần/tháng |
| Code Connect chỉ có ở gói Organization, Enterprise | Không dùng được; cần bảng ánh xạ trong docs |
| UI gọi port, không gọi thẳng SDK LiveKit hay webcam | Dựng `lobby` và `booth` qua `createAdapterSelector` (`real` mặc định, `/dev/*` dùng `mock`) |
| Hiện hay ẩn nút theo quyền dùng `can()` | Bảng luật do Gói 4 viết |

## Sở hữu

| File, thư mục | Ghi chú |
|---|---|
| `core/ui/` | Token, component dùng chung |
| `app/(auth)/`, `app/room/`, `app/dev/` | Route |
| `modules/room/` | Sảnh, lobby, lệnh của host |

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
| `AppShell`, `DEFAULT_APP_SHELL_NAV_ITEMS`, `DEFAULT_CAPTURE_LOCK_NOTICE`, `RoomNavigationLockContext`, `RoomNavigationUnlock`, `useRoomNavigationLock`, `isActiveRoomCapturePath`, `getUserInitials`, `isNavHrefActive` | component, context, hook, hằng số, hàm | `app/`, toàn bộ `modules/*` |
| `EmptyState` | component | `app/`, toàn bộ `modules/*` |
| `OfflineBanner`, `useNetworkStatus`, `readNavigatorOnline`, `subscribeNetworkStatus` | component, hook, hàm | `app/`, toàn bộ `modules/*` |
| `CameraPermissionGuide`, `CAMERA_ERROR_COPY`, `CAMERA_GUIDE_PLATFORMS`, `detectCameraGuidePlatform`, `mapMediaErrorToReason` | component, hằng số, hàm | `app/`, `modules/room/`, `modules/booth/` |
| `RoomLobbyFlow`, `captureSingleParticipantDataUrl`, `RoomConfigStep`, `WaitingRoomScreen`, `LobbyStep`, `LobbyShareDialogBody`, `LobbyMembersDialogBody`, `LobbyFrameStep`, `BoothCaptureStep`, `BoothMembersDialogBody`, `BoothEffectsDialogBody`, `StripResultStep`, `StripPreview`, `FrameLayoutThumbnail`, `CameraPermissionDialog`, `CameraPermissionDialogBody` (`modules/room/index.ts`) | component, hàm | `app/room/[id]/lobby/` |
| `HOST_ROOM_FLOW_STEPS`, `MEMBER_ROOM_FLOW_STEPS`, `ROOM_FLOW_STEPS`, `ROOM_FRAME_PRESETS`, `BOOTH_EFFECTS`, `MAX_ROOM_PARTICIPANTS`, `isParticipantAdmitted`, `partitionRoomParticipants`, `canAdmitMoreParticipants`, `canHostStartFromLobby`, `canTransitionOneWayStep`, `isStepBackward`, `resolveAuthoritativeFlowStep`, `normalizeTargetParticipantCount`, `buildCameraStreamConstraints`, `getOppositeCameraFacingMode`, `isFacingModeUnsupportedError`, `resolveStreamTrackFacingMode`, `isFrameAllowedForParticipantCount`, `getAllowedFramePresets`, `resolveValidFrameForParticipantCount`, `getRoundCountForFrame`, `canStartNextSession`, `getRemainingSessions`, `resolveRoomPermissions`, `canKickTargetParticipant`, `isEffectSelectable`, `resolveCameraErrorReason`, `resolveSlotAssignments`, `getAssignedSlotsForIdentity`, `resolveActiveTurnInfo`, `computeEqualBoothCameraGrid`, `resolveStepAfterRemoteShotSync`, `shouldDeferRemoteResultStep`, `shouldKeepResultOpenAfterRoomEnd`, `sanitizeRoomSettingsRecord`, `mergeMonotonicRoomSyncSettings`, `mergeRoomSettingsForPatch`, `filterBoothGridParticipants`, `detectNewlyJoinedParticipantIds`, `isRoomMode` (`modules/room/index.ts`) | hằng số, hàm | `app/room/`, `modules/room/` |
| `admitMockRoomParticipant`, `setMockRoomFlowStep`, `setMockRoomTargetParticipantCount`, `setMockRoomConfigLocked`, `setMockRoomMaxSessions`, `setMockRoomCompletedSessions`, `setMockRoomFrameId`, `setMockRoomSlotAssignments`, `setMockRoomEffectId`, `setMockRoomMode`, `setMockRoomReady`, `setMockRoomCamEnabled`, `bumpMockRoomReadyReset` (`modules/room/index.ts`) | hàm | `modules/room/`, `app/room/` |
| `ArchiveLobbyHub`, `ArchiveLobbyHubView`, `RoomQrCode`, `MIN_QR_QUIET_ZONE` (`modules/room/index.ts`) | component, hằng số | `app/room/page.tsx` |
| `computeQrFormatBits`, `encodeQrMatrix`, `qrMatrixToSvgPath`, `ROOM_MAX_PARTICIPANTS`, `ROOM_MAX_SESSIONS_OPTIONS`, `ROOM_MODE_SPECS`, `createRoomAction`, `joinRoomAction`, `fetchLiveKitTokenAction`, `toggleRoomLockAction`, `kickParticipantAction`, `transferHostAction`, `leaveRoomAction`, `endRoomAction`, `selectShotSessionAction`, `isRoomUuid`, `parseRoomJoinInput`, `parseRoomMode`, `buildRoomInviteUrl`, `buildRoomEnterHref`, `formatRoomPinDisplay`, `resolveRoomLobbyPermissions`, `getRoomBrowserAuthPort`, `hasPublicSupabaseConfig` (`modules/room/index.ts`) | hằng số, hàm | `app/`, `modules/room/` |
| `GalleryView`, `createPersonalStripDraft`, `listPersonalStripDrafts`, `getPersonalStripDraft`, `savePersonalStripDraft`, `updatePersonalStripCanvas`, `deletePersonalStripDraft` (`modules/gallery/index.ts`) | component, hàm | `app/gallery/`, `modules/room/`, `modules/studio/` |
| `StudioEditor`, `StudioEditorView`, `STUDIO_FRAME_TONES`, `STUDIO_FILTERS`, `STUDIO_STICKER_CATALOG` (`modules/studio/index.ts`) | component, hằng số | `app/studio/` |

## Cần từ ai

| Cần | Từ | Để làm |
|---|---|---|
| File Figma: Variables light/dark, text style, component có variant | Người thiết kế | `K5-01` |
| `core/contracts/` và adapter mock | Gói 3 | Dựng UI không cần LiveKit, webcam |
| Real Auth adapter | Gói 4 | `K5-03` |
| Bảng luật `can()` | Gói 4 | Ẩn hiện nút |
