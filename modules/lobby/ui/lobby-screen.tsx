"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Images, LayoutGrid, Pencil } from "lucide-react";
import { Badge, Button, cn } from "@/core/ui";
import {
  findFace,
  LiveLook,
  LookPicker,
  NO_LOOK,
  ServerProcessing,
  warmUpFaces,
} from "@/modules/effects";
import {
  CameraPermissionDialog,
  DeviceButtons,
  InviteDialog,
  isReady,
  LeaveRoomButton,
  ParticipantTile,
  useRoom,
} from "@/modules/room";
import { useTheme } from "@/modules/theme";
import { BoothIntro } from "./booth-intro";
import { AgainInviteDialog } from "./again-invite-dialog";
import { useDraft } from "../state/use-draft";
import { BoothSetup } from "./booth-setup";
import { DraftStrip } from "./draft-strip";
import { FrameMismatch } from "./frame-mismatch";
import { StageEditor } from "./stage-editor";
import { PeopleDialog } from "./people-dialog";
import { StartDialog } from "./start-dialog";

const STATUS_LABELS = {
  connecting: "Đang kết nối",
  connected: "Đã kết nối",
  lost: "Mất kết nối",
  replaced: "Đang mở ở máy khác",
  gone: "Bạn không còn trong room",
} as const;

function ReadyButton() {
  const { status, info, presence, devices, userId, connection, changeLook } = useRoom();
  const ready = isReady(presence[userId], info.boothVersion);

  /** How large the person is in the picture. Kept as it is until they press READY again. */
  async function measureFace() {
    const video = connection.video(userId);
    const anchor = video && (await findFace(video));
    const look = connection.getSnapshot().presence[userId]?.look ?? NO_LOOK;
    if (anchor) changeLook({ ...look, anchor });
  }

  return (
    <Button
      type="button"
      aria-pressed={ready}
      // No camera, no shot: such a person cannot be READY.
      disabled={status !== "connected" || devices.camera !== "on" || !info.frameId}
      data-slot="ready-toggle"
      onClick={() => {
        connection.setReady(!ready);
        if (!ready) void measureFace();
      }}
    >
      {ready ? "Bỏ READY" : "READY"}
    </Button>
  );
}

/** How the person looks in the photos. */
function OwnLook() {
  const { status, info, presence, userId, changeLook } = useRoom();
  const { theme } = useTheme();
  const look = presence[userId]?.look;
  return (
    <>
      <LookPicker look={look} onChange={changeLook} suggested={theme?.manifest} />
      <ServerProcessing roomId={info.id} connected={status === "connected"} />
      {info.mode === "shared" ? (
        <Button
          type="button"
          size="sm"
          className="self-start"
          variant={look?.alone ? "default" : "outline"}
          aria-pressed={look?.alone ?? false}
          onClick={() => changeLook({ ...(look ?? NO_LOOK), alone: !look?.alone })}
        >
          Chỉ lấy mình tôi
        </Button>
      ) : null}
    </>
  );
}

/** The call, the strip to come, READY, and the host's controls. */
export function LobbyScreen() {
  const room = useRoom();
  const { status, info, isHost, presence, devices, deviceError, userId, connection, camera } = room;
  const [choosing, setChoosing] = React.useState(false);
  const draft = useDraft();
  const isShared = info.mode === "shared";
  // On a phone one column each would push READY off the screen.
  const isPair = info.members.length > 1;
  const connected = status === "connected";

  // Large to download, and everybody needs it at the first photo at the latest.
  React.useEffect(() => void warmUpFaces(), []);

  const router = useRouter();
  const called = info.session?.memberIds.includes(userId) ?? false;
  React.useEffect(() => {
    if (called) router.push(`/room/${info.id}/booth`);
  }, [called, router, info.id]);

  if (isHost && (choosing || !info.frameId))
    return <BoothSetup onDone={() => setChoosing(false)} />;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
      <BoothIntro />
      <AgainInviteDialog />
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
        <PeopleDialog />
        <LeaveRoomButton />
        {isHost ? (
          <Button type="button" size="sm" variant="outline" onClick={() => setChoosing(true)}>
            <LayoutGrid aria-hidden="true" />
            Đổi booth
          </Button>
        ) : null}
      </div>

      {info.frameId ? null : (
        <p className="text-sm text-muted-foreground">Host đang chọn frame. Chờ một chút nhé.</p>
      )}

      {draft.frame && !draft.doc ? <FrameMismatch frame={draft.frame} /> : null}
      {info.session ? (
        <p className="text-sm text-muted-foreground">
          Nhóm đang chụp. Chờ xong session này rồi READY nhé.
        </p>
      ) : null}

      {isShared && draft.doc ? <StageEditor draft={draft} doc={draft.doc} /> : null}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className={cn("grid flex-1 gap-3 sm:grid-cols-2", isPair && "grid-cols-2")}>
          {info.members.map((member) => (
            <LiveLook
              key={member.userId}
              look={presence[member.userId]?.look}
              video={connection.video(member.userId)}
              mirrored={member.userId === userId && camera.facing === "user"}
            >
              <ParticipantTile userId={member.userId} />
            </LiveLook>
          ))}
        </div>
        <aside className="flex flex-col gap-4 lg:w-64">
          <OwnLook />
          <DraftStrip draft={draft} />
        </aside>
      </div>

      <div className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center gap-2 border-t border-border bg-background px-4 py-2 sm:static sm:mx-0 sm:border-0 sm:px-0">
        <DeviceButtons
          status={devices}
          onToggle={room.toggleDevice}
          flip={
            called ? undefined : { cameras: camera.cameras, onFlip: () => void room.flipCamera() }
          }
        />
        <ReadyButton />
        {isHost ? <StartDialog draft={draft} /> : null}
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
