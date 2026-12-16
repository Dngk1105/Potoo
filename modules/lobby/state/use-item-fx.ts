"use client";

import * as React from "react";
import type { PersonLook } from "@/core/contracts";
import { tileGleam, tileTing } from "@/core/ui";
import { chosenItems, isFilter } from "@/modules/effects";
import { useRoom } from "@/modules/room";

/** A ting on the tile for an accessory put on, a lens gleam for a new filter. */
function showOnTile(userId: string, name: string) {
  if (isFilter(name)) tileGleam(userId);
  else tileTing(userId);
}

/**
 * Putting on an accessory or picking a filter shows on the chooser's own tile and tells the
 * others, who show it on that person's tile at their own FX level. Taking one off shows nothing.
 */
export function useItemFx(look: PersonLook | undefined, changeLook: (next: PersonLook) => void) {
  const { connection, userId } = useRoom();

  React.useEffect(
    () =>
      connection.onFx((name, from) => {
        showOnTile(from, name);
      }),
    [connection],
  );

  return (next: PersonLook) => {
    for (const name of chosenItems(look, next)) {
      showOnTile(userId, name);
      connection.sendFx(name);
    }
    changeLook(next);
  };
}
