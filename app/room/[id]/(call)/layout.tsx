import * as React from "react";
import { io } from "next/cache";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { createSupabaseServerAuthClient } from "@/core/adapters";
import { readAdapterConfig } from "@/core/config";
import { Button, EmptyState, Loading } from "@/core/ui";
import {
  CallDock,
  CallGate,
  fetchRoomInfo,
  isRoomUuid,
  JoinRequests,
  RoomProvider,
  type RoomInfo,
} from "@/modules/room";
import { RoomSteps } from "./room-steps";
import { RoomTheme } from "./room-theme";

type CallLayoutProps = { children: React.ReactNode; params: Promise<{ id: string }> };
type Access = { userId: string; info: RoomInfo };

function AccessError({ title, description }: { title: string; description: string }) {
  const t = useTranslations("shell.call");
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12">
      <EmptyState
        headingAs="h1"
        tone="destructive"
        icon={<ShieldAlert className="size-6" aria-hidden="true" />}
        title={title}
        description={description}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link href="/gallery">{t("openGallery")}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/room">{t("otherRoom")}</Link>
            </Button>
          </div>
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
    const next = encodeURIComponent(`/room/${roomId}`);
    redirect(`/login?next=${next}`);
  }
  const info = await fetchRoomInfo(supabase, roomId);
  return info && { userId: data.user.id, info };
}

async function Call({ children, params }: CallLayoutProps) {
  const t = await getTranslations("shell.call");
  const roomId = (await params).id.toLowerCase();
  await io();
  if (!isRoomUuid(roomId)) notFound();
  const access = await checkAccess(roomId);
  // Not in yet, or kicked: the door says what is possible.
  if (!access) redirect(`/room/${roomId}`);
  if (access.info.status === "ended")
    return <AccessError title={t("endedTitle")} description={t("endedDescription")} />;

  return (
    <RoomProvider
      key={access.info.id}
      userId={access.userId}
      initialInfo={access.info}
      media={readAdapterConfig().media}
    >
      <CallGate>
        <RoomTheme>
          {/* One sticky block, so that the steps never cover the join requests. */}
          <div className="sticky top-0 z-40">
            <RoomSteps />
            <JoinRequests />
          </div>
          {children}
          <CallDock lobbyHref={`/room/${access.info.id}/lobby`} />
        </RoomTheme>
      </CallGate>
    </RoomProvider>
  );
}

/**
 * The call lives here so that it survives going between lobby, gallery and studio. These pages must
 * be reached with <Link> or router.push: a full page load drops the call.
 */
export default function CallLayout({ children, params }: CallLayoutProps) {
  const t = useTranslations("shell.call");
  return (
    <React.Suspense fallback={<Loading label={t("loading")} />}>
      <Call params={params}>{children}</Call>
    </React.Suspense>
  );
}
