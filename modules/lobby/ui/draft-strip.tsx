"use client";

import * as React from "react";
import { useRoom } from "@/modules/room";
import { StripView, type StripSlot } from "@/modules/strip";
import type { Draft } from "../state/use-draft";

/** The strip to come: who goes where, in which round. The host taps two slots to swap them. */
export function DraftStrip({ draft }: { draft: Draft }) {
  const { info, isHost } = useRoom();
  const [picked, setPicked] = React.useState<number | null>(null);
  const { frame, doc, saving } = draft;
  if (!frame || !doc) return null;

  const names = new Map(info.members.map(({ userId, name }) => [userId, name]));
  const label = (slot: StripSlot) => {
    const people = slot.layers.map(({ shot }) => (shot && names.get(shot.userId)) ?? "?");
    return [people.join(", "), `Round ${slot.round}`] as const;
  };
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
        slotLabel={label}
        selectedSlot={picked}
        onSlotClick={isHost ? pick : undefined}
        className="h-96 w-auto max-w-full"
      />
      <figcaption className="text-center text-sm text-muted-foreground">
        {frame.name}, {doc.rounds} round.
        {isHost ? " Bấm hai slot để đổi chỗ." : ""}
      </figcaption>
    </figure>
  );
}
