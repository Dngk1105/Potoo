import type { FrameSlot } from "@/core/contracts";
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
} & Pick<StripLayer, "filter" | "face" | "accessories">;
export type DrawScene = { kind: "scene"; path: string; clip: FrameSlot };
export type DrawOverlay = { kind: "overlay"; path: string; width: number; height: number };
export type DrawCommand = DrawImage | DrawScene | DrawOverlay | StripDecor;

function drawRow(
  layers: readonly StripLayer[],
  row: StripLayer["placement"]["row"],
  clip: FrameSlot,
): DrawImage[] {
  return layers.flatMap(({ shot, placement, filter, face, accessories }) => {
    if (!shot || placement.row !== row) return [];
    const width = clip.width * placement.scale;
    const height = clip.height * placement.scale;
    return {
      kind: "image" as const,
      src: shot,
      x: clip.x + clip.width * placement.x - width / 2,
      y: clip.y + clip.height * placement.y - height / 2,
      width,
      height,
      clip,
      mirrored: placement.mirrored,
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
  const commands: DrawCommand[] = [];
  doc.frame.slots.forEach((clip, index) => {
    const slot = doc.slots.find((s) => s.index === index);
    if (!slot) return;
    const { scene, layers } = slot;
    if (scene) commands.push({ kind: "scene", path: scene.background, clip });
    commands.push(...drawRow(layers, "back", clip));
    if (scene?.foreground) commands.push({ kind: "scene", path: scene.foreground, clip });
    commands.push(...drawRow(layers, "front", clip));
  });
  commands.push({ kind: "overlay", path: overlay, width, height }, ...doc.decor);
  return { width, height, commands };
}
