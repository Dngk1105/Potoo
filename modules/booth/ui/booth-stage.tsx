"use client";

import * as React from "react";
import { Badge, Button, cn } from "@/core/ui";
import { findFace, LiveLook, lookForStage } from "@/modules/effects";
import { GroupStage } from "@/modules/group-slot";
import {
  CallDeviceErrors,
  CallStatus,
  DeviceButtons,
  LeaveRoomButton,
  ParticipantTile,
  personFill,
  RejoinButton,
  RoomBar,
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

/** The host can stop a session that was started by mistake. Asks first. */
function CancelSession({
  running,
  onCancel,
}: {
  running: boolean;
  onCancel: () => Promise<boolean>;
}) {
  const { isHost } = useRoom();
  const [asking, setAsking] = React.useState(false);
  if (!isHost || !running) return null;
  if (!asking)
    return (
      <Button type="button" size="sm" variant="ghost" onClick={() => setAsking(true)}>
        Huỷ session
      </Button>
    );
  return (
    <span role="alert" className="flex items-center gap-1">
      <Button type="button" size="sm" variant="destructive" onClick={() => void onCancel()}>
        Huỷ thật
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={() => setAsking(false)}>
        Không
      </Button>
    </span>
  );
}

/** For someone who cannot see the numbers. */
function spoken(stage: Stage): string {
  if (stage.kind === "countdown") return String(stage.seconds);
  return stage.kind === "collecting" ? "Đã chụp" : "";
}

function Countdown({ stage, bounce, place }: { stage: Stage; bounce: boolean; place: string }) {
  if (stage.kind !== "countdown") return null;
  return (
    <div
      data-slot="countdown"
      className={cn("pointer-events-none absolute inset-0 z-10 flex", place)}
    >
      <span
        key={stage.seconds}
        className={cn(
          "flex size-24 animate-pop items-center justify-center rounded-full border-4 border-sticker bg-sun font-display text-6xl text-sun-ink tabular-nums shadow-xl motion-reduce:animate-none sm:size-36 sm:border-8 sm:text-8xl",
          bounce && "bg-primary text-primary-foreground",
        )}
      >
        {stage.seconds}
      </span>
    </div>
  );
}

/** The moment the photo is taken. */
function Flash({ stage }: { stage: Stage }) {
  if (stage.kind !== "collecting") return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 animate-flash bg-sticker opacity-0 motion-reduce:hidden"
    />
  );
}

function RoundDots({ round, rounds }: { round: number; rounds: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="sr-only">
        Round {round}/{rounds}
      </span>
      {Array.from({ length: rounds }, (_, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={cn(
            "h-2 rounded-full",
            index + 1 === round ? "w-6 bg-primary" : "w-2",
            index + 1 < round && "bg-ready",
            index + 1 > round && "bg-border",
          )}
        />
      ))}
    </div>
  );
}

/** In "shared" mode: the slot that this round fills. */
function sharedSlot(doc: StripDoc, round: number) {
  const slot = doc.slots.find((one) => one.round === round);
  return doc.mode === "shared" && slot ? { doc, index: slot.index } : null;
}

/**
 * Columns for the videos, and how wide they may be together so that all of them fit on the screen
 * without scrolling. Two people on a phone: one above the other.
 */
function boothColumns(people: number, isShared: boolean): string {
  if (isShared) return "grid-cols-4";
  if (people === 2)
    return "max-w-[calc((100dvh-19rem)*0.66)] sm:max-w-[calc((100dvh-13rem)*2.66)] sm:grid-cols-2";
  const oneOrFour = "max-w-[calc((100dvh-19rem)*1.33)] sm:max-w-[calc((100dvh-13rem)*1.33)]";
  return people > 2 ? `${oneOrFour} grid-cols-2` : oneOrFour;
}

/** Where the countdown goes: at the top, where the lens is, so that eyes go up and not sideways. */
function countdownPlace(): string {
  return "items-start justify-center p-2";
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
        slotTone={({ layers }) => {
          const owner = layers.length === 1 ? layers[0]?.shot?.userId : undefined;
          return owner === undefined ? undefined : personFill(info.members, owner);
        }}
        className="mx-auto h-28 w-auto max-w-full rounded-md shadow-md lg:h-auto lg:max-h-[70dvh] lg:w-full"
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
    status,
    info,
    devices,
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

  const countdown = (
    <Countdown
      stage={stage}
      bounce={theme?.manifest.countdown === "bounce"}
      place={countdownPlace()}
    />
  );

  return (
    <main
      data-slot="booth"
      data-stage={stage.kind}
      className="flex w-full flex-1 flex-col gap-3 px-4 py-3 sm:gap-4 sm:px-6 sm:py-5"
    >
      <Flash stage={stage} />
      <RoomBar
        title={
          <h1 aria-live="polite" className="font-display text-2xl leading-tight sm:text-4xl">
            {headline(stage, theme?.manifest.poses)}
          </h1>
        }
        detail={
          <>
            {session && session.rounds > 1 && "round" in stage ? (
              <RoundDots round={stage.round} rounds={session.rounds} />
            ) : null}
            {status === "connected" ? null : <CallStatus />}
          </>
        }
      >
        {turnName ? (
          <Badge data-slot="turn-of" variant="default" className="px-3 py-1.5 text-sm">
            Tới lượt {turnName}
            {turn === self ? " (bạn)" : ""}
          </Badge>
        ) : null}
        <RejoinButton />
        <CancelSession running={session !== null && "round" in stage} onCancel={onCancel} />
        <LeaveRoomButton />
      </RoomBar>
      <p role="status" aria-live="assertive" className="sr-only">
        {spoken(stage)}
      </p>

      {stage.kind === "stuck" ? (
        <StuckRound
          missing={stage.missing}
          retrying={retrying}
          onRetry={onRetry}
          onCancel={onCancel}
        />
      ) : null}
      {cameraMissed ? (
        <p
          role="alert"
          className="rounded-xl bg-destructive px-4 py-3 text-sm font-medium text-destructive-foreground"
        >
          Cam của bạn đang tắt nên chưa chụp được. Bật cam rồi chờ host chụp lại.
        </p>
      ) : null}

      <div className="flex flex-col gap-3 lg:flex-1 lg:flex-row lg:items-center lg:gap-6">
        <div className="relative w-full flex-1">
          {slot ? (
            <div className="relative">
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
                className="mx-auto mb-3 max-h-[64dvh] w-auto max-w-full"
              />
              {countdown}
            </div>
          ) : null}
          <div
            className={cn(
              "relative mx-auto grid w-full gap-2 sm:gap-4",
              boothColumns(people.length, slot !== null),
            )}
          >
            {people.map(({ userId }) => (
              <div
                key={userId}
                data-turn={turn === null ? undefined : userId === turn}
                className={cn(
                  "rounded-2xl",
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
            {slot ? null : countdown}
          </div>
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
      </div>
      <CallDeviceErrors />
    </main>
  );
}
