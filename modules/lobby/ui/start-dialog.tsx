"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  toast,
} from "@/core/ui";
import { roomClient, useParticipantLabel, useRoom, type RoomMember } from "@/modules/room";
import { unlockSound } from "@/modules/theme";
import { lobbyWaitingFor } from "../logic/again-invite";
import type { Draft } from "../state/use-draft";

function NotReady({ member }: { member: RoomMember }) {
  const t = useTranslations("lobby.notReady");
  const { info, connection, online, userId } = useRoom();
  const { label } = useParticipantLabel(member.userId);
  const [nudged, setNudged] = React.useState(false);
  const [removing, setRemoving] = React.useState(false);

  async function remove() {
    setRemoving(true);
    const result = await roomClient.command(info.id, "kick", member.userId);
    if (!result.ok) toast({ title: result.message, variant: "destructive" });
    await connection.roomChanged();
    setRemoving(false);
  }

  return (
    <li data-slot="not-ready" className="flex flex-wrap items-center gap-2 py-1.5">
      <span className="flex-1">
        {member.name}
        {member.userId === userId ? t("you") : ""}
      </span>
      <Badge variant="secondary">{label}</Badge>
      {member.userId !== userId && online.has(member.userId) ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={nudged}
          onClick={() => {
            connection.nudge(member.userId);
            setNudged(true);
          }}
        >
          {nudged ? t("nudged") : t("nudge")}
        </Button>
      ) : null}
      {online.has(member.userId) ? null : (
        <div className="flex w-full items-center gap-2 text-sm text-muted-foreground">
          <p className="flex-1">{t("autoRemove")}</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={removing}
            onClick={() => void remove()}
          >
            {t("removeNow")}
          </Button>
        </div>
      )}
    </li>
  );
}

/** Host: start the session, or see who is holding it up. */
export function StartDialog({ draft }: { draft: Draft }) {
  const t = useTranslations("lobby.startDialog");
  const { info, presence, online, connection, userId: self, devices } = useRoom();
  const [open, setOpen] = React.useState(false);
  const [starting, setStarting] = React.useState(false);
  // Pressing start is the host's own READY, as long as there is a camera to take the photo.
  const hostCanShoot = devices.camera === "on";
  const waitingFor = lobbyWaitingFor(info.members, online, presence, info.boothVersion).filter(
    ({ userId }) => userId !== self || !hostCanShoot,
  );
  const everyoneReady = waitingFor.length === 0;

  async function start() {
    void unlockSound();
    connection.setReady(true);
    setStarting(true);
    const seen = {
      boothVersion: info.boothVersion,
      memberIds: info.members.map(({ userId }) => userId),
    };
    if (await draft.save()) {
      const result = await roomClient.startSession(info.id, seen);
      if (result.ok) setOpen(false);
      else toast({ title: result.message, variant: "destructive" });
      await connection.roomChanged();
    }
    setStarting(false);
  }

  return (
    <>
      <Button
        type="button"
        size="lg"
        variant={info.members.length > 1 ? "default" : "outline"}
        className="min-w-0 flex-1 px-3 whitespace-normal max-sm:text-sm sm:flex-none sm:px-8 sm:whitespace-nowrap"
        data-slot="start-session"
        disabled={!draft.doc || starting || info.session !== null}
        onClick={() => (everyoneReady ? void start() : setOpen(true))}
      >
        {starting ? t("starting") : t("startSession")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{everyoneReady ? t("everyoneReadyTitle") : t("waitingTitle")}</DialogTitle>
            <DialogDescription>
              {everyoneReady ? t("everyoneReadyDescription") : t("waitingDescription")}
            </DialogDescription>
          </DialogHeader>
          <ul>
            {waitingFor.map((member) => (
              <NotReady key={member.userId} member={member} />
            ))}
          </ul>
          <Button
            type="button"
            disabled={!everyoneReady || starting || !draft.doc}
            onClick={() => void start()}
          >
            {t("startConfirm")}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
