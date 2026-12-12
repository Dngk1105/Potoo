import type { FrameSlot } from "@/core/contracts";
import type { Box } from "./shot";
import { placePerson } from "./stage";
import type { ShotRef, StripDecor, StripDoc, StripLayer } from "./types";

/** x, y, width, height is where the image goes; anything outside `clip` is cut off. */
export type DrawImage = {
  kind: "image";
  src: ShotRef;
  x: number;
  y: number;
  width: number;
  height: number;
  clip: FrameSlot;
  mirrored: boolean;
  /** Only the person, without what is behind them. */
  cutOut: boolean;
} & Pick<StripLayer, "filter" | "face" | "accessories">;
export type DrawScene = { kind: "scene"; path: string; clip: FrameSlot };
export type DrawOverlay = { kind: "overlay"; path: string; width: number; height: number };
export type DrawCommand = DrawImage | DrawScene | DrawOverlay | StripDecor;

function placeWhole(clip: FrameSlot, { x, y, scale }: StripLayer["placement"]): Box {
  const width = clip.width * scale;
  const height = clip.height * scale;
  return {
    x: clip.x + clip.width * x - width / 2,
    y: clip.y + clip.height * y - height / 2,
    width,
    height,
  };
}

function drawRow(
  layers: readonly StripLayer[],
  row: StripLayer["placement"]["row"],
  clip: FrameSlot,
  cutOut: boolean,
): DrawImage[] {
  return layers.flatMap(({ shot, placement, filter, face, anchor, accessories }) => {
    if (!shot || placement.row !== row) return [];
    const box = cutOut ? placePerson(clip, placement, anchor ?? face) : placeWhole(clip, placement);
    return {
      kind: "image" as const,
      src: shot,
      ...box,
      clip,
      mirrored: placement.mirrored,
      cutOut,
      filter,
      face,
      accessories,
    };
  });
}

/**
 * Pure drawing plan for a strip. Each slot draws background, back row, foreground, front row;
 * then come the frame overlay and the decor.
 * A canvas renderer in the browser walks these commands; tests check the plan without a canvas.
 * Layers without a shot are skipped.
 */
export function buildRenderPlan(doc: StripDoc): {
  width: number;
  height: number;
  commands: DrawCommand[];
} {
  const { width, height, overlay } = doc.frame;
  const cutOut = doc.mode === "shared";
  const commands: DrawCommand[] = [];
  doc.frame.slots.forEach((clip, index) => {
    const slot = doc.slots.find((s) => s.index === index);
    if (!slot) return;
    const { scene, layers } = slot;
    if (scene) commands.push({ kind: "scene", path: scene.background, clip });
    commands.push(...drawRow(layers, "back", clip, cutOut));
    if (scene?.foreground) commands.push({ kind: "scene", path: scene.foreground, clip });
    commands.push(...drawRow(layers, "front", clip, cutOut));
  });
  commands.push({ kind: "overlay", path: overlay, width, height }, ...doc.decor);
  return { width, height, commands };
}
