import * as React from "react";
import { io } from "next/cache";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { createSupabaseServerAuthClient } from "@/core/adapters";
import { readAdapterConfig } from "@/core/config";
import { Button, EmptyState } from "@/core/ui";
import { CallDock, fetchRoomInfo, isRoomUuid, RoomProvider, type RoomInfo } from "@/modules/room";

type CallLayoutProps = { children: React.ReactNode; params: Promise<{ id: string }> };
type Access = { userId: string; info: RoomInfo };

function AccessError({ title, description }: { title: string; description: string }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12">
      <EmptyState
        headingAs="h1"
        tone="destructive"
        icon={<ShieldAlert className="size-6" aria-hidden="true" />}
        title={title}
        description={description}
        action={
          <Button asChild variant="pill">
            <Link href="/room">Quay về sảnh phòng</Link>
          </Button>
        }
      />
    </main>
  );
}

/** Null when the signed-in user is not in the room. Throws when Supabase does not answer. */
async function checkAccess(roomId: string): Promise<Access | null> {
  const cookieStore = await cookies();
  const supabase = createSupabaseServerAuthClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    {
      getAll: () => cookieStore.getAll(),
      setAll: () => {
        // Server Components cannot set cookies; proxy.ts refreshes them.
      },
    },
  );
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    const next = encodeURIComponent(`/room/${roomId}/lobby-next`);
    redirect(`/login?next=${next}`);
  }
  const info = await fetchRoomInfo(supabase, roomId);
  return info && { userId: data.user.id, info };
}

async function Call({ children, params }: CallLayoutProps) {
  const roomId = (await params).id.toLowerCase();
  await io();
  const access = isRoomUuid(roomId) ? await checkAccess(roomId) : null;
  if (!access || access.info.status === "ended")
    return (
      <AccessError
        title={access ? "Room đã kết thúc" : "Bạn chưa vào room này"}
        description={
          access
            ? "Tạo room mới để chụp tiếp."
            : "Vào bằng mã PIN hoặc link mời trước, hoặc room không còn tồn tại."
        }
      />
    );

  return (
    <RoomProvider
      key={access.info.id}
      userId={access.userId}
      initialInfo={access.info}
      media={readAdapterConfig().media}
    >
      {children}
      <CallDock lobbyHref={`/room/${access.info.id}/lobby-next`} />
    </RoomProvider>
  );
}

/**
 * The call lives here so that it survives going between lobby, gallery and studio. These pages must
 * be reached with <Link> or router.push: a full page load drops the call.
 */
export default function CallLayout({ children, params }: CallLayoutProps) {
  return (
    <React.Suspense fallback={<p className="p-6 text-muted-foreground">Đang mở room…</p>}>
      <Call params={params}>{children}</Call>
    </React.Suspense>
  );
}
