"use client";

import * as React from "react";
import type { PersonLook } from "@/core/contracts";
import { useFx } from "@/core/fx";
import { chosenItems, fxOfItem } from "@/modules/effects";
import { useRoom } from "@/modules/room";

const SHOWER = 36;

/**
 * Choosing an accessory or filter with an effect shows it here and tells the others, who show it
 * on their own screens at their own FX level.
 */
export function useItemFx(look: PersonLook | undefined, changeLook: (next: PersonLook) => void) {
  const { connection } = useRoom();
  const { shower } = useFx();

  const show = React.useCallback(
    (name: string) => {
      const fx = fxOfItem(name);
      if (fx) shower({ ...fx, count: SHOWER });
    },
    [shower],
  );

  React.useEffect(() => connection.onFx(show), [connection, show]);

  return (next: PersonLook) => {
    for (const name of chosenItems(look, next)) {
      if (!fxOfItem(name)) continue;
      show(name);
      connection.sendFx(name);
    }
    changeLook(next);
  };
}
