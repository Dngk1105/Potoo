import type { Metadata } from "next";
import { ArchiveLobbyHub } from "@/modules/room";

export const metadata: Metadata = {
  title: "Phòng chụp - Phô tô bút",
  description: "Tạo room tối đa 4 người hoặc nhập mã phòng / quét QR để vào phòng chờ duyệt.",
};

export default function RoomLobbyPage() {
  return (
    <main data-slot="room-lobby-page" className="w-full">
      <ArchiveLobbyHub currentPath="/room" />
    </main>
  );
}
