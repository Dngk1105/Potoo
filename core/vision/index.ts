import type { FaceDetector, ImageSegmenter } from "@mediapipe/tasks-vision";
import { keepMetricsHome } from "./keep-metrics-home";

export { createAsker, LOST } from "./ask-worker";

export type VisionDelegate = "GPU" | "CPU";

// Copied from the package by scripts/copy-vision.mjs; models come from Google's public model bucket.
const WASM_URL = "/vision/1.3.0";
const SEGMENTER_MODEL =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";
const FACE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";

/** Where the model runs. */
export type VisionPlace = "page" | "worker";

/**
 * Turbopack starts workers as classic ones, whatever `type` they are asked for with. MediaPipe loads its
 * wasm glue with `importScripts` there, which cannot read the ES module build; only a real module worker,
 * where `importScripts` throws, needs that one.
 */
export function needsModuleBuild(
  scope: { importScripts?: (...urls: string[]) => void } = globalThis as never,
): boolean {
  if (typeof scope.importScripts !== "function") return false;
  try {
    scope.importScripts();
    return false;
  } catch {
    return true;
  }
}

// MediaPipe writes its C++ log to stderr, so plain notices reach console.error and the Next dev overlay.
function printErr(...line: unknown[]) {
  const log = String(line[0]).startsWith("INFO:") ? console.debug : console.error;
  log(...line);
}

// The wasm loader reads `self.Module` when it starts a task and clears it afterwards, so set it before each one.
function routeNotices() {
  Object.assign(self, { Module: { printErr } });
}

/** The library is large, so it is only downloaded when something needs it. */
async function load() {
  keepMetricsHome();
  const vision = await import("@mediapipe/tasks-vision");
  return {
    vision,
    files: await vision.FilesetResolver.forVisionTasks(WASM_URL, needsModuleBuild()),
  };
}

export async function createFaceDetector(delegate: VisionDelegate): Promise<FaceDetector> {
  const { vision, files } = await load();
  routeNotices();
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
  const { vision, files } = await load();
  routeNotices();
  return vision.ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetPath: SEGMENTER_MODEL, delegate },
    // A worker has no DOM canvas for the GPU delegate.
    ...(place === "worker" ? { canvas: new OffscreenCanvas(1, 1) } : {}),
    runningMode,
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });
}
