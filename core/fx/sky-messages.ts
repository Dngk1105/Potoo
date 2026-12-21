import type { FxShape } from "./shapes";

/** Shapes and colors of one kind of effect. */
export type FxLook = { shapes: readonly FxShape[]; colors: readonly string[] };

/** Shapes that drift across the screen while nothing happens. */
export type AmbientSpec = FxLook & { count: number };

/** A short shower: from a point outwards, or from the top down when there is no point. */
export type ShowerSpec = FxLook & { count: number; x?: number; y?: number };

export type SkyMessage =
  | { type: "start"; canvas: OffscreenCanvas; width: number; height: number; ratio: number }
  | { type: "size"; width: number; height: number; ratio: number }
  | { type: "ambient"; spec: AmbientSpec | null }
  | { type: "shower"; spec: ShowerSpec }
  | { type: "limit"; maxParticles: number }
  | { type: "pause"; paused: boolean };
