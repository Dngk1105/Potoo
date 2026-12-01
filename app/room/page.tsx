import type { Metadata } from "next";
import { ArchiveLobbyHub } from "@/modules/room";

export const metadata: Metadata = {
  title: "Phòng chụp - Phô tô bút",
  description:
    "Tạo room chụp đơn, chụp đôi, chụp nhóm tối đa 8 người hoặc nhập mã phòng để tham gia.",
};

export default function RoomLobbyPage() {
  return (
    <main data-slot="room-lobby-page" className="w-full">
      <ArchiveLobbyHub currentPath="/room" />
    </main>
  );
}
