import { EmptyState } from "@/core/ui";

// The gallery itself comes in C9.
export default function RoomGalleryPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-5 sm:px-6">
      <EmptyState headingAs="h1" title="Gallery của room" description="Chưa có strip nào." />
    </main>
  );
}
