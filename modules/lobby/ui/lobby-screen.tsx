"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Check, LayoutGrid } from "lucide-react";
import type { FxShape } from "@/core/fx";
import { Button, cn, ProgressPill, SeatDots, Viewfinder } from "@/core/ui";
import {
  findFace,
  LiveLook,
  WornLayer,
  LookPicker,
  NO_LOOK,
  ServerProcessing,
  warmUpFaces,
} from "@/modules/effects";
import {
  CallDeviceErrors,
  DeviceButtons,
  InviteSeat,
  isReady,
  ParticipantTile,
  RoomHeader,
  useRoom,
} from "@/modules/room";
import { unlockSound, useTheme } from "@/modules/theme";
import { BoothIntro } from "./booth-intro";
import { AgainInviteDialog } from "./again-invite-dialog";
import { lobbyWaitingFor } from "../logic/again-invite";
import { useDefaultFrame } from "../state/use-default-frame";
import { useDraft } from "../state/use-draft";
import { BoothSetup } from "./booth-setup";
import { DraftStrip } from "./draft-strip";
import { FrameMismatch } from "./frame-mismatch";
import { StageEditor } from "./stage-editor";
import { PeopleDialog } from "./people-dialog";
import { StartDialog } from "./start-dialog";
import { useItemFx } from "./use-item-fx";

function readyVariant(ready: boolean, isHost: boolean): "mint" | "outline" | "default" {
  if (ready) return "mint";
  return isHost ? "outline" : "default";
}

function ReadyButton() {
  const t = useTranslations("lobby.readyButton");
  const tBurst = useTranslations("lobby.burst");
  const { status, info, presence, devices, userId, isHost, connection, changeLook, toggleDevice } =
    useRoom();
  const ready = isReady(presence[userId], info.boothVersion);

  /** How large the person is in the picture. Kept as it is until they press READY again. */
  async function measureFace() {
    const video = connection.video(userId);
    const anchor = video && (await findFace(video));
    const look = connection.getSnapshot().presence[userId]?.look ?? NO_LOOK;
    if (anchor) changeLook({ ...look, anchor });
  }

  // No camera, no shot: such a person cannot be READY.
  if (status === "connected" && devices.camera !== "on")
    return (
      <Button
        type="button"
        size="lg"
        variant="outline"
        data-slot="camera-for-ready"
        className="min-w-0 flex-1 border-mango-deep bg-mango-soft px-3 whitespace-normal text-mango-ink hover:bg-mango-soft max-sm:text-sm sm:flex-none sm:px-8 sm:whitespace-nowrap"
        disabled={devices.camera === "starting"}
        onClick={() => toggleDevice("camera")}
      >
        {devices.camera === "starting" ? t("cameraStarting") : t("cameraNeeded")}
      </Button>
    );
  return (
    <Button
      type="button"
      aria-pressed={ready}
      disabled={status !== "connected" || !info.frameId}
      size="lg"
      // The host starts the session, which is their own READY: one loud button is enough.
      variant={readyVariant(ready, isHost)}
      className="min-w-0 flex-1 px-3 whitespace-normal max-sm:text-sm sm:flex-none sm:px-8 sm:whitespace-nowrap"
      data-slot="ready-toggle"
      data-burst-label={ready ? undefined : tBurst("ready")}
      onClick={() => {
        void unlockSound();
        connection.setReady(!ready);
        if (!ready) void measureFace();
      }}
    >
      {ready ? <Check aria-hidden="true" /> : null}
      {ready ? t("readyDone") : t("ready")}
    </Button>
  );
}

/** How many of the group pressed READY. */
function ReadyPill() {
  const t = useTranslations("lobby.lobbyScreen");
  const { info, presence, online } = useRoom();
  const total = info.members.length;
  const ready = info.members.filter(
    ({ userId }) => online.has(userId) && isReady(presence[userId], info.boothVersion),
  ).length;
  return (
    <ProgressPill
      done={ready}
      total={total}
      label={t("readyCount", { ready, total })}
      className="max-sm:hidden"
    />
  );
}

/** Who the group is waiting for; without it READY is a button into silence. */
function ReadyStatus() {
  const t = useTranslations("lobby.readyStatus");
  const { info, presence, online, isHost } = useRoom();
  if (info.members.length < 2 || info.session) return null;
  // Pressing start is the host's READY, so nobody waits for it.
  const waiting = lobbyWaitingFor(info.members, online, presence, info.boothVersion).filter(
    (member) => member.userId !== info.hostId,
  );
  const names = waiting.map(({ name }) => name).join(", ");
  let text = isHost ? t("allReadyHost") : t("allReadyMember");
  if (waiting.length > 0) text = t("waiting", { names });
  return (
    <p role="status" data-slot="ready-status" className="text-sm text-muted-foreground">
      {text}
    </p>
  );
}

/** How the person looks in the photos. */
function OwnLook() {
  const t = useTranslations("lobby.ownLook");
  const { status, info, presence, userId, changeLook } = useRoom();
  const { theme } = useTheme();
  const look = presence[userId]?.look;
  const choose = useItemFx(look, changeLook);
  return (
    <>
      <LookPicker look={look} onChange={choose} suggested={theme?.manifest} />
      <ServerProcessing roomId={info.id} connected={status === "connected"} />
      {info.mode === "shared" ? (
        <Button
          type="button"
          size="sm"
          className="min-h-11 self-start rounded-full"
          variant={look?.alone ? "default" : "outline"}
          data-burst="pop"
          aria-pressed={look?.alone ?? false}
          onClick={() => choose({ ...(look ?? NO_LOOK), alone: !look?.alone })}
        >
          {t("aloneOnly")}
        </Button>
      ) : null}
    </>
  );
}

