import type { FaceBox } from "@/modules/strip";

type Point = { x: number; y: number };

/** What the detector reports: the box in pixels, the eyes as fractions of the picture. */
export type DetectedFace = {
  box: { originX: number; originY: number; width: number; height: number };
  eyes: readonly [Point, Point] | null;
};

/** Eyes sit this far above the center of every FaceBox, in face heights. */
const EYES_ABOVE_CENTER = 0.12;

/** Turns with the head: its center is measured from the eyes when they are known. */
export function faceBoxOf(
  { box, eyes }: DetectedFace,
  picture: { width: number; height: number },
): FaceBox {
  const size = {
    width: box.width / picture.width,
    height: box.height / picture.height,
    aspect: picture.width / picture.height,
  };
  if (!eyes) {
    const at = { x: box.originX / picture.width, y: box.originY / picture.height };
    return { ...at, ...size, rotation: 0 };
  }
  const [left, right] = [...eyes].sort((a, b) => a.x - b.x) as [Point, Point];
  const angle = Math.atan2((right.y - left.y) * picture.height, (right.x - left.x) * picture.width);
  const down = EYES_ABOVE_CENTER * box.height;
  const centerX = ((left.x + right.x) / 2) * picture.width - Math.sin(angle) * down;
  const centerY = ((left.y + right.y) / 2) * picture.height + Math.cos(angle) * down;
  return {
    x: centerX / picture.width - size.width / 2,
    y: centerY / picture.height - size.height / 2,
    ...size,
    rotation: (angle * 180) / Math.PI,
  };
}
