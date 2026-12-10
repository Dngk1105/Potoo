import type { FaceBox, ShotLook, ShotRef, StripAccessory, StripDoc, StripLayer } from "./types";

export type Box = { x: number; y: number; width: number; height: number };

/** Where a cropped face sits in its slot: a little above the middle leaves room for shoulders. */
const FACE_AT = { x: 0.5, y: 0.45 };

function slide(start: number, size: number, full: number, at: number, focus: number): number {
  const wanted = start + size * at - focus * full;
  // Never further than the edge of the photo.
  return Math.min(start, Math.max(start + size - full, wanted));
}

/**
 * Where the whole shot goes so that it covers `box` and the face stays in view. What sticks out is
 * for the caller to cut off. Without a face the middle shows.
 */
export function placeShot(box: Box, aspect: number, face: FaceBox | null): Box {
  const width = Math.max(box.width, box.height * aspect);
  const height = width / aspect;
  const focusX = face ? face.x + face.width / 2 : 0.5;
  const focusY = face ? face.y + face.height / 2 : 0.5;
  return {
    x: slide(box.x, box.width, width, face ? FACE_AT.x : 0.5, focusX),
    y: slide(box.y, box.height, height, face ? FACE_AT.y : 0.5, focusY),
    width,
    height,
  };
}

/** Center, side and rotation (degrees) of an accessory on a shot drawn at `rect`. */
export function placeAccessory(
  rect: Box,
  face: FaceBox,
  accessory: Pick<StripAccessory, "x" | "y" | "scale" | "rotation">,
): { x: number; y: number; size: number; rotation: number } {
  const width = face.width * rect.width;
  const height = face.height * rect.height;
  const angle = (face.rotation * Math.PI) / 180;
  const right = accessory.x * width;
  const down = accessory.y * height;
  return {
    x:
      rect.x +
      (face.x + face.width / 2) * rect.width +
      right * Math.cos(angle) -
      down * Math.sin(angle),
    y:
      rect.y +
      (face.y + face.height / 2) * rect.height +
      right * Math.sin(angle) +
      down * Math.cos(angle),
    size: accessory.scale * width,
    rotation: face.rotation + accessory.rotation,
  };
}

/** Changes what one layer wears. Returns a new doc. */
export function withLook(doc: StripDoc, layerId: string, look: Partial<ShotLook>): StripDoc {
  const change = (layer: StripLayer) => (layer.id === layerId ? { ...layer, ...look } : layer);
  return {
    ...doc,
    slots: doc.slots.map((slot) => ({ ...slot, layers: slot.layers.map(change) })),
  };
}

/** Puts the looks saved with the shots on their layers, as the server does when it ends a session. */
export function applyLooks(
  doc: StripDoc,
  lookOf: (shot: ShotRef) => ShotLook | null | undefined,
): StripDoc {
  const dress = (layer: StripLayer): StripLayer => ({
    ...layer,
    ...(layer.shot && lookOf(layer.shot)),
  });
  return {
    ...doc,
    slots: doc.slots.map((slot) => ({ ...slot, layers: slot.layers.map(dress) })),
  };
}