/** The place of someone who could still come, like a sticker not found yet. */
function EmptySeat() {
  return (
    <div
      aria-hidden="true"
      className="relative flex aspect-4/3 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border-control font-display text-4xl text-border-control"
    >
      4
      <SeatDots taken={3} />
    </div>
  );
}

/** The host's machine picks a frame to start from; the host need not wait for it. */
function NoFrame({ failed, onChoose }: { failed: boolean; onChoose: () => void }) {
  const t = useTranslations("lobby.noFrame");
  const { isHost } = useRoom();
  if (!isHost) return <p className="text-sm text-muted-foreground">{t("hostChoosing")}</p>;
  return (
    <div role="status" className="flex flex-wrap items-center gap-2">
      <p className="text-sm">{failed ? t("noFrame") : t("preparing")}</p>
      <Button type="button" size="sm" variant="outline" onClick={onChoose}>
        {t("choose")}
      </Button>
    </div>
  );
}

/** Small where the stage already shows everyone. */
function tileColumns(people: number, isShared: boolean): string {
  if (isShared) return "grid-cols-2 sm:grid-cols-4";
  return people > 1 ? "grid-cols-2" : "sm:grid-cols-2";
}

/** The call, the strip to come, READY, and the host's controls. */
export function LobbyScreen() {
  const t = useTranslations("lobby.lobbyScreen");
  const room = useRoom();
  const { info, isHost, presence, devices, userId, connection, camera } = room;
  const [choosing, setChoosing] = React.useState(false);
  const draft = useDraft();
  const noDefault = useDefaultFrame();
  const isShared = info.mode === "shared";
  const { theme } = useTheme();
  const shape: FxShape = theme?.manifest.fx?.look.shapes[0] ?? "star";

  // Large to download, and everybody needs it at the first photo at the latest.
  React.useEffect(() => void warmUpFaces(), []);

  const router = useRouter();
  const called = info.session?.memberIds.includes(userId) ?? false;
  React.useEffect(() => {
    if (called) router.push(`/room/${info.id}/booth`);
  }, [called, router, info.id]);

  if (isHost && choosing) return <BoothSetup onDone={() => setChoosing(false)} />;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 2xl:max-w-[1440px] min-[2400px]:max-w-[1680px] flex-col gap-3 px-4 pt-3 sm:gap-4 sm:px-6 sm:pt-5">
      <BoothIntro />
      <AgainInviteDialog />
      <RoomHeader place="lobby">
        <PeopleDialog />
      </RoomHeader>

      {info.frameId ? null : <NoFrame failed={noDefault} onChoose={() => setChoosing(true)} />}

      <ReadyStatus />
      {draft.frame && !draft.doc && !draft.loading ? <FrameMismatch frame={draft.frame} /> : null}
      {info.session ? (
        <p className="rounded-xl border-2 border-mango-deep bg-mango-soft px-4 py-3 text-sm font-medium text-mango-ink">
          {t("sessionRunning")}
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
                layer={false}
              >
                <ParticipantTile
                  userId={member.userId}
                  media={
                    <>
                      <WornLayer
                        look={presence[member.userId]?.look}
                        video={connection.video(member.userId)}
                        mirrored={member.userId === userId && camera.facing === "user"}
                      />
                      <Viewfinder shape={shape} />
                    </>
                  }
                />
              </LiveLook>
            ))}
            {info.members.length === 1 ? <InviteSeat /> : null}
            {info.members.length === 3 ? <EmptySeat /> : null}
          </div>
          <OwnLook />
        </div>
        <aside className="flex flex-col gap-3 rounded-xl border-2 border-border bg-card p-4 ledge lg:w-80">
          <div className="flex items-center gap-2">
            <h2 className="min-w-0 flex-1 font-display text-lg">{t("stripHeading")}</h2>
            {isHost ? (
              <Button type="button" size="sm" variant="outline" onClick={() => setChoosing(true)}>
                <LayoutGrid aria-hidden="true" />
                {t("changeBooth")}
              </Button>
            ) : null}
          </div>
          <DraftStrip draft={draft} />
        </aside>
      </div>

      <div
        data-slot="lobby-dock"
        className="sticky bottom-0 z-20 -mx-4 mt-auto flex flex-wrap items-center gap-2 border-t-2 border-border-control bg-card px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:flex-nowrap sm:px-6"
      >
        <DeviceButtons
          status={devices}
          onToggle={room.toggleDevice}
          flip={
            called ? undefined : { cameras: camera.cameras, onFlip: () => void room.flipCamera() }
          }
        />
        <span className="hidden grow sm:block" aria-hidden="true" />
        <ReadyPill />
        <div className="flex min-w-0 basis-full gap-2 sm:basis-auto">
          <ReadyButton />
          {isHost ? <StartDialog draft={draft} /> : null}
        </div>
      </div>

      <CallDeviceErrors />
    </main>
  );
}
