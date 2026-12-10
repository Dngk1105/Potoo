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

/** Black and white mask as RGBA pixels: white is the person. Same format the worker will send later. */
export function maskToRgba(confidence: Float32Array): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(confidence.length * 4);
  confidence.forEach((value, i) => {
    const gray = Math.round(Math.min(1, Math.max(0, value)) * 255);
    out.set([gray, gray, gray, 255], i * 4);
  });
  return out;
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
