import * as React from "react";
import { RoomGallery } from "@/modules/gallery";

async function Gallery({ params }: { params: Promise<{ id: string }> }) {
  return <RoomGallery roomId={(await params).id.toLowerCase()} />;
}

export default function RoomGalleryPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <React.Suspense fallback={null}>
      <Gallery params={params} />
    </React.Suspense>
  );
}
