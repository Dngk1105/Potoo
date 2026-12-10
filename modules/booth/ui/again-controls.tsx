"use client";

import * as React from "react";
import { Button, toast } from "@/core/ui";
import { roomClient, useRoom, wantsAgain } from "@/modules/room";
import { canShootAgain, waitingForAgain } from "../logic/again";

/**
 * "Chụp tiếp": everyone presses once, then the host's machine asks the server for a new session with
 * the same frame and mode. The server still decides whether it starts.
 */
export function AgainControls() {
  const { info, presence, online, userId, isHost, connection } = useRoom();
  const waiting = waitingForAgain(info.members, online, presence, info.boothVersion);
  const pressed = wantsAgain(presence[userId], info.boothVersion);
  const allowed = canShootAgain(info.finishedSessions, info.settings.maxSessions);
  const everyone = waiting.length === 0 && info.session === null;
  const starting = React.useRef(false);

  const start = React.useEffectEvent(async () => {
    const memberIds = info.members.map((member) => member.userId);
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
  const shouldStart = isHost && allowed && pressed && everyone;
  React.useEffect(() => {
    if (!shouldStart || starting.current) return;
    starting.current = true;
    void start().finally(() => {
      starting.current = false;
    });
  }, [shouldStart]);

  if (!allowed)
    return <p className="text-sm text-muted-foreground">Room đã chụp đủ số session cho phép.</p>;
  return (
    <div className="flex flex-col items-center gap-1">
      <Button
        type="button"
        size="lg"
        aria-pressed={pressed}
        data-slot="shoot-again"
        onClick={() => connection.setAgain(!pressed)}
      >
        {pressed ? "Bỏ chụp tiếp" : "Chụp tiếp"}
      </Button>
      {pressed && waiting.length > 0 ? (
        <p className="text-sm text-muted-foreground" data-slot="again-waiting">
          Chờ {waiting.map(({ name }) => name).join(", ")}
        </p>
      ) : null}
    </div>
  );
}
