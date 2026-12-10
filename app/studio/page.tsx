import * as React from "react";
import type { Metadata } from "next";
import { SavedStripStudio } from "@/modules/studio";

export const metadata: Metadata = {
  title: "Chỉnh ảnh · Phô tô bút",
  description: "Chỉnh chữ, sticker, frame trên strip của bạn và tải ảnh PNG.",
};

export default function StudioPage() {
  return (
    <React.Suspense fallback={null}>
      <SavedStripStudio galleryHref="/gallery" />
    </React.Suspense>
  );
}
