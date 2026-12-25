/** Share of pixels counted as person, and share of the person's outline that is soft. */
export type MaskStats = {
  /** Pixels at or above the threshold, as a fraction of all pixels. */
  foregroundRatio: number;
  /** Pixels strictly between `low` and `high`, as a fraction of foreground plus those pixels. A high value means a blurry edge. */
  softEdgeRatio: number;
};

const SOFT_LOW = 0.1;
const SOFT_HIGH = 0.9;

export function maskStats(confidence: Float32Array, threshold = 0.5): MaskStats {
  if (confidence.length === 0) return { foregroundRatio: 0, softEdgeRatio: 0 };
  let foreground = 0;
  let soft = 0;
  for (const value of confidence) {
    if (value >= threshold) foreground += 1;
    if (value > SOFT_LOW && value < SOFT_HIGH) soft += 1;
  }
  const outline = foreground + soft;
  return {
    foregroundRatio: foreground / confidence.length,
    softEdgeRatio: outline === 0 ? 0 : soft / outline,
  };
}

const clamped = (share: number) => Math.min(1, Math.max(0, share));

/** Black and white mask as RGBA pixels: white is the person. Same format the worker will send later. */
export function maskToRgba(confidence: Float32Array): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(confidence.length * 4);
  for (let i = 0; i < confidence.length; i++) {
    const at = i * 4;
    out[at] = out[at + 1] = out[at + 2] = Math.round(clamped(confidence[i]!) * 255);
    out[at + 3] = 255;
  }
  return out;
}

/** White pixels, see-through below `low` and solid from `high` on: the mask of `maskToAlpha` in one go. */
export function confidenceToAlpha(
  confidence: Float32Array,
  [low, high]: readonly [number, number],
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(confidence.length * 4).fill(255);
  for (let i = 0; i < confidence.length; i++)
    out[i * 4 + 3] = clamped((confidence[i]! - low) / (high - low)) * 255;
  return out;
}

/** Camera noise stays under this once a tile of the thumbnail averages it out (0 to 255). */
const NOISE = 9;

/** Whether two thumbnails (RGBA) of one camera differ by more than noise anywhere. */
export function hasMoved(before: Uint8ClampedArray, now: Uint8ClampedArray): boolean {
  if (before.length !== now.length) return true;
  for (let i = 0; i < now.length; i += 4) {
    const change =
      Math.abs(now[i]! - before[i]!) +
      Math.abs(now[i + 1]! - before[i + 1]!) +
      Math.abs(now[i + 2]! - before[i + 2]!);
    if (change > NOISE * 3) return true;
  }
  return false;
}

/** A face as fractions of the image, the same units `FaceBox` in `modules/strip` uses. */
export type FaceFraction = { x: number; y: number; width: number; height: number };

export function faceToFractions(
  box: { originX: number; originY: number; width: number; height: number },
  image: { width: number; height: number },
): FaceFraction {
  return {
    x: box.originX / image.width,
    y: box.originY / image.height,
    width: box.width / image.width,
    height: box.height / image.height,
  };
}

type Size = { width: number; height: number };

/** Pixels this likely to be a person join neighbours together. */
const JOINED = 0.3;

/**
 * Keeps only the person at `seed` (fractions): whoever walks by behind goes. Two people touching
 * count as one. Returns the mask as it is when nobody is at `seed`.
 */
export function onlyConnected(
  confidence: Float32Array,
  { width, height }: Size,
  seed: { x: number; y: number },
): Float32Array {
  const column = Math.min(width - 1, Math.max(0, Math.floor(seed.x * width)));
  const row = Math.min(height - 1, Math.max(0, Math.floor(seed.y * height)));
  const start = row * width + column;
  if ((confidence[start] ?? 0) < JOINED) return confidence;

  const kept = new Float32Array(confidence.length);
  const stack = [start];
  const visit = (index: number) => {
    if (kept[index] !== 0 || (confidence[index] ?? 0) < JOINED) return;
    kept[index] = confidence[index]!;
    stack.push(index);
  };
  visit(start);
  while (stack.length > 0) {
    const index = stack.pop()!;
    const x = index % width;
    if (x > 0) visit(index - 1);
    if (x < width - 1) visit(index + 1);
    visit(index - width);
    visit(index + width);
  }
  return kept;
}

/** Keeps only the connected person around `face` in a worker's grayscale RGBA mask (G34). */
export function keepConnectedRgba(
  rgba: Uint8ClampedArray,
  size: Size,
  face: FaceFraction | null,
): Uint8ClampedArray<ArrayBuffer> {
  const pixels = size.width * size.height;
  const confidence = new Float32Array(pixels);
  for (let i = 0; i < pixels; i++) confidence[i] = (rgba[i * 4] ?? 0) / 255;
  const seed = face
    ? { x: face.x + face.width / 2, y: face.y + face.height / 2 }
    : { x: 0.5, y: 0.5 };
  return maskToRgba(onlyConnected(confidence, size, seed));
}

/** Head and shoulders around a face, for devices that cannot find the person's outline. */
export function ovalMask({ width, height }: Size, face: FaceFraction | null): Float32Array {
  const { x, y, width: w, height: h } = face ?? { x: 0.4, y: 0.28, width: 0.2, height: 0.36 };
  const middle = { x: x + w / 2, y: y + h / 2 };
  const inside = (px: number, py: number, cy: number, rx: number, ry: number) =>
    ((px - middle.x) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1;
  return Float32Array.from({ length: width * height }, (_, i) => {
    const px = ((i % width) + 0.5) / width;
    const py = (Math.floor(i / width) + 0.5) / height;
    const isHead = inside(px, py, middle.y - h * 0.1, w * 0.85, h * 0.95);
    const isBody = inside(px, py, middle.y + h * 2.4, w * 1.7, h * 1.7);
    return isHead || isBody ? 1 : 0;
  });
}
