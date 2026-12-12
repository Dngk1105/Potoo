import * as React from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { readAdapterConfig } from "@/core/config";
import { Loading } from "@/core/ui";
import { isRoomUuid, PrejoinScreen } from "@/modules/room";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.metadata.roomJoin");
  return {
    title: t("title"),
  };
}

async function Prejoin({ params }: { params: Promise<{ id: string }> }) {
  const roomId = (await params).id.toLowerCase();
  if (!isRoomUuid(roomId)) notFound();
  await io();
  return <PrejoinScreen key={roomId} roomId={roomId} media={readAdapterConfig().media} />;
}

/** What an invite link opens. proxy.ts sends signed-out people to sign in and back here. */
export default function RoomDoorPage({ params }: { params: Promise<{ id: string }> }) {
  const t = useTranslations("shell.roomDoor");
  return (
    <React.Suspense fallback={<Loading label={t("loading")} />}>
      <Prejoin params={params} />
    </React.Suspense>
  );
}
