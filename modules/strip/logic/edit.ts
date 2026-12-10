import type { FrameManifest } from "@/core/contracts";
import { swapSlots, swapTurns } from "./doc";
import type { StripDecor, StripDoc, StripLayer } from "./types";

type TextChange = Partial<Omit<Extract<StripDecor, { kind: "text" }>, "id" | "kind">>;
type StickerChange = Partial<Omit<Extract<StripDecor, { kind: "sticker" }>, "id" | "kind">>;

/** One small change to a strip. Plain data, so it can be sent to other people later. */
export type StripEdit =
  | { type: "swap-slots"; a: number; b: number }
  | { type: "set-frame"; frame: FrameManifest }
  /** One person's photo in one slot. */
  | {
      type: "update-layer";
      id: string;
      change: Partial<Pick<StripLayer, "filter" | "accessories" | "placement">>;
    }
  | { type: "add-decor"; item: StripDecor }
  | { type: "update-decor"; id: string; change: TextChange & StickerChange }
  | { type: "remove-decor"; id: string };

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);

/** Decor may hang over the edge, but its middle stays on the strip so it can be grabbed again. */
function keepInside(item: StripDecor, { width, height }: FrameManifest): StripDecor {
  return { ...item, x: clamp(item.x, width), y: clamp(item.y, height) };
}

/** Only frames with as many slots fit. Decor keeps its place relative to the strip. */
function setFrame(doc: StripDoc, frame: FrameManifest): StripDoc {
  if (frame.slots.length !== doc.frame.slots.length)
    throw new RangeError(`A frame of ${frame.slots.length} slots does not fit this strip`);
  const scaleX = frame.width / doc.frame.width;
  const scaleY = frame.height / doc.frame.height;
  return {
    ...doc,
    frame,
    decor: doc.decor.map((item) => {
      const moved = { ...item, x: item.x * scaleX, y: item.y * scaleY };
      return moved.kind === "text"
        ? { ...moved, size: moved.size * scaleX }
        : { ...moved, scale: moved.scale * scaleX };
    }),
  };
}

function updateLayer(doc: StripDoc, id: string, change: Partial<StripLayer>): StripDoc {
  const update = (layer: StripLayer) => (layer.id === id ? { ...layer, ...change } : layer);
  return {
    ...doc,
    slots: doc.slots.map((slot) => ({ ...slot, layers: slot.layers.map(update) })),
  };
}

/** Returns a new doc. Editing something already removed changes nothing. */
export function applyEdit(doc: StripDoc, edit: StripEdit): StripDoc {
  switch (edit.type) {
    case "swap-slots": {
      const isTurnsDraft =
        doc.mode === "turns" &&
        doc.slots.every((slot) => slot.layers.every((layer) => !layer.shot?.shotId));
      return (isTurnsDraft ? swapTurns : swapSlots)(doc, edit.a, edit.b);
    }
    case "set-frame":
      return setFrame(doc, edit.frame);
    case "update-layer":
      return updateLayer(doc, edit.id, edit.change);
    case "add-decor":
      return { ...doc, decor: [...doc.decor, keepInside(edit.item, doc.frame)] };
    case "update-decor":
      return {
        ...doc,
        decor: doc.decor.map((item) =>
          item.id === edit.id
            ? keepInside({ ...item, ...edit.change } as StripDecor, doc.frame)
            : item,
        ),
      };
    case "remove-decor":
      return { ...doc, decor: doc.decor.filter(({ id }) => id !== edit.id) };
  }
}
