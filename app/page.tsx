import { ArchiveLobbyHub } from "@/modules/room";

export default function HomePage() {
  return (
    <main data-slot="home-page" className="w-full">
      <ArchiveLobbyHub currentPath="/" />
    </main>
  );
}
