import type { FrameSlot } from "@/core/contracts";
import type { Box } from "./shot";
import type { FaceBox, LayerPlacement, SlotScene, StripDoc, StripLayer } from "./types";

/** How a person's head is sized and placed in a shared slot. Everything is a fraction of the slot. */
type Spot = Pick<LayerPlacement, "x" | "y" | "scale" | "row">;

const front = (x: number, y: number, scale: number): Spot => ({ x, y, scale, row: "front" });
const back = (x: number, y: number, scale: number): Spot => ({ x, y, scale, row: "back" });

/** Where 1, 2, 3 or 4 people stand until the host moves them: shoulder to shoulder. */
const SPOTS: readonly (readonly Spot[])[] = [
  [front(0.5, 0.42, 1.15)],
  [front(0.36, 0.46, 1.15), front(0.64, 0.46, 1.15)],
  [front(0.29, 0.52, 0.95), front(0.71, 0.52, 0.95), back(0.5, 0.34, 0.9)],
  [front(0.25, 0.54, 0.85), front(0.75, 0.54, 0.85), back(0.39, 0.34, 0.8), back(0.62, 0.34, 0.8)],
];

export function spotsFor(count: number): readonly Spot[] {
  return SPOTS[Math.min(count, SPOTS.length) - 1] ?? [];
}

/** Nobody floats, leaves the slot, or grows out of it. */
const LIMITS = {
  x: [0.08, 0.92],
  scale: [0.5, 1.8],
  front: [0.15, 0.9],
  back: [0.15, 0.8],
} as const;

const clamp = (value: number, [min, max]: readonly [number, number]) =>
  Math.min(max, Math.max(min, value));

export function keepOnStage(placement: LayerPlacement): LayerPlacement {
  return {
    ...placement,
    x: clamp(placement.x, LIMITS.x),
    y: clamp(placement.y, LIMITS[placement.row]),
    scale: clamp(placement.scale, LIMITS.scale),
  };
}

/** Height of a face at scale 1, as a share of the slot's short side. */
const FACE_SIZE = 0.25;
/** The scene's foreground hides this much at the bottom, for people in the back row. */
const FOREGROUND = 0.12;
/** This share of a picture goes below the floor: its lower edge fades out (ui/cut-out.ts). */
const SUNK = 0.06;
/** A face further away than this is not made any larger: it would be a blur. */
const MIN_FACE = 0.08;
/** For someone whose face was never found. */
const USUAL_FACE: FaceBox = {
  x: 0.4,
  y: 0.28,
  width: 0.2,
  height: 0.36,
  rotation: 0,
  aspect: 16 / 9,
};

/**
 * Where the whole photo of a person goes in a shared slot. Sized by the face, so that sitting near
 * or far from the camera makes no difference; the face lands on the spot.
 */
export function placePerson(
  clip: FrameSlot,
  { x, y, scale, row, mirrored, lifted }: LayerPlacement,
  face: FaceBox | null | undefined,
): Box {
  const { aspect, ...at } = face ?? USUAL_FACE;
  const faceHeight = FACE_SIZE * Math.min(clip.width, clip.height) * scale;
  const height = faceHeight / Math.max(at.height, MIN_FACE);
  const width = height * aspect;
  const faceX = at.x + at.width / 2;
  const faceY = at.y + at.height / 2;
  // Cameras show the upper body only; where it is cut off must not be seen.
  const floor = clip.y + clip.height * (row === "back" ? 1 - FOREGROUND : 1);
  const wanted = clip.y + clip.height * y - faceY * height;
  return {
    x: clip.x + clip.width * x - (mirrored ? 1 - faceX : faceX) * width,
    y: lifted ? wanted : Math.max(wanted, floor - height * (1 - SUNK)),
    width,
    height,
  };
}

/** Where the face of a person ends up, as fractions of the slot. */
export function standsAt(
  clip: FrameSlot,
  placement: LayerPlacement,
  face: FaceBox | null | undefined,
): { x: number; y: number } {
  const { y, height } = placePerson(clip, placement, face);
  const at = face ?? USUAL_FACE;
  return { x: placement.x, y: (y + (at.y + at.height / 2) * height - clip.y) / clip.height };
}

/** Moves one person, in every slot: one arrangement serves the whole session. */
export function arrange(
  doc: StripDoc,
  userId: string,
  change: Partial<Omit<LayerPlacement, "mirrored">>,
): StripDoc {
  const move = (layer: StripLayer): StripLayer =>
    layer.shot?.userId === userId
      ? { ...layer, placement: keepOnStage({ ...layer.placement, ...change }) }
      : layer;
  return {
    ...doc,
    slots: doc.slots.map((slot) => ({ ...slot, layers: slot.layers.map(move) })),
  };
}

/** Puts one person in front of everyone else in their row. */
export function bringForward(doc: StripDoc, userId: string): StripDoc {
  const isThem = ({ shot }: StripLayer) => shot?.userId === userId;
  return {
    ...doc,
    slots: doc.slots.map((slot) => ({
      ...slot,
      layers: [...slot.layers.filter((layer) => !isThem(layer)), ...slot.layers.filter(isThem)],
    })),
  };
}

export function setScene(doc: StripDoc, slotIndex: number, scene: SlotScene | null): StripDoc {
  return {
    ...doc,
    slots: doc.slots.map((slot) => (slot.index === slotIndex ? { ...slot, scene } : slot)),
  };
}

/** One slot as a strip of its own, to show live. Null when there is no such slot. */
export function soloSlot(
  doc: StripDoc,
  slotIndex: number,
  lookOf: (userId: string) => Partial<StripLayer>,
): StripDoc | null {
  const slot = doc.slots.find(({ index }) => index === slotIndex);
  const box = doc.frame.slots[slotIndex];
  if (!slot || !box) return null;
  const layers = slot.layers.map((layer) => ({
    ...layer,
    ...(layer.shot && lookOf(layer.shot.userId)),
  }));
  return {
    ...doc,
    frame: {
      ...doc.frame,
      width: box.width,
      height: box.height,
      overlay: "",
      slots: [{ ...box, x: 0, y: 0, radius: 0 }],
    },
    slots: [{ ...slot, index: 0, layers }],
    decor: [],
  };
}
