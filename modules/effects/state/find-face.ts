import type { FaceBox } from "@/modules/strip";
import { createAsker, LOST } from "@/core/vision";
import type { FaceReply, FaceRequest } from "./face-messages";
import { faceBoxOf, type DetectedFace } from "../logic/face";
import { detectorHere } from "./face-detector";

type Picture = HTMLVideoElement | HTMLCanvasElement;
type OnDetection = (finishedAt: number, duration: number) => void;
type Detected = { faces: DetectedFace[]; ms: number };

const finder = createAsker<FaceRequest, FaceReply>(
  () => new Worker(new URL("./face.worker.ts", import.meta.url), { type: "module" }),
);
// Where no worker can start (old browser, tests), the page runs the model itself.
const onPage = detectorHere();

/** The model looks at 128 by 128 pixels: sending more only costs time. */
const WIDTH = 256;
/** The tile and the group stage look at the same video: a result this fresh serves both. */
const FRESH_MS = 120;

/** Downloads the model ahead of time. */
export async function warmUpFaces(): Promise<void> {
  const reply = await finder.ask({ picture: null });
  if (reply === LOST || !reply.ready) await onPage.warmUp();
}

const sizeOf = (picture: Picture) =>
  picture instanceof HTMLVideoElement
    ? { width: picture.videoWidth, height: picture.videoHeight }
    : { width: picture.width, height: picture.height };

type Size = ReturnType<typeof sizeOf>;

function scaled({ box, eyes }: DetectedFace, by: number): DetectedFace {
  return {
    box: {
      originX: box.originX * by,
      originY: box.originY * by,
      width: box.width * by,
      height: box.height * by,
    },
    eyes,
  };
}

/** Null when there is no worker that can do it. */
async function detectInWorker(picture: Picture, { width, height }: Size): Promise<Detected | null> {
  if (finder.isLost() || typeof createImageBitmap !== "function") return null;
  const resizeWidth = Math.min(WIDTH, width);
  let small: ImageBitmap;
  try {
    small = await createImageBitmap(picture, {
      resizeWidth,
      resizeHeight: Math.max(1, Math.round((resizeWidth * height) / width)),
    });
  } catch {
    return null;
  }
  const reply = await finder.ask({ picture: small }, [small]);
  if (reply === LOST) return null;
  if (!reply.ready) {
    finder.drop();
    return null;
  }
  return { faces: reply.faces.map((face) => scaled(face, width / resizeWidth)), ms: reply.ms };
}

async function look(picture: Picture, onDetection?: OnDetection): Promise<FaceBox | null> {
  const size = sizeOf(picture);
  if (!size.width || !size.height) {
    // No picture yet: a good moment to get the model.
    await warmUpFaces();
    return null;
  }
  const detected = (await detectInWorker(picture, size)) ?? (await onPage.detect(picture));
  if (!detected) return null;
  try {
    onDetection?.(performance.now(), detected.ms);
  } catch {
    // Observability must not affect face detection.
  }
  const largest = detected.faces.sort((a, b) => b.box.width - a.box.width)[0];
  return largest ? faceBoxOf(largest, size) : null;
}

const recent = new WeakMap<HTMLVideoElement, { at: number; face: Promise<FaceBox | null> }>();

/** The largest face, or null: nobody there, no picture yet, or the device cannot look for it. */
export function findFace(picture: Picture, onDetection?: OnDetection): Promise<FaceBox | null> {
  if (!(picture instanceof HTMLVideoElement)) return look(picture, onDetection);
  const now = performance.now();
  const known = recent.get(picture);
  if (known && now - known.at < FRESH_MS) return known.face;
  const face = look(picture, onDetection).catch(() => null);
  recent.set(picture, { at: now, face });
  return face;
}
