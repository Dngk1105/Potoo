"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { personFill, useRoom, type RoomMember } from "@/modules/room";
import { StripView, type StripSlot } from "@/modules/strip";
import type { Draft } from "../state/use-draft";

/** What an empty slot says: whose photo goes there, in which round. */
export function useDraftSlotLabel(members: readonly RoomMember[]) {
  const t = useTranslations("lobby.draftStrip");
  const names = new Map(members.map(({ userId, name }) => [userId, name]));
  return (slot: StripSlot) => {
    const people = slot.layers.map(({ shot }) => (shot && names.get(shot.userId)) ?? "?");
    const round = t("round", { round: slot.round });
    if (people.length > 1) return [t("team"), round] as const;
    return [people.join(", "), round] as const;
  };
}

/** In the color of the person whose photo goes there. */
export function draftSlotTone(members: readonly RoomMember[]) {
  return ({ layers }: StripSlot) => {
    const owner = layers.length === 1 ? layers[0]?.shot?.userId : undefined;
    return owner === undefined ? undefined : personFill(members, owner);
  };
}

/** The strip to come: who goes where, in which round. The host taps two slots to swap them. */
export function DraftStrip({ draft }: { draft: Draft }) {
  const t = useTranslations("lobby.draftStrip");
  const { info, isHost } = useRoom();
  const slotLabel = useDraftSlotLabel(info.members);
  const [picked, setPicked] = React.useState<number | null>(null);
  const { frame, doc, saving } = draft;
  if (!frame || !doc) return null;

  // With the whole group in each slot there is nothing to swap.
  const canSwap = isHost && doc.mode !== "shared";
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
        slotLabel={slotLabel}
        slotTone={draftSlotTone(info.members)}
        selectedSlot={picked}
        onSlotClick={canSwap ? pick : undefined}
        className="h-72 w-auto max-w-full rounded-md border-2 border-border-control lg:h-96"
      />
      <figcaption className="text-center text-sm text-muted-foreground">
        {t("caption", { name: frame.name, rounds: doc.rounds })}
        {canSwap ? t("swapHint") : ""}
      </figcaption>
    </figure>
  );
}
