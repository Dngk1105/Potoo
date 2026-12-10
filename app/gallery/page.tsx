import type { Metadata } from "next";
import { PersonalGallery } from "@/modules/gallery";

export const metadata: Metadata = {
  title: "Gallery · Phô tô bút",
  description: "Các strip bạn đã lưu.",
};

export default function GalleryPage() {
  return <PersonalGallery />;
}
