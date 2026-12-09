# Báo cáo knip (A5), 2026-12-10

Chạy `knip` trên `app/`, `core/`, `modules/`, `proxy.ts` (bỏ các thư mục skill). Chỉ xoá thứ nằm trong danh sách đã chốt.

## Đã xoá

- `react-hook-form`, `@hookform/resolvers`: chỉ form đăng nhập/đăng ký dùng, đã bỏ ở A3.

## Chờ Dũng duyệt (chưa xoá)

| Loại | Mục | Ghi chú |
|---|---|---|
| File không ai import | `core/db/index.ts`, `core/db/types.ts`, `modules/booth/index.ts` | `modules/booth` sẽ viết lại ở C8; `core/db` có thể là kiểu sinh từ `gen:types` |
| Thiếu khai báo | `server-only` (6 file) | Next.js tự cung cấp, không cần thêm |
| Export thừa trong `core/ui` | `badgeVariants`, `DialogOverlay`, `DialogPortal`, `DropdownMenu{Portal,Sub,SubContent,SubTrigger}`, `ToastViewport`, `toastVariants`, `resolveClientTheme`, `useTheme`, `useNetworkStatus`, `RoomNavigationLockContext` | Thư viện UI của Quân, có thể cần sau |
| Export thừa trong `modules/room` | `getRoomBrowserAuthPort`, `hasPublicSupabaseConfig`, `VIRTUAL_CAMERA_DEFAULT_*`, `CameraPermissionDialog`, `FrameLayoutThumbnail`, `setMockRoomMetadata`, `updateMockRoomMetadata`, `formatRoomCode`, `isBoothEffectId`, `isFrameLayoutKind`, `isRoomMode`, `normalizeParticipantRole` | Phần mock sẽ xoá ở C11; còn lại xét lại sau C |
| Khác | `savePersonalStripDraft` (gallery, bỏ ở C9), `createSupabaseStorage`, `fetchLiveKitCredentials`, `createLiveKitRoomService`, `LIVEKIT_TOKEN_TTL_SECONDS`, `DEV_MODULES` | Xét lại ở C11 |
