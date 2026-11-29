export const DEV_MODULES = ["ui", "room", "canvas", "filter"] as const;

export type DevModuleId = (typeof DEV_MODULES)[number];

export interface DevModuleMeta {
  id: DevModuleId;
  href: `/dev/${DevModuleId}`;
  title: string;
  shortLabel: string;
  badge: string;
  statusLabel: string;
  description: string;
  highlights: readonly string[];
}

export const DEV_MODULE_CATALOG: readonly DevModuleMeta[] = [
  {
    id: "ui",
    href: "/dev/ui",
    title: "UI Design System",
    shortLabel: "UI",
    badge: "core/ui",
    statusLabel: "Sẵn sàng duyệt",
    description:
      "Trưng bày toàn bộ component trong core/ui cùng semantic token Editorial Navy & Ice ở cả light và dark mode.",
    highlights: [
      "Mọi variant của Button, Input, Card, Badge",
      "Tương tác trực tiếp Dialog, Toast, DropdownMenu, Tabs",
      "Chuyển light/dark tức thì và kiểm tra touch target 44×44 px",
    ],
  },
  {
    id: "room",
    href: "/dev/room",
    title: "Room & Mock Realtime",
    shortLabel: "Room",
    badge: "K6-01",
    statusLabel: "BroadcastChannel",
    description:
      "Kết nối createMockRealtime và createMockMediaSource để đồng bộ 2 tab trình duyệt cho READY, START_SHOT, countdown và SHOT_UPLOADED.",
    highlights: [
      "Mở 2 tab cùng roomId thấy participants() cập nhật realtime",
      "Kiểm tra quyền host qua can() trước khi gửi START_SHOT",
      "Bật/tắt cam giả từ MediaSource và xem log RoomBus trực tiếp",
    ],
  },
  {
    id: "canvas",
    href: "/dev/canvas",
    title: "Studio Canvas Sandbox",
    shortLabel: "Canvas",
    badge: "studio",
    statusLabel: "Mock placeholder",
    description:
      "Khung thử nghiệm độc lập với mock FrameManifest, bố cục slot và thanh StudioTool sẵn sàng cho module studio.",
    highlights: [
      "Chuyển preset FrameManifest (strip 4 shot, lưới 2×2, editorial 3 shot)",
      "Bật/tắt sticker, caption và kiểm tra thông số slot JSON",
      "Không phụ thuộc Supabase hay session thật",
    ],
  },
  {
    id: "filter",
    href: "/dev/filter",
    title: "Booth Filter & Effect",
    shortLabel: "Filter",
    badge: "booth",
    statusLabel: "Mock placeholder",
    description:
      "Khung thử nghiệm mock preset filter LUT và EffectParams sẵn sàng tích hợp MediaPipe/WebGL cho module booth.",
    highlights: [
      "Chuyển nhanh preset filter mẫu và mức cường độ",
      "Tùy chọn bật cam giả từ createMockMediaSource",
      "Xuất cấu hình EffectParams đúng contract core/contracts",
    ],
  },
] as const;

export function isDevModuleId(value: string): value is DevModuleId {
  return (DEV_MODULES as readonly string[]).includes(value);
}

export function getDevModuleMeta(id: DevModuleId): DevModuleMeta {
  const found = DEV_MODULE_CATALOG.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Unknown dev module: ${id}`);
  }
  return found;
}
