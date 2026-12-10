"use client";

import * as React from "react";
import { useRoom, type RoomMember } from "@/modules/room";
import { StripView, type StripSlot } from "@/modules/strip";
import type { Draft } from "../state/use-draft";

/** What an empty slot says: whose photo goes there, in which round. */
export function draftSlotLabel(members: readonly RoomMember[]) {
  const names = new Map(members.map(({ userId, name }) => [userId, name]));
  return (slot: StripSlot) => {
    const people = slot.layers.map(({ shot }) => (shot && names.get(shot.userId)) ?? "?");
    if (people.length > 1) return ["Cả nhóm", `Round ${slot.round}`] as const;
    return [people.join(", "), `Round ${slot.round}`] as const;
  };
}

/** The strip to come: who goes where, in which round. The host taps two slots to swap them. */
export function DraftStrip({ draft }: { draft: Draft }) {
  const { info, isHost } = useRoom();
  const [picked, setPicked] = React.useState<number | null>(null);
  const { frame, doc, saving } = draft;
  if (!frame || !doc) return null;

  // With the whole group in each slot there is nothing to swap.
  const canSwap = isHost && doc.mode === "per-person";
  function pick(index: number) {
    if (saving) return;
    if (picked === null) {
      setPicked(index);
      return;
    }
    setPicked(null);
    void draft.swap(picked, index);
  }

  return (
    <figure data-slot="draft-strip" className="flex flex-col items-center gap-2">
      <StripView
        doc={doc}
        assetUrl={draft.assetUrl}
        slotLabel={draftSlotLabel(info.members)}
        selectedSlot={picked}
        onSlotClick={canSwap ? pick : undefined}
        className="h-96 w-auto max-w-full"
      />
      <figcaption className="text-center text-sm text-muted-foreground">
        {frame.name}, {doc.rounds} round.
        {canSwap ? " Bấm hai slot để đổi chỗ." : ""}
      </figcaption>
    </figure>
  );
}
