import { createFaceDetector } from "@/core/vision";
import type { DetectedFace } from "../logic/face";

type Model = Awaited<ReturnType<typeof createFaceDetector>>;
type Picture = Parameters<Model["detect"]>[0];

/** One face model for the page or the worker this runs in. */
export function detectorHere() {
  let model: Promise<Model | null> | null = null;

  /** Null for good when this device cannot run it. */
  function warmUp() {
    // The face model is small: the CPU is fast enough and starts ten times sooner than the GPU.
    model ??= createFaceDetector("CPU").catch(() => null);
    return model;
  }

  return {
    warmUp,
    async detect(picture: Picture): Promise<{ faces: DetectedFace[]; ms: number } | null> {
      const ready = await warmUp();
      if (!ready) return null;
      const started = performance.now();
      try {
        const { detections } = ready.detect(picture);
        const ms = performance.now() - started;
        const faces = detections.flatMap(({ boundingBox, keypoints }): DetectedFace[] => {
          if (!boundingBox) return [];
          const { originX, originY, width, height } = boundingBox;
          const [first, second] = keypoints;
          const eyes = first && second ? ([first, second] as const) : null;
          return [{ box: { originX, originY, width, height }, eyes }];
        });
        return { faces, ms };
      } catch {
        return null;
      }
    },
  };
}
