"use client";

import * as React from "react";
import { Badge, Button, cn } from "@/core/ui";
import { findFace, LiveLook, lookForStage } from "@/modules/effects";
import { GroupStage } from "@/modules/group-slot";
import {
  CameraPermissionDialog,
  DeviceButtons,
  LeaveRoomButton,
  ParticipantTile,
  useRoom,
} from "@/modules/room";
import { shootersOfRound, StripView, type StripDoc, type StripSlot } from "@/modules/strip";
import {
  isSoundBlocked,
  subscribeSoundBlocked,
  unlockSound,
  useOverlayUrl,
  useTheme,
} from "@/modules/theme";
import { poseOf } from "../logic/poses";
import type { Stage } from "../logic/stage";
import type { BoothSnapshot } from "../state/booth-run";
import { StuckRound } from "./stuck-round";

function headline(stage: Stage, poses?: readonly string[]): string {
  switch (stage.kind) {
    case "pose":
    case "countdown":
      return poseOf(stage.round, poses);
    case "collecting":
      return "Đang gom ảnh của mọi người…";
    case "stuck":
      return "Round này chưa đủ ảnh";
    default:
      return "Chuẩn bị nhé…";
  }
}

function Countdown({ stage, bounce }: { stage: Stage; bounce: boolean }) {
  if (stage.kind !== "countdown") return null;
  return (
    <div
      data-slot="countdown"
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
    >
      <span
        className={cn(
          "flex size-28 items-center justify-center rounded-full bg-background/80 font-display text-7xl font-bold",
          bounce &&
            "size-36 animate-bounce bg-primary text-primary-foreground motion-reduce:animate-none",
        )}
      >
        {stage.seconds}
      </span>
    </div>
  );
}

/** In "shared" mode: the slot that this round fills. */
function sharedSlot(doc: StripDoc, round: number) {
  const slot = doc.slots.find((one) => one.round === round);
  return doc.mode === "shared" && slot ? { doc, index: slot.index } : null;
}

/** The strip so far. */
function HalfStrip({ snapshot }: { snapshot: BoothSnapshot }) {
  const { info } = useRoom();
  const assetUrl = useOverlayUrl();
  const { session, shotUrls, maskUrls } = snapshot;
  if (!session) return null;
  const label = (slot: StripSlot) => {
    if (slot.layers.length > 1) return ["Cả nhóm", `Round ${slot.round}`] as const;
    const owner = slot.layers[0]?.shot?.userId;
    const name = info.members.find(({ userId }) => userId === owner)?.name ?? "";
    return [name, `Round ${slot.round}`] as const;
  };
  return (
    <aside className="lg:w-64">
      <StripView
        doc={session.doc}
        shotUrls={shotUrls}
        maskUrls={maskUrls}
        assetUrl={assetUrl}
        slotLabel={label}
        className="mx-auto h-96 w-auto max-w-full"
      />
    </aside>
  );
}

export type BoothStageProps = {
  snapshot: BoothSnapshot;
  onRetry: () => Promise<boolean>;
  onCancel: () => Promise<boolean>;
};

export function BoothStage({ snapshot, onRetry, onCancel }: BoothStageProps) {
  const {
    info,
    devices,
    deviceError,
    toggleDevice,
    connection,
    presence,
    userId: self,
    camera,
  } = useRoom();
  const { stage, session, cameraMissed, retrying } = snapshot;
  const soundBlocked = React.useSyncExternalStore(
    subscribeSoundBlocked,
    isSoundBlocked,
    isSoundBlocked,
  );
  const slot = session && "round" in stage ? sharedSlot(session.doc, stage.round) : null;
  const { theme } = useTheme();
  // "turns": one person takes the round, and everybody sees who.
  const turn =
    session && "round" in stage && session.doc.mode === "turns"
      ? (shootersOfRound(session.doc, stage.round)[0] ?? null)
      : null;
  const turnName = info.members.find(({ userId }) => userId === turn)?.name ?? null;
  const people = info.members.filter(
    ({ userId }) => !session || session.memberIds.includes(userId),
  );

  return (
    <main
      data-slot="booth"
      data-stage={stage.kind}
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h1 aria-live="polite" className="font-display text-xl font-semibold">
          {headline(stage, theme?.manifest.poses)}
        </h1>
        {session && "round" in stage ? (
          <Badge variant="secondary">
            Round {stage.round}/{session.rounds}
          </Badge>
        ) : null}
        {turnName ? (
          <Badge data-slot="turn-of" variant="default">
            Tới lượt {turnName}
          </Badge>
        ) : null}
      </div>

      {stage.kind === "stuck" ? (
        <StuckRound
          missing={stage.missing}
          retrying={retrying}
          onRetry={onRetry}
          onCancel={onCancel}
        />
      ) : null}
      {cameraMissed ? (
        <p role="alert" className="text-sm text-destructive">
          Cam của bạn đang tắt nên chưa chụp được. Bật cam rồi chờ host chụp lại.
        </p>
      ) : null}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="relative flex-1">
          {slot ? (
            <GroupStage
              doc={slot.doc}
              slotIndex={slot.index}
              people={people.map(({ userId }) => ({
                userId,
                video: connection.video(userId),
                processed: connection.processedVideo(userId),
                ...lookForStage(presence[userId]?.look),
              }))}
              findFace={findFace}
              className="mx-auto mb-3 max-h-[60dvh] w-auto max-w-full"
            />
          ) : null}
          <div className={cn("grid gap-3", slot ? "grid-cols-4" : "grid-cols-2")}>
            {people.map(({ userId }) => (
              <div
                key={userId}
                data-turn={turn === null ? undefined : userId === turn}
                className={cn(
                  "rounded-lg",
                  turn !== null && (userId === turn ? "ring-4 ring-primary" : "opacity-50"),
                )}
              >
                <LiveLook
                  look={presence[userId]?.look}
                  video={connection.video(userId)}
                  mirrored={userId === self && camera.facing === "user"}
                >
                  <ParticipantTile userId={userId} compact={slot !== null} />
                </LiveLook>
              </div>
            ))}
          </div>
          <Countdown stage={stage} bounce={theme?.manifest.countdown === "bounce"} />
        </div>
        <HalfStrip snapshot={snapshot} />
      </div>

      <div className="flex flex-wrap gap-2">
        <DeviceButtons status={devices} onToggle={toggleDevice} />
        {soundBlocked ? (
          <Button
            type="button"
            variant="outline"
            data-slot="unlock-sound"
            onClick={() => void unlockSound()}
          >
            Bật tiếng
          </Button>
        ) : null}
        <LeaveRoomButton />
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
