"use client";

import Link from "next/link";
import { Camera, CameraOff, Images, Mic, MicOff, Pencil } from "lucide-react";
import { Badge, Button } from "@/core/ui";
import { CameraPermissionDialog, isReady, ParticipantTile, useRoom } from "@/modules/room";

const STATUS_LABELS = {
  connecting: "Đang kết nối",
  connected: "Đã kết nối",
  lost: "Mất kết nối",
  gone: "Bạn không còn trong room",
} as const;

/** The call and READY. Frame, strip preview, people list and the start button come in C7. */
export function LobbyScreen() {
  const { status, info, presence, devices, deviceError, userId, connection } = useRoom();
  const ready = isReady(presence[userId], info.boothVersion);
  const connected = status === "connected";
  const cameraOn = devices.camera === "on";
  const micOn = devices.mic === "on";

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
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
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {info.members.map((member) => (
          <ParticipantTile key={member.userId} userId={member.userId} />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          aria-pressed={cameraOn}
          disabled={devices.camera === "starting"}
          data-slot="camera-toggle"
          onClick={() => {
            if (cameraOn) connection.stopDevice("camera");
            else void connection.startDevice("camera");
          }}
        >
          {cameraOn ? <Camera aria-hidden="true" /> : <CameraOff aria-hidden="true" />}
          {cameraOn ? "Tắt cam" : "Bật cam"}
        </Button>
        <Button
          type="button"
          variant="outline"
          aria-pressed={micOn}
          disabled={devices.mic === "starting"}
          data-slot="mic-toggle"
          onClick={() => {
            if (micOn) connection.stopDevice("mic");
            else void connection.startDevice("mic");
          }}
        >
          {micOn ? <Mic aria-hidden="true" /> : <MicOff aria-hidden="true" />}
          {micOn ? "Tắt mic" : "Bật mic"}
        </Button>
        {/* No camera, no shot: such a person cannot be READY. */}
        <Button
          type="button"
          aria-pressed={ready}
          disabled={!connected || !cameraOn}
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
