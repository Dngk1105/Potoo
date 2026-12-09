import type { Metadata } from "next";
import { NewRoomScreen } from "@/modules/room";

export const metadata: Metadata = { title: "Vào chụp · Phô tô bút" };

// Replaces /room in C11, when the old screens go.
export default function NewRoomPage() {
  return <NewRoomScreen />;
}
