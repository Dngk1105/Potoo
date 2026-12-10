import * as React from "react";
import { RoomStudio } from "./room-studio";

export default function RoomStudioPage() {
  return (
    <React.Suspense fallback={null}>
      <RoomStudio />
    </React.Suspense>
  );
}
