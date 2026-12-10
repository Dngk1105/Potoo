"use client";

import * as React from "react";
import { Button, toast } from "@/core/ui";
import { roomClient, useRoom, wantsAgain } from "@/modules/room";
import { unlockSound } from "@/modules/theme";
import {
  againStatusMessage,
  canShootAgain,
  prepareAgainDraft,
  waitingForAgain,
} from "../logic/again";

/**
 * "Chụp tiếp": everyone presses once, then the host's machine asks the server for a new session with
 * the same frame and mode. The server still decides whether it starts.
 */
export function AgainControls({ onLeave }: { onLeave: () => void }) {
  const { status, devices, info, presence, online, userId, isHost, connection, toggleDevice } =
    useRoom();
  const waiting = waitingForAgain(info.members, online, presence, info.boothVersion);
  const pressed = wantsAgain(presence[userId], info.boothVersion);
  const allowed = canShootAgain(info.finishedSessions, info.settings.maxSessions);
  const everyone = waiting.length === 0 && info.session === null;
  const memberIds = info.members.map((member) => member.userId);
  const draftPlan = info.stripDraft
    ? prepareAgainDraft(info.stripDraft, info.stripDraft.frame, memberIds, info.mode)
    : null;
  const incompatible = draftPlan?.kind === "incompatible";
  const starting = React.useRef(false);

  const leaveToChangeFrame = React.useEffectEvent(() => {
    toast({
      title: "Frame hiện tại không hợp số người. Về lobby để đổi frame.",
      variant: "destructive",
    });
    connection.setAgain(false);
    onLeave();
  });

  const start = React.useEffectEvent(async () => {
    if (draftPlan?.kind === "refit") {
      const patched = await roomClient.patch(info.id, { stripDraft: draftPlan.doc });
      if (!patched.ok) {
        toast({ title: patched.message, variant: "destructive" });
        connection.setAgain(false);
        await connection.roomChanged();
        return;
      }
    }
    const result = await roomClient.startSession(info.id, {
      boothVersion: info.boothVersion,
      memberIds,
    });
    if (!result.ok) {
      toast({ title: result.message, variant: "destructive" });
      // Ask again only when the host presses it again.
      connection.setAgain(false);
    }
    await connection.roomChanged();
  });

  const shouldLeave = allowed && pressed && everyone && incompatible;
  React.useEffect(() => {
    if (shouldLeave) leaveToChangeFrame();
  }, [shouldLeave]);

  const shouldStart = isHost && allowed && pressed && everyone && !incompatible;
  React.useEffect(() => {
    if (!shouldStart || starting.current) return;
    starting.current = true;
    void start().finally(() => {
      starting.current = false;
    });
  }, [shouldStart]);

  if (!allowed)
    return <p className="text-sm text-muted-foreground">Room đã chụp đủ số session cho phép.</p>;
  const waitMessage = pressed
    ? againStatusMessage({ hostId: info.hostId, presence, waiting })
    : null;
  if (status === "connected" && devices.camera === "off")
    return (
      <Button type="button" size="lg" variant="secondary" onClick={() => toggleDevice("camera")}>
        Bật cam để chụp tiếp
      </Button>
    );
  return (
    <div className="flex flex-col gap-1">
      <Button
        type="button"
        size="lg"
        variant="secondary"
        aria-pressed={pressed}
        disabled={status !== "connected" || devices.camera !== "on"}
        data-slot="shoot-again"
        onClick={() => {
          void unlockSound();
          connection.setAgain(!pressed);
        }}
      >
        {pressed ? "Bỏ chụp tiếp" : "Chụp tiếp"}
      </Button>
      {waitMessage ? (
        <p className="text-sm text-muted-foreground" data-slot="again-waiting">
          {waitMessage}
        </p>
      ) : null}
    </div>
  );
}
