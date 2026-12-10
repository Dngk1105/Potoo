import type { Metadata } from "next";
import * as React from "react";
import { Loading } from "@/core/ui";
import { RoomGallery } from "@/modules/gallery";

export const metadata: Metadata = { title: "Gallery của room · Phô tô bút" };

async function Gallery({ params }: { params: Promise<{ id: string }> }) {
  return <RoomGallery roomId={(await params).id.toLowerCase()} />;
}

export default function RoomGalleryPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <React.Suspense fallback={<Loading label="Đang mở…" />}>
      <Gallery params={params} />
    </React.Suspense>
  );
}
