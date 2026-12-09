import type { StripDoc } from "./types";

export type DrawImage = {
  kind: "image";
  src: ShotSource;
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
};
export type DrawOverlay = { kind: "overlay"; path: string; width: number; height: number };
export type DrawText = { kind: "text"; value: string; x: number; y: number };
export type DrawCommand = DrawImage | DrawOverlay | DrawText;
export type ShotSource = { round: number; userId: string };

/**
 * Pure drawing plan for a strip: shots first (in slot order), then the frame overlay, then decor.
 * A canvas renderer in the browser walks these commands; tests check the plan without a canvas.
 * Empty slots are skipped so a draft renders as an empty frame.
 */
export function buildRenderPlan(doc: StripDoc): {
  width: number;
  height: number;
  commands: DrawCommand[];
} {
  const commands: DrawCommand[] = [];
  doc.frame.slots.forEach((slot, index) => {
    const layers = doc.slots.find((s) => s.index === index)?.layers ?? [];
    for (const layer of layers) {
      if (!layer.shot) continue;
      commands.push({
        kind: "image",
        src: { round: layer.shot.round, userId: layer.shot.userId },
        x: slot.x,
        y: slot.y,
        width: slot.width,
        height: slot.height,
        radius: slot.radius,
      });
    }
  });
  commands.push({
    kind: "overlay",
    path: doc.frame.overlay,
    width: doc.frame.width,
    height: doc.frame.height,
  });
  for (const item of doc.decor) {
    if (item.kind === "text")
      commands.push({ kind: "text", value: item.value, x: item.x, y: item.y });
  }
  return { width: doc.frame.width, height: doc.frame.height, commands };
}
