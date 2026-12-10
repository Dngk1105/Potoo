import * as React from "react";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { createSupabaseServerAuthClient } from "@/core/adapters";
import { readAdapterConfig } from "@/core/config";
import type { ParticipantRole } from "@/core/contracts";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  RoomNavigationUnlock,
} from "@/core/ui";
import {
  RoomLobbyFlow,
  getRoomFramePreset,
  isRoomUuid,
  normalizeRoomFlowStep,
  normalizeRoomMode,
  parseRoomSyncSettings,
  resolveAuthoritativeFlowStep,
  sanitizeRoomSettingsRecord,
  type RoomStatusValue,
} from "@/modules/room";

export const metadata: Metadata = {
  title: "Phòng chụp · Phô tô bút",
  description:
    "Luồng chụp ảnh 1 chiều: Cấu hình phòng, Phòng chờ kiểm tra camera, Lobby 3 cột, Chụp ảnh và Kết thúc.",
};

function readSingleQueryParam(value: string | string[] | undefined): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0];
  return undefined;
}

function RoomLobbyFallback() {
  return (
    <main
      data-slot="room-lobby-skeleton"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-5 sm:px-6 sm:py-7"
    >
      <div className="h-14 w-full animate-pulse rounded-xl border border-border bg-card" />
      <Card variant="elevated" className="w-full animate-pulse">
        <CardHeader className="space-y-3">
          <div className="h-5 w-36 rounded-full bg-muted" />
          <div className="h-8 w-64 rounded-md bg-muted" />
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="h-52 rounded-xl bg-muted" />
          <div className="h-52 rounded-xl bg-muted" />
          <div className="h-52 rounded-xl bg-muted" />
          <div className="h-52 rounded-xl bg-muted" />
        </CardContent>
      </Card>
    </main>
  );
}

function RoomLobbyAccessError({
  badge,
  title,
  description,
  actionHref,
  actionLabel,
}: {
  badge: string;
  title: string;
  description: string;
  actionHref: string;
  actionLabel: string;
}) {
  return (
    <main
      data-slot="room-lobby-error"
      className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12"
    >
      <RoomNavigationUnlock />
      <EmptyState
        headingAs="h1"
        tone="destructive"
        icon={<ShieldAlert className="size-6" aria-hidden="true" />}
        badge={<Badge variant="destructive">{badge}</Badge>}
        title={title}
        description={description}
        action={
          <Button asChild variant="pill">
            <Link href={actionHref}>{actionLabel}</Link>
          </Button>
        }
      />
    </main>
  );
}

