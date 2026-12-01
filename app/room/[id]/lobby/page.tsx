import * as React from "react";
import type { Metadata } from "next";
import { Card, CardContent, CardHeader } from "@/core/ui";
import {
  RoomLobbyFlow,
  formatRoomCode,
  getRoomFramePreset,
  normalizeParticipantRole,
  normalizeRoomFlowStep,
  normalizeRoomMode,
} from "@/modules/room";

export const metadata: Metadata = {
  title: "Lobby · Phô tô bút",
  description:
    "Luồng chụp ảnh 3 bước (Chọn khung ảnh, Chụp ảnh, Tải về máy) chạy với mock RoomPort và MediaSource.",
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

async function RoomLobbyContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;

  const roomId = formatRoomCode(decodeURIComponent(id));
  const mode = normalizeRoomMode(readSingleQueryParam(query.mode));
  const role = normalizeParticipantRole(readSingleQueryParam(query.role));
  const identity = readSingleQueryParam(query.identity);
  const step = normalizeRoomFlowStep(readSingleQueryParam(query.step));
  const frameParam = readSingleQueryParam(query.frame);
  const frameId = getRoomFramePreset(frameParam).id;

  return (
    <RoomLobbyFlow
      roomId={roomId}
      mode={mode}
      initialRole={role}
      initialIdentity={identity}
      initialStep={step}
      initialFrameId={frameId}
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
