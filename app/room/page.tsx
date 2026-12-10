import type { Metadata } from "next";
import { NewRoomScreen } from "@/modules/room";

export const metadata: Metadata = { title: "Vào chụp · Phô tô bút" };

export default function RoomPage() {
  return <NewRoomScreen />;
}
