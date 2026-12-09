import type { Metadata } from "next";
import { GalleryView } from "@/modules/gallery";

export const metadata: Metadata = {
  title: "Thư viện ảnh · Phô tô bút",
  description: "Xem và mở lại các bản nháp strip cá nhân đã lưu để chỉnh ảnh riêng.",
};

export default function GalleryPage() {
  return <GalleryView />;
}
