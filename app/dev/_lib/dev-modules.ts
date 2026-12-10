export const DEV_MODULES = ["ui", "canvas", "filter", "vision"] as const;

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
  {
    id: "vision",
    href: "/dev/vision",
    title: "Tách nền và dò mặt",
    shortLabel: "Vision",
    badge: "group-slot",
    statusLabel: "Chờ thử trên máy thật",
    description:
      "Chọn một ảnh, chạy MediaPipe tách nền và dò mặt ngay trong trình duyệt, thử cả GPU lẫn CPU, đo thời gian.",
    highlights: [
      "Thời gian tải model, tách nền, dò mặt",
      "Hình cắt nền trên ô caro để soi viền",
      "Sao chép kết quả để dán về cho nhóm",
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
