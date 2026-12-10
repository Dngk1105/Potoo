"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Images, LayoutGrid, Pencil } from "lucide-react";
import { Button, cn } from "@/core/ui";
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
  RoomBar,
  useRoom,
} from "@/modules/room";
import { unlockSound, useTheme } from "@/modules/theme";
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
      size="lg"
      className={cn(
        "flex-1 px-3 sm:flex-none sm:px-8",
        ready ? "bg-ready text-ready-ink hover:bg-ready/90" : "bg-sun text-sun-ink hover:bg-sun/90",
      )}
      data-slot="ready-toggle"
      onClick={() => {
        void unlockSound();
        connection.setReady(!ready);
        if (!ready) void measureFace();
      }}
    >
      {ready ? <Check aria-hidden="true" /> : null}
      {ready ? "Đã READY" : "READY"}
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

type RoomLinkProps = { href: string; icon: React.ReactNode; children: string };

/** Only the icon on a phone. */
function RoomLink({ href, icon, children }: RoomLinkProps) {
  return (
    <Button asChild size="sm" variant="ghost">
      <Link href={href}>
        {icon}
        <span className="sr-only sm:not-sr-only">{children}</span>
      </Link>
    </Button>
  );
}

/** The place of someone who could still come, like a sticker not found yet. */
function EmptySeat() {
  return (
    <div
      aria-hidden="true"
      className="flex aspect-4/3 items-center justify-center rounded-2xl border-4 border-dashed border-border font-display text-4xl text-border"
    >
      4
    </div>
  );
}

/** Small where the stage already shows everyone. */
function tileColumns(people: number, isShared: boolean): string {
  if (isShared) return "grid-cols-2 sm:grid-cols-4";
  return people > 1 ? "grid-cols-2" : "";
}

/** The call, the strip to come, READY, and the host's controls. */
export function LobbyScreen() {
  const room = useRoom();
  const { status, info, isHost, presence, devices, deviceError, userId, connection, camera } = room;
  const [choosing, setChoosing] = React.useState(false);
  const draft = useDraft();
  const isShared = info.mode === "shared";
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
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-3 px-4 pt-3 sm:gap-4 sm:px-6 sm:pt-5">
      <BoothIntro />
      <AgainInviteDialog />
      <RoomBar
        title={
          <h1 className="truncate font-display text-xl sm:text-2xl">{info.name || "Lobby"}</h1>
        }
        detail={
          <>
            <span className="font-semibold whitespace-nowrap tabular-nums">PIN {info.pin}</span>
            <span
              data-slot="call-status"
              className={cn("truncate", !connected && "font-semibold text-destructive")}
            >
              {STATUS_LABELS[status]}
            </span>
          </>
        }
      >
        {status === "lost" ? (
          <Button type="button" size="sm" onClick={connection.rejoin}>
            Vào lại
          </Button>
        ) : null}
        <RoomLink href={`/room/${info.id}/gallery`} icon={<Images aria-hidden="true" />}>
          Gallery
        </RoomLink>
        <RoomLink href={`/room/${info.id}/studio`} icon={<Pencil aria-hidden="true" />}>
          Studio
        </RoomLink>
        <PeopleDialog />
        <InviteDialog />
        <LeaveRoomButton />
      </RoomBar>

      {info.frameId ? null : (
        <p className="text-sm text-muted-foreground">Host đang chọn frame. Chờ một chút nhé.</p>
      )}

      {draft.frame && !draft.doc ? <FrameMismatch frame={draft.frame} /> : null}
      {info.session ? (
        <p className="rounded-xl bg-sun px-4 py-3 text-sm font-medium text-sun-ink">
          Nhóm đang chụp. Chờ xong session này rồi READY nhé.
        </p>
      ) : null}

      {isShared && draft.doc ? <StageEditor draft={draft} doc={draft.doc} /> : null}

      <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className={cn("grid gap-2 sm:gap-4", tileColumns(info.members.length, isShared))}>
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
            {info.members.length === 3 ? <EmptySeat /> : null}
          </div>
          <OwnLook />
        </div>
        <aside className="flex flex-col gap-3 rounded-2xl bg-card p-4 lg:w-80">
          <div className="flex items-center gap-2">
            <h2 className="min-w-0 flex-1 font-display text-lg">Strip sắp chụp</h2>
            {isHost ? (
              <Button type="button" size="sm" variant="outline" onClick={() => setChoosing(true)}>
                <LayoutGrid aria-hidden="true" />
                Đổi booth
              </Button>
            ) : null}
          </div>
          <DraftStrip draft={draft} />
        </aside>
      </div>

      <div className="sticky bottom-0 z-20 -mx-4 mt-auto flex items-center gap-2 border-t border-border bg-background px-4 pt-3 pb-4 sm:mx-0 sm:rounded-t-2xl sm:border-x">
        <DeviceButtons
          status={devices}
          onToggle={room.toggleDevice}
          flip={
            called ? undefined : { cameras: camera.cameras, onFlip: () => void room.flipCamera() }
          }
        />
        <div className="flex min-w-0 flex-1 gap-2 sm:justify-end">
          <ReadyButton />
          {isHost ? <StartDialog draft={draft} /> : null}
        </div>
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
