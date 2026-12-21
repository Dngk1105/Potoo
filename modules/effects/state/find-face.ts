import type { FaceBox } from "@/modules/strip";
import { createFaceDetector } from "@/core/vision";
import { faceBoxOf } from "../logic/face";

type Picture = HTMLVideoElement | HTMLCanvasElement;
type Detector = Awaited<ReturnType<typeof createFaceDetector>>;

let detector: Promise<Detector | null> | null = null;

/** Downloads the model ahead of time. Null for good when this device cannot run it. */
export function warmUpFaces(): Promise<Detector | null> {
  // The face model is small: the CPU is fast enough and starts ten times sooner than the GPU.
  detector ??= createFaceDetector("CPU").catch(() => null);
  return detector;
}

const sizeOf = (picture: Picture) =>
  picture instanceof HTMLVideoElement
    ? { width: picture.videoWidth, height: picture.videoHeight }
    : { width: picture.width, height: picture.height };

/** The largest face, or null: nobody there, no picture yet, or the device cannot look for it. */
export async function findFace(
  picture: Picture,
  onDetection?: (finishedAt: number, duration: number) => void,
): Promise<FaceBox | null> {
  const ready = await warmUpFaces();
  const size = sizeOf(picture);
  if (!ready || !size.width || !size.height) return null;
  try {
    const started = onDetection ? performance.now() : 0;
    const result = ready.detect(picture);
    if (onDetection) {
      const finished = performance.now();
      try {
        onDetection(finished, finished - started);
      } catch {
        // Observability must not affect face detection.
      }
    }
    const faces = result.detections.flatMap(({ boundingBox, keypoints }) => {
      if (!boundingBox) return [];
      const [first, second] = keypoints;
      return [{ box: boundingBox, eyes: first && second ? ([first, second] as const) : null }];
    });
    const largest = faces.sort((a, b) => b.box.width - a.box.width)[0];
    return largest ? faceBoxOf(largest, size) : null;
  } catch {
    return null;
  }
}
