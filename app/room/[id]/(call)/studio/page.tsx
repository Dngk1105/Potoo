import type { Metadata } from "next";
import * as React from "react";
import { Loading } from "@/core/ui";
import { RoomStudio } from "./room-studio";

export const metadata: Metadata = { title: "Studio của room · Phô tô bút" };

export default function RoomStudioPage() {
  return (
    <React.Suspense fallback={<Loading label="Đang mở…" />}>
      <RoomStudio />
    </React.Suspense>
  );
}
