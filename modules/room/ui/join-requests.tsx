"use client";

import * as React from "react";
import { Button, toast } from "@/core/ui";
import { roomClient } from "../data/room-client";
import { useRoom } from "../state/room-provider";

/** People the host still has to let in. Nothing for anyone else. */
export function JoinRequests() {
  const { info, isHost, presence, userId: self, connection } = useRoom();
  const [busy, setBusy] = React.useState<string | null>(null);
  // Not while photos are being taken: the bar would push the pictures down mid-countdown.
  const shooting = info.session !== null && presence[self]?.place === "booth";
  if (!isHost || shooting || info.requests.length === 0) return null;

  async function answer(userId: string, admit: boolean) {
    setBusy(userId);
    const result = await roomClient.answerRequest(info.id, userId, admit);
    // NOT_FOUND: they gave up meanwhile; reading the room again takes them off the list.
    if (!result.ok && result.code !== "NOT_FOUND")
      toast({ title: result.message, variant: "destructive" });
    await connection.roomChanged();
    setBusy(null);
  }

  return (
    <section
      aria-label="Người xin vào room"
      data-slot="join-requests"
      aria-live="polite"
      className="sticky top-0 z-30 border-b border-border bg-sun text-sun-ink"
    >
      <ul className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-2 sm:px-6">
        {info.requests.map(({ userId, name }) => (
          <li key={userId} className="flex flex-wrap items-center gap-2">
            <span className="flex-1 text-sm">
              <strong>{name}</strong> muốn vào room
            </span>
            <Button
              type="button"
              size="sm"
              disabled={busy === userId}
              onClick={() => void answer(userId, true)}
            >
              Cho vào
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy === userId}
              onClick={() => void answer(userId, false)}
            >
              Từ chối
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
