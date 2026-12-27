import { createSegmenter, type VisionPlace } from "@/core/vision";

type Segmenter = Awaited<ReturnType<typeof createSegmenter>>;
export type SegmentPicture = Parameters<Segmenter["segment"]>[0];

/** How sure the model is, per pixel, that it sees a person. */
export type Found = { values: Float32Array; width: number; height: number };

function confidenceOf(ready: Segmenter, picture: SegmentPicture): Found {
  const result = ready.segment(picture);
  try {
    // The last one is the person, whether or not the model also gives the background.
    const mask = result.confidenceMasks?.at(-1);
    if (!mask) throw new Error("The segmenter returned no mask");
    return { values: mask.getAsFloat32Array().slice(), width: mask.width, height: mask.height };
  } finally {
    result.close();
  }
}

/**
 * One segmenter, kept for the page or the worker it lives in. Tries the GPU first.
 * Null from the finder: this device cannot run the model at all.
 */
export function segmenterIn(
  place: VisionPlace,
): (picture: SegmentPicture) => Promise<Found | null> {
  let segmenter: Promise<Segmenter | null> | null = null;
  const start = (delegate: "GPU" | "CPU") =>
    createSegmenter(delegate, "IMAGE", place).catch(() => null);

  function warmUp() {
    segmenter ??= start("GPU").then((ready) => ready ?? start("CPU"));
    return segmenter;
  }

  /** Some phones start the GPU fine and then fail on the first picture. */
  function switchToCpu() {
    segmenter = start("CPU");
    return segmenter;
  }

  return async function findPerson(picture) {
    const ready = await warmUp();
    if (!ready) return null;
    try {
      return confidenceOf(ready, picture);
    } catch {
      const cpu = await switchToCpu();
      try {
        return cpu && confidenceOf(cpu, picture);
      } catch {
        segmenter = Promise.resolve(null);
        return null;
      }
    }
  };
}
