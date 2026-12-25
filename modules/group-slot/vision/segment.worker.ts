import type { LiveMask, LiveRequest, SegmentReply, SegmentRequest } from "./segment-messages";
import { confidenceToAlpha, hasMoved, onlyConnected } from "../logic/mask";
/*
 * Runs the person segmenter off the main thread. The first GPU picture compiles shaders and blocks
 * whatever thread it runs on for seconds; on the page that froze the lobby and swallowed toasts.
 */
import { segmenterIn } from "./segmenter";

const findPerson = segmenterIn("worker");

const THUMBNAIL = { width: 32, height: 24 };
const small = new OffscreenCanvas(THUMBNAIL.width, THUMBNAIL.height);
const alphaCanvas = new OffscreenCanvas(1, 1);

function thumbnailOf(picture: ImageBitmap): Uint8ClampedArray {
  const context = small.getContext("2d", { willReadFrequently: true })!;
  context.imageSmoothingQuality = "medium";
  context.drawImage(picture, 0, 0, small.width, small.height);
  return context.getImageData(0, 0, small.width, small.height).data;
}

async function liveMask({
  picture,
  since,
  face,
  alone,
  edge,
}: LiveRequest): Promise<LiveMask | null> {
  const thumbnail = thumbnailOf(picture);
  if (since && !hasMoved(since, thumbnail)) return { alpha: null, thumbnail: since };
  const found = await findPerson(picture);
  if (!found) return null;
  const seed = face
    ? { x: face.x + face.width / 2, y: face.y + face.height / 2 }
    : { x: 0.5, y: 0.5 };
  const kept = alone ? onlyConnected(found.values, found, seed) : found.values;
  alphaCanvas.width = found.width;
  alphaCanvas.height = found.height;
  alphaCanvas
    .getContext("2d")!
    .putImageData(new ImageData(confidenceToAlpha(kept, edge), found.width, found.height), 0, 0);
  return { alpha: alphaCanvas.transferToImageBitmap(), thumbnail };
}

async function answer(request: SegmentRequest): Promise<[SegmentReply, Transferable[]]> {
  const { id } = request;
  if ("image" in request) {
    const found = await findPerson(request.image).catch(() => null);
    return [{ id, found }, found ? [found.values.buffer] : []];
  }
  try {
    const live = await liveMask(request).catch(() => null);
    return [{ id, live }, live?.alpha ? [live.alpha] : []];
  } finally {
    request.picture.close();
  }
}

addEventListener("message", ({ data }: MessageEvent<SegmentRequest>) => {
  void answer(data)
    .then(([reply, transfer]) => postMessage(reply, { transfer }))
    // Never leave the page waiting.
    .catch(() => {
      const nothing: SegmentReply =
        "image" in data ? { id: data.id, found: null } : { id: data.id, live: null };
      postMessage(nothing);
    });
});
