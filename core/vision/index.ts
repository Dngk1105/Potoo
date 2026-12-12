import type { FaceDetector, ImageSegmenter } from "@mediapipe/tasks-vision";

export type VisionDelegate = "GPU" | "CPU";

// Copied from the package by scripts/copy-vision.mjs; models come from Google's public model bucket.
const WASM_URL = "/vision/1.3.0";
const SEGMENTER_MODEL =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";
const FACE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";

/** Where the model runs: a module worker cannot `importScripts`, so it needs the ES module build. */
export type VisionPlace = "page" | "worker";

/** The library is large, so it is only downloaded when something needs it. */
async function load(place: VisionPlace = "page") {
  const vision = await import("@mediapipe/tasks-vision");
  return {
    vision,
    files: await vision.FilesetResolver.forVisionTasks(WASM_URL, place === "worker"),
  };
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
  place: VisionPlace = "page",
): Promise<ImageSegmenter> {
  const { vision, files } = await load(place);
  return vision.ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetPath: SEGMENTER_MODEL, delegate },
    // A worker has no DOM canvas for the GPU delegate.
    ...(place === "worker" ? { canvas: new OffscreenCanvas(1, 1) } : {}),
    runningMode,
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });
}
