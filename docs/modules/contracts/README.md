# Gói 3: Contracts và mock

Người phụ trách: Phú. Mã checklist: `K3-01` đến `K3-08`.

| | |
|---|---|
| Thiết kế liên quan | `docs/design/contracts.md`, `docs/design/realtime.md` |

## Việc

1. Giữ `core/contracts/`: 5 port, FrameManifest, type của event trong room.
2. Giữ adapter mock của `MediaSource` (video `.mp4` chạy lặp).
3. Giữ `core/config/`: đọc biến môi trường chọn adapter và sức chứa trên server.

## Ràng buộc đã chốt

| Ràng buộc | Nguồn |
|---|---|
| 5 port: `AuthPort`, `RoomPort`, `RoomBus`, `StoragePort`, `MediaSource` | `contracts.md` mục 2 |
| Chỉ `MediaSource` có mock; LiveKit và Supabase chạy thật ở local | `contracts.md` mục 1 |
| Đọc ghi DB và lệnh của host không qua port | `contracts.md` mục 1 |
| `participants` của `RoomPort` trả attribute `role` | `contracts.md` mục 2 |
| Event: `START_SHOT`, `PRESENCE`, `SHOT_UPLOADED`, `ROOM_CHANGED`, `NUDGE`, `FX` | `realtime.md` mục 5 |
| `FX` mới thêm ngày 13/12/2026 trên `feat/photobooth-core`: người gộp vào `dev` báo nhóm trước khi merge | Kho quyết định `contracts/tin-fx` |
| FrameManifest: `version`, `width`, `height`, `overlay`, `slots` | `contracts.md` mục 4 |
| Sửa contracts thì báo nhóm trước khi merge | `contracts.md` mục 5 |

## Sở hữu

| File, thư mục | Ghi chú |
|---|---|
| `core/contracts/` | Không import gì khác trong repo |
| `core/adapters/index.ts`, `core/adapters/mock/` | Adapter real thuộc Gói 4 |
| `core/config/` | |

## Export qua `index.ts`

| Điểm import | Export |
|---|---|
| `@/core/contracts` | Các port, type event, participant, FrameManifest, `isWorkerIdentity`, `processedTrackOwner` |
| `@/core/adapters` | `createRealRealtime`, `createSupabaseAuth`, `createSupabaseStorage`, `createStartShotHttp`, `createRealAdapterFactories`, `createMockMediaSource` và hàm tạo Supabase client cho Auth |
| `@/core/config` | `readAdapterConfig` (biến `MEDIA_ADAPTER`), `readRoomCapacity` (biến `ROOM_CAPACITY`). Chỉ chạy trên server; truyền kết quả qua props |

## Cần từ ai

| Cần | Từ | Để làm |
|---|---|---|
| Adapter real | Gói 4 | `core/adapters/real/` |
