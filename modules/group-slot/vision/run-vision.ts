import { createFaceDetector, createSegmenter, type VisionDelegate } from "@/core/vision";
import {
  faceToFractions,
  maskStats,
  maskToRgba,
  type FaceFraction,
  type MaskStats,
} from "../logic/mask";

export type { VisionDelegate };

export type VisionResult = {
  delegate: VisionDelegate;
  imageSize: { width: number; height: number };
  /** Time to download and start both models. */
  loadMs: number;
  segmentMs: number;
  faceMs: number;
  faces: FaceFraction[];
  stats: MaskStats;
  /** Black and white mask, white is the person. */
  mask: ImageData;
};

export type VisionInput = HTMLImageElement | ImageBitmap | HTMLCanvasElement;

async function timed<T>(work: () => Promise<T> | T): Promise<[T, number]> {
  const start = performance.now();
  const value = await work();
  return [value, Math.round(performance.now() - start)];
}

/**
 * Cut the background and find faces in one picture. Throws when the chosen delegate does not work
 * on this device (GPU on some iPhones), so callers can report that and try CPU.
 */
export async function runVision(
  input: VisionInput,
  delegate: VisionDelegate,
): Promise<VisionResult> {
  const [models, loadMs] = await timed(async () => {
    const [segmenter, detector] = await Promise.all([
      createSegmenter(delegate),
      createFaceDetector(delegate),
    ]);
    return { segmenter, detector };
  });
  try {
    const [segmented, segmentMs] = await timed(() => models.segmenter.segment(input));
    const confidence = segmented.confidenceMasks?.[0];
    if (!confidence) throw new Error("The segmenter returned no mask");
    const values = confidence.getAsFloat32Array().slice();
    const { width, height } = confidence;
    segmented.close();
    const [detected, faceMs] = await timed(() => models.detector.detect(input));
    const size = { width: input.width, height: input.height };
    return {
      delegate,
      imageSize: size,
      loadMs,
      segmentMs,
      faceMs,
      faces: detected.detections.flatMap((d) =>
        d.boundingBox ? [faceToFractions(d.boundingBox, size)] : [],
      ),
      stats: maskStats(values),
      mask: new ImageData(maskToRgba(values), width, height),
    };
  } finally {
    models.segmenter.close();
    models.detector.close();
  }
}
