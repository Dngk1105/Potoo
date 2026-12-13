"use client";

import * as React from "react";
import type { FxShape } from "./shapes";
import { useFx } from "./fx-provider";

const LOOK = {
  shapes: ["star", "heart", "dot"] as readonly FxShape[],
  colors: ["#f05247", "#00c2a8", "#ffb800", "#2d55dc"],
};

/** A light drift of 2D shapes behind pages outside a room (home, login). */
export function OutdoorSky({ count = 10 }: { count?: number }) {
  const { setAmbient } = useFx();
  // The provider already keeps the drift off below the full level.
  React.useEffect(() => {
    setAmbient({ ...LOOK, count });
    return () => setAmbient(null);
  }, [count, setAmbient]);
  return null;
}
