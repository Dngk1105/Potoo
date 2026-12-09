"use client";

import * as React from "react";
import Link from "next/link";
import { Images, LayoutGrid, Pencil } from "lucide-react";
import { Badge, Button } from "@/core/ui";
import {
  CameraPermissionDialog,
  DeviceButtons,
  InviteDialog,
  isReady,
  ParticipantTile,
  useRoom,
} from "@/modules/room";
import { BoothIntro } from "./booth-intro";
import { BoothSetup } from "./booth-setup";

const STATUS_LABELS = {
  connecting: "Đang kết nối",
  connected: "Đã kết nối",
  lost: "Mất kết nối",
  gone: "Bạn không còn trong room",
} as const;

/** The call, READY, and choosing the frame. Strip preview, people list and start come in C7. */
export function LobbyScreen() {
  const room = useRoom();
  const { status, info, isHost, presence, devices, deviceError, userId, connection } = room;
  const [choosing, setChoosing] = React.useState(false);
  const ready = isReady(presence[userId], info.boothVersion);
  const connected = status === "connected";

  if (isHost && (choosing || !info.frameId))
    return <BoothSetup onDone={() => setChoosing(false)} />;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
      <BoothIntro />
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="font-display text-xl font-semibold">{info.name || "Lobby"}</h1>
        <Badge variant="outline">PIN {info.pin}</Badge>
        <Badge variant={connected ? "secondary" : "destructive"} data-slot="call-status">
          {STATUS_LABELS[status]}
        </Badge>
        {status === "lost" ? (
          <Button type="button" size="sm" onClick={connection.rejoin}>
            Vào lại
          </Button>
        ) : null}
        <InviteDialog />
        {isHost ? (
          <Button type="button" size="sm" variant="outline" onClick={() => setChoosing(true)}>
            <LayoutGrid aria-hidden="true" />
            Đổi frame
          </Button>
        ) : null}
      </div>

      {info.frameId ? null : (
        <p className="text-sm text-muted-foreground">Host đang chọn frame. Chờ một chút nhé.</p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {info.members.map((member) => (
          <ParticipantTile key={member.userId} userId={member.userId} />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <DeviceButtons status={devices} onToggle={room.toggleDevice} />
        {/* No camera, no shot: such a person cannot be READY. */}
        <Button
          type="button"
          aria-pressed={ready}
          disabled={!connected || devices.camera !== "on" || !info.frameId}
          data-slot="ready-toggle"
          onClick={() => connection.setReady(!ready)}
        >
          {ready ? "Bỏ READY" : "READY"}
        </Button>
        <Button asChild variant="ghost">
          <Link href={`/room/${info.id}/gallery`}>
            <Images aria-hidden="true" />
            Gallery
          </Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href={`/room/${info.id}/studio`}>
            <Pencil aria-hidden="true" />
            Studio
          </Link>
        </Button>
      </div>

      <CameraPermissionDialog
        errorReason={deviceError}
        isRetrying={devices.camera === "starting"}
        onRetry={() => void connection.startDevice("camera")}
        onClose={connection.dismissDeviceError}
      />
    </main>
  );
}
