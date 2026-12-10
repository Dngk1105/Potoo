import * as React from "react";
import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { readAdapterConfig } from "@/core/config";
import { Loading } from "@/core/ui";
import { isRoomUuid, PrejoinScreen } from "@/modules/room";

export const metadata: Metadata = { title: "Vào room · Phô tô bút" };

async function Prejoin({ params }: { params: Promise<{ id: string }> }) {
  const roomId = (await params).id.toLowerCase();
  if (!isRoomUuid(roomId)) notFound();
  await io();
  return <PrejoinScreen key={roomId} roomId={roomId} media={readAdapterConfig().media} />;
}

/** What an invite link opens. proxy.ts sends signed-out people to sign in and back here. */
export default function RoomDoorPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <React.Suspense fallback={<Loading label="Đang mở room…" />}>
      <Prejoin params={params} />
    </React.Suspense>
  );
}