async function RoomLobbyContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;

  const rawRoomId = decodeURIComponent(id).trim();
  const queryModeParam = readSingleQueryParam(query.mode);
  const identity = readSingleQueryParam(query.identity);
  const stepParam = readSingleQueryParam(query.step);
  const frameParam = readSingleQueryParam(query.frame);
  const frameId = getRoomFramePreset(frameParam).id;

  if (!isRoomUuid(rawRoomId)) {
    return (
      <RoomLobbyAccessError
        badge="Lỗi 400"
        title="Định dạng Room ID không hợp lệ"
        description="Route vào phòng chụp phải dùng UUID riêng của room, không dùng mã PIN 6 số."
        actionHref="/room"
        actionLabel="Quay về sảnh phòng"
      />
    );
  }

  const normalizedRoomId = rawRoomId.toLowerCase();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12">
        <RoomNavigationUnlock />
        <EmptyState
          headingAs="h1"
          tone="destructive"
          icon={<AlertTriangle className="size-6" aria-hidden="true" />}
          badge={<Badge variant="destructive">Lỗi 503</Badge>}
          title="Chưa cấu hình Supabase"
          description="Thiếu NEXT_PUBLIC_SUPABASE_URL hoặc NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY trong môi trường."
          action={
            <Button asChild variant="pill">
              <Link href="/room">Quay về sảnh phòng</Link>
            </Button>
          }
        />
      </main>
    );
  }

  await io();

  const adapterConfig = readAdapterConfig();
  const cookieStore = await cookies();
  const supabase = createSupabaseServerAuthClient(supabaseUrl, supabaseKey, {
    getAll: () => cookieStore.getAll(),
    setAll: () => {
      // Server Components cannot mutate response cookies; proxy.ts refreshes auth cookies.
    },
  });

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    redirect(`/login?next=${encodeURIComponent(`/room/${normalizedRoomId}/lobby`)}`);
  }

  const user = authData.user;

  const [roomRes, memberRes, sessionRes] = await Promise.all([
    supabase
      .from("rooms")
      .select("id, pin, host_id, status, frame_id, settings")
      .eq("id", normalizedRoomId)
      .maybeSingle(),
    supabase
      .from("room_members")
      .select("kicked_at")
      .eq("room_id", normalizedRoomId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("sessions")
      .select("id")
      .eq("room_id", normalizedRoomId)
      .is("ended_at", null)
      .not("started_at", "is", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (roomRes.error || memberRes.error) {
    return (
      <RoomLobbyAccessError
        badge="Lỗi 503"
        title="Không thể tải thông tin phòng từ máy chủ"
        description="Cơ sở dữ liệu tạm thời không phản hồi. Kiểm tra kết nối và thử tải lại."
        actionHref="/room"
        actionLabel="Quay về sảnh phòng"
      />
    );
  }

  if (memberRes.data?.kicked_at) {
    return (
      <RoomLobbyAccessError
        badge="Lỗi 403"
        title="Host đã mời bạn ra khỏi phòng"
        description="Tài khoản của bạn không thể vào lại room này sau khi đã bị kick."
        actionHref="/room"
        actionLabel="Quay về sảnh phòng"
      />
    );
  }

  if (!roomRes.data || !memberRes.data) {
    return (
      <RoomLobbyAccessError
        badge="Lỗi 403 / 404"
        title="Bạn chưa tham gia room hoặc room không tồn tại"
        description="Hãy tham gia room qua mã PIN hoặc link mời trước khi vào màn lobby."
        actionHref={`/room?roomId=${encodeURIComponent(normalizedRoomId)}`}
        actionLabel="Tham gia room này"
      />
    );
  }

  const room = roomRes.data;
  const serverRole: ParticipantRole = room.host_id === user.id ? "host" : "member";
  const roomStatus: RoomStatusValue =
    room.status === "locked" || room.status === "editing" || room.status === "ended"
      ? room.status
      : "open";
  const rawRoomSettings = sanitizeRoomSettingsRecord(room.settings);
  const syncedSettings = parseRoomSyncSettings(rawRoomSettings);
  const resolvedMode =
    syncedSettings.roomMode ?? (queryModeParam ? normalizeRoomMode(queryModeParam) : "group");
  const defaultStep = serverRole === "host" && !syncedSettings.configLocked ? "config" : "lobby";
  const requestedStep = stepParam ? normalizeRoomFlowStep(stepParam, defaultStep) : undefined;
  // Enforce one-way flow even on reload: authoritative synced flowStep overrides stale ?step= query params,
  // members never enter host config, and locked rooms never regress back to config.
  const resolvedStep = resolveAuthoritativeFlowStep({
    role: serverRole,
    syncedFlowStep: syncedSettings.flowStep,
    configLocked: Boolean(syncedSettings.configLocked),
    requestedStep,
  });
  const resolvedFrameId = frameParam
    ? frameId
    : getRoomFramePreset(syncedSettings.framePresetId).id;

  return (
    <RoomLobbyFlow
      roomId={room.id}
      roomPin={room.pin}
      mode={resolvedMode}
      currentUserId={user.id}
      initialRole={serverRole}
      initialHostId={room.host_id}
      initialIsLocked={roomStatus === "locked"}
      initialIsKicked={false}
      initialRoomStatus={roomStatus}
      initialSessionId={sessionRes.data?.id ?? null}
      initialIdentity={identity}
      initialStep={resolvedStep}
      initialFrameId={resolvedFrameId}
      initialRoomSettings={syncedSettings}
      initialRawRoomSettings={rawRoomSettings}
      adapterConfig={adapterConfig}
    />
  );
}

export default function RoomLobbyPage({ params, searchParams }: PageProps<"/room/[id]/lobby">) {
  return (
    <React.Suspense fallback={<RoomLobbyFallback />}>
      <RoomLobbyContent params={params} searchParams={searchParams} />
    </React.Suspense>
  );
}
