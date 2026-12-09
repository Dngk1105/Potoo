import type { Metadata } from "next";
import { StudioEditor } from "@/modules/studio";

export const metadata: Metadata = {
  title: "Chỉnh ảnh · Phô tô bút",
  description: "Tự chỉnh frame, bộ lọc, sticker trên strip cá nhân và lưu nháp hoặc xuất PNG.",
};

export default function StudioPage() {
  return <StudioEditor />;
}
