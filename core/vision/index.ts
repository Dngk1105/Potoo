import type { FaceDetector, ImageSegmenter } from "@mediapipe/tasks-vision";

export type VisionDelegate = "GPU" | "CPU";

// Pinned to the installed package version; models come from Google's public model bucket.
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm";
const SEGMENTER_MODEL =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";
const FACE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";

/** The library is large, so it is only downloaded when something needs it. */
async function load() {
  const vision = await import("@mediapipe/tasks-vision");
  return { vision, files: await vision.FilesetResolver.forVisionTasks(WASM_URL) };
}

export async function createFaceDetector(delegate: VisionDelegate): Promise<FaceDetector> {
  const { vision, files } = await load();
  return vision.FaceDetector.createFromOptions(files, {
    baseOptions: { modelAssetPath: FACE_MODEL, delegate },
    runningMode: "IMAGE",
  });
}

export async function createSegmenter(
  delegate: VisionDelegate,
  runningMode: "IMAGE" | "VIDEO" = "IMAGE",
): Promise<ImageSegmenter> {
  const { vision, files } = await load();
  return vision.ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetPath: SEGMENTER_MODEL, delegate },
    runningMode,
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });
}
