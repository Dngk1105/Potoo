"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { useFx, type FxShape } from "@/core/fx";
import {
  Badge,
  Button,
  cn,
  ProgressPill,
  ShapeIcon,
  spawnBurst,
  spawnCornerCannons,
  Viewfinder,
} from "@/core/ui";
import { findFace, LiveLook, lookForStage } from "@/modules/effects";
import { GroupStage } from "@/modules/group-slot";
import {
  CallDeviceErrors,
  CallStatus,
  DeviceButtons,
  LeaveRoomButton,
  ParticipantTile,
  RejoinButton,
  RoomBar,
  useRoom,
} from "@/modules/room";
import { shootersOfRound, StripView, type StripDoc, type StripSlot } from "@/modules/strip";
import {
  isSoundBlocked,
  subscribeSoundBlocked,
  unlockSound,
  themeFx,
  useOverlayUrl,
  useTheme,
} from "@/modules/theme";
import { poseOf } from "../logic/poses";
import type { Stage } from "../logic/stage";
import type { BoothSnapshot } from "../state/booth-run";
import { StuckRound } from "./stuck-round";

/** The translated lines for each stage; the caller looks them up, this file stays free of copy. */
type HeadlineCopy = { collecting: string; stuck: string; idle: string };

function headline(stage: Stage, copy: HeadlineCopy, poses?: readonly string[]): string {
  switch (stage.kind) {
    case "pose":
    case "countdown":
      return poseOf(stage.round, poses);
    case "collecting":
      return copy.collecting;
    case "stuck":
      return copy.stuck;
    default:
      return copy.idle;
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
  const t = useTranslations("booth.cancelSession");
  const { isHost } = useRoom();
  const [asking, setAsking] = React.useState(false);
  if (!isHost || !running) return null;
  if (!asking)
    return (
      <Button type="button" size="sm" variant="ghost" onClick={() => setAsking(true)}>
        {t("cancelButton")}
      </Button>
    );
  return (
    <span role="alert" className="flex items-center gap-1">
      <Button type="button" size="sm" variant="destructive" onClick={() => void onCancel()}>
        {t("confirmYes")}
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={() => setAsking(false)}>
        {t("confirmNo")}
      </Button>
    </span>
  );
}

/** For someone who cannot see the numbers. */
function spoken(stage: Stage, collected: string): string {
  if (stage.kind === "countdown") return String(stage.seconds);
  return stage.kind === "collecting" ? collected : "";
}

function Countdown({ stage, bounce, place }: { stage: Stage; bounce: boolean; place: string }) {
  if (stage.kind !== "countdown") return null;
  return (
    <div
      data-slot="countdown"
      className={cn("pointer-events-none absolute inset-0 z-10 flex", place)}
    >
      <span key={stage.seconds} className="relative rounded-full count-halo">
        {/* A themed shockwave behind each new number. */}
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-count-ring rounded-full border-4 border-primary motion-reduce:hidden"
        />
        <span
          className={cn(
            "relative flex size-[92px] animate-count-stamp items-center justify-center rounded-full border-[3.5px] border-toast bg-sun font-display text-6xl font-black text-sun-ink tabular-nums shadow-[0_5px_0_var(--toast)] motion-reduce:animate-none",
            bounce && "bg-primary text-primary-foreground",
          )}
        >
          {stage.seconds}
        </span>
      </span>
    </div>
  );
}

/** Confetti from the middle and the theme's shapes rain once, when it mounts: one per round, keyed by the round. */
function Shower() {
  const { theme } = useTheme();
  const { shower } = useFx();
  // The theme as the round starts; one loading later does not rain again.
  const [fx] = React.useState(() => themeFx(theme));
  React.useEffect(() => {
    shower({ ...fx.look, count: fx.burst });
    spawnBurst(window.innerWidth / 2, window.innerHeight / 2, "mega");
    spawnCornerCannons();
  }, [fx, shower]);
  return null;
}

/** The moment the photo is taken: a flash, and a shower of the theme's shapes. */
function Flash({ stage }: { stage: Stage }) {
  if (stage.kind !== "collecting") return null;
  return (
    <>
      <Shower key={stage.round} />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-40 animate-flash bg-sticker opacity-0 motion-reduce:hidden"
      />
    </>
  );
}

/** Frame state of one filmstrip cell. */
function cellClass(index: number, round: number): string {
  if (index + 1 < round) return "border-mint bg-mint-soft text-mint-ink";
  if (index + 1 === round) return "border-primary bg-accent text-foreground";
  return "border-dashed border-border-control bg-secondary text-muted-foreground";
}

/** Round x/y with dots, and a short roll of film, one numbered cell per round. */
function Filmstrip({ round, rounds, shape }: { round: number; rounds: number; shape: FxShape }) {
  const t = useTranslations("booth.roundDots");
  return (
    <div data-slot="filmstrip" className="mt-1 flex flex-wrap items-center gap-2">
      <ProgressPill
        done={round - 1}
        now={round - 1}
        total={rounds}
        label={t("roundOf", { round, rounds })}
      />
      <div
        aria-hidden="true"
        className="inline-flex items-center gap-1.5 rounded-xl border-2 border-border-control bg-card px-2.5 py-1 shadow-[0_2px_0_var(--border-control)]"
      >
        {Array.from({ length: rounds }, (_, index) => (
          <span
            key={index}
            className={cn(
              "flex h-[18px] w-6 items-center justify-center rounded-[5px] border-[1.5px] text-[10px] font-extrabold tabular-nums",
              cellClass(index, round),
            )}
          >
            {index + 1 < round ? (
              <ShapeIcon
                shape={shape}
                className="size-3 animate-film-stamp motion-reduce:animate-none"
              />
            ) : (
              index + 1
            )}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The camera frame kicks back at the moment of the shot. */
function recoilClass(stage: Stage): string | undefined {
  return stage.kind === "collecting" ? "animate-recoil motion-reduce:animate-none" : undefined;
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
  return "items-start justify-center px-2 pt-12";
}

const NEUTRAL_SLOT = { box: "fill-secondary stroke-none", ink: "fill-muted-foreground" } as const;

/** The strip so far. */
function HalfStrip({ snapshot }: { snapshot: BoothSnapshot }) {
  const t = useTranslations("booth.halfStrip");
  const { info } = useRoom();
  const assetUrl = useOverlayUrl();
  const { session, shotUrls, maskUrls } = snapshot;
  if (!session) return null;
  const label = (slot: StripSlot) => {
    if (slot.layers.length > 1)
      return [t("everyone"), t("roundLabel", { round: slot.round })] as const;
    const owner = slot.layers[0]?.shot?.userId;
    const name = info.members.find(({ userId }) => userId === owner)?.name ?? "";
    return [name, t("roundLabel", { round: slot.round })] as const;
  };
  return (
    <aside className="lg:w-64">
      <StripView
        doc={session.doc}
        shotUrls={shotUrls}
        maskUrls={maskUrls}
        assetUrl={assetUrl}
        slotLabel={label}
        slotTone={() => NEUTRAL_SLOT}
        className="mx-auto h-40 w-auto max-w-full rounded-md shadow-md lg:h-auto lg:max-h-[70dvh] lg:w-full"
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
  const t = useTranslations("booth.boothStage");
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
  const shape: FxShape = theme?.manifest.fx?.look.shapes[0] ?? "star";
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
      className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-3 px-4 py-3 sm:gap-4 sm:px-6 sm:py-5 min-[2400px]:max-w-[1680px]"
    >
      <Flash stage={stage} />
      <RoomBar
        trailing={<LeaveRoomButton />}
        title={
          <h1 aria-live="polite" className="font-display text-xl leading-tight sm:text-4xl">
            {headline(
              stage,
              {
                collecting: t("headlineCollecting"),
                stuck: t("headlineStuck"),
                idle: t("headlineIdle"),
              },
              theme?.manifest.poses,
            )}
          </h1>
        }
        detail={
          <>
            {session && "round" in stage ? (
              <Filmstrip round={stage.round} rounds={session.rounds} shape={shape} />
            ) : null}
            {status === "connected" ? null : <CallStatus />}
          </>
        }
      >
        {turnName ? (
          <Badge data-slot="turn-of" variant="default" className="px-3 py-1.5 text-sm">
            {turn === self ? t("turnOfSelf", { name: turnName }) : t("turnOf", { name: turnName })}
          </Badge>
        ) : null}
        <RejoinButton />
        <CancelSession running={session !== null && "round" in stage} onCancel={onCancel} />
      </RoomBar>
      <p role="status" aria-live="assertive" className="sr-only">
        {spoken(stage, t("spokenCollected"))}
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
          className="rounded-xl border-2 border-destructive bg-accent p-4 text-sm font-medium text-accent-foreground"
        >
          {t("cameraMissed")}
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
              recoilClass(stage),
              boothColumns(people.length, slot !== null),
            )}
          >
            {people.map(({ userId }) => (
              <div
                key={userId}
                data-turn={turn === null ? undefined : userId === turn}
                className={cn(
                  "relative rounded-2xl",
                  turn !== null && (userId === turn ? "ring-4 ring-primary" : "opacity-50"),
                )}
              >
                <LiveLook
                  look={presence[userId]?.look}
                  video={connection.video(userId)}
                  mirrored={userId === self && camera.facing === "user"}
                >
                  <ParticipantTile
                    userId={userId}
                    compact={slot !== null}
                    media={<Viewfinder shape={shape} live={"round" in stage} />}
                  />
                </LiveLook>
              </div>
            ))}
            {slot ? null : countdown}
          </div>
        </div>
        <HalfStrip snapshot={snapshot} />
      </div>

      {/* On a phone the controls sit at the bottom, under the thumb. */}
      <div className="sticky bottom-0 z-20 -mx-4 mt-auto flex flex-wrap gap-2 border-t-2 border-border bg-background/95 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:mt-0 sm:border-0 sm:bg-transparent sm:p-0">
        <DeviceButtons status={devices} onToggle={toggleDevice} />
        {soundBlocked ? (
          <Button
            type="button"
            variant="outline"
            data-slot="unlock-sound"
            onClick={() => void unlockSound()}
          >
            {t("unlockSound")}
          </Button>
        ) : null}
      </div>
      <CallDeviceErrors />
    </main>
  );
}
