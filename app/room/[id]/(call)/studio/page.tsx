import { EmptyState } from "@/core/ui";

// The studio itself comes in E1.
export default function RoomStudioPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-5 sm:px-6">
      <EmptyState headingAs="h1" title="Studio" description="Trình chỉnh strip sẽ mở ở đây." />
    </main>
  );
}
