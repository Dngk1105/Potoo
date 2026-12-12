"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Check, LayoutGrid } from "lucide-react";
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
import { PeopleDialog, PeopleList } from "./people-dialog";
import { StartDialog } from "./start-dialog";

function ReadyButton() {
  const t = useTranslations("lobby.readyButton");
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
        data-slot="camera-for-ready"
        className="min-w-0 flex-1 bg-sun px-3 leading-tight whitespace-normal text-sun-ink hover:bg-sun/90 sm:flex-none sm:px-8"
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
      variant={isHost && !ready ? "outline" : "default"}
      className={cn(
        // The wider Montserrat face: on a phone the words wrap rather than push "Start" off screen.
        "min-w-0 flex-1 px-3 leading-tight whitespace-normal sm:flex-none sm:px-8",
        ready && "bg-ready text-ready-ink hover:bg-ready/90",
        // The host starts the session, which is their own READY: one loud button is enough.
        !ready && !isHost && "bg-sun text-sun-ink hover:bg-sun/90",
      )}
      data-slot="ready-toggle"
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
      className="flex aspect-4/3 items-center justify-center rounded-2xl border-4 border-dashed border-border font-display text-4xl text-border"
    >
      4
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
  const tPeople = useTranslations("lobby.peopleColumn");
  const room = useRoom();
  const { info, isHost, presence, devices, userId, connection, camera } = room;
  const [choosing, setChoosing] = React.useState(false);
  const draft = useDraft();
  const noDefault = useDefaultFrame();
  const isShared = info.mode === "shared";

  // Large to download, and everybody needs it at the first photo at the latest.
  React.useEffect(() => void warmUpFaces(), []);

  const router = useRouter();
  const called = info.session?.memberIds.includes(userId) ?? false;
  React.useEffect(() => {
    if (called) router.push(`/room/${info.id}/booth`);
  }, [called, router, info.id]);

  if (isHost && choosing) return <BoothSetup onDone={() => setChoosing(false)} />;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-3 px-4 pt-3 sm:gap-4 sm:px-6 sm:pt-5">
      <BoothIntro />
      <AgainInviteDialog />
      <RoomHeader place="lobby">
        <PeopleDialog />
      </RoomHeader>

      {info.frameId ? null : <NoFrame failed={noDefault} onChoose={() => setChoosing(true)} />}

      <ReadyStatus />
      {draft.frame && !draft.doc && !draft.loading ? <FrameMismatch frame={draft.frame} /> : null}
      {info.session ? (
        <p className="rounded-xl bg-sun px-4 py-3 text-sm font-medium text-sun-ink">
          {t("sessionRunning")}
        </p>
      ) : null}

      {isShared && draft.doc ? <StageEditor draft={draft} doc={draft.doc} /> : null}

      <div className="flex min-w-0 flex-col gap-4 lg:grid lg:grid-cols-12 lg:items-start">
        <div
          className={cn(
            "grid min-w-0 gap-2 sm:gap-4 lg:col-span-6 lg:col-start-4 lg:row-start-1",
            tileColumns(info.members.length, isShared),
          )}
        >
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
          {info.members.length === 1 ? <InviteSeat /> : null}
          {info.members.length === 3 ? <EmptySeat /> : null}
        </div>
        <aside
          data-slot="people-column"
          className="hidden flex-col gap-1 rounded-xl border border-border bg-card p-4 lg:col-span-3 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:flex"
        >
          <h2 className="font-display text-sm font-semibold">{tPeople("title")}</h2>
          <PeopleList dataSlot="person-inline" />
        </aside>
        <div className="-mt-1 flex min-w-0 flex-col gap-3 lg:col-span-3 lg:col-start-10 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:rounded-xl lg:border lg:border-border lg:bg-card lg:p-4">
          <OwnLook />
        </div>
        <aside className="flex flex-col gap-3 rounded-2xl bg-card p-4 lg:col-span-6 lg:col-start-4 lg:row-start-2 lg:rounded-xl lg:border lg:border-border">
          <div className="flex items-center gap-2">
            <h2 className="min-w-0 flex-1 font-display text-lg lg:text-sm lg:font-semibold">
              {t("stripHeading")}
            </h2>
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

      <div className="sticky bottom-0 z-20 -mx-4 mt-auto flex items-center gap-2 border-t border-border bg-background px-4 pt-3 pb-4 sm:mx-0 sm:px-0">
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

      <CallDeviceErrors />
    </main>
  );
}
