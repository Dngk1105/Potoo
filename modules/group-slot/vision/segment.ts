import { canvasOf } from "@/modules/strip";
import { maskToRgba, onlyConnected, ovalMask, type FaceFraction } from "../logic/mask";
import type { SegmentReply, SegmentRequest } from "./segment-messages";
import { segmenterIn, type Found } from "./segmenter";

// Where no worker can start (old browser, tests), the page runs the model itself.
const findOnPage = segmenterIn("page");

const LOST = Symbol("worker lost");
type Waiting = (found: Found | null | typeof LOST) => void;

let worker: Worker | null | undefined;
const waiting = new Map<number, Waiting>();
let nextId = 0;

/** A worker that broke hands its open requests back to the page. */
function dropWorker() {
  worker?.terminate();
  worker = null;
  for (const answer of waiting.values()) answer(LOST);
  waiting.clear();
}

function startWorker(): Worker | null {
  if (typeof Worker === "undefined") return null;
  try {
    const started = new Worker(new URL("./segment.worker.ts", import.meta.url), { type: "module" });
    started.addEventListener("message", (event: MessageEvent<SegmentReply>) => {
      waiting.get(event.data.id)?.(event.data.found);
      waiting.delete(event.data.id);
    });
    started.addEventListener("error", dropWorker);
    return started;
  } catch {
    return null;
  }
}

function askWorker(picture: HTMLCanvasElement): Promise<Found | null | typeof LOST> {
  if (worker === undefined) worker = startWorker();
  const image = picture.getContext("2d")?.getImageData(0, 0, picture.width, picture.height);
  if (!worker || !image) return Promise.resolve(LOST);
  const id = nextId;
  nextId += 1;
  const request: SegmentRequest = { id, image };
  const answer = new Promise<Found | null | typeof LOST>((resolve) => waiting.set(id, resolve));
  worker.postMessage(request, { transfer: [image.data.buffer] });
  return answer;
}

async function findPerson(picture: HTMLCanvasElement): Promise<Found | null> {
  const found = await askWorker(picture);
  return found === LOST ? findOnPage(picture) : found;
}

export type PersonMaskOptions = {
  /** Width of the mask in pixels: fewer is faster. */
  width: number;
  /** Where the person's face is, if known. */
  face: FaceFraction | null;
  /** Only the person with that face, not others in the picture. */
  alone: boolean;
};

/** Black and white mask, white is the person. Always gives one, if need be a rough oval. */
export async function personMask(
  picture: HTMLCanvasElement,
  { width, face, alone }: PersonMaskOptions,
): Promise<ImageData> {
  const small = canvasOf(width, Math.round((width * picture.height) / picture.width));
  small.getContext("2d")?.drawImage(picture, 0, 0, small.width, small.height);
  const found = await findPerson(small);
  if (!found) return new ImageData(maskToRgba(ovalMask(small, face)), small.width, small.height);
  const seed = face
    ? { x: face.x + face.width / 2, y: face.y + face.height / 2 }
    : { x: 0.5, y: 0.5 };
  const kept = alone ? onlyConnected(found.values, found, seed) : found.values;
  return new ImageData(maskToRgba(kept), found.width, found.height);
}

const SHOT_MASK_WIDTH = 512;

/** The mask to keep beside a shot. Null if the picture cannot be read. */
export async function shotMask(
  shot: HTMLCanvasElement,
  options: Omit<PersonMaskOptions, "width">,
): Promise<Blob | null> {
  const mask = await personMask(shot, { ...options, width: SHOT_MASK_WIDTH });
  const canvas = canvasOf(mask.width, mask.height);
  canvas.getContext("2d")?.putImageData(mask, 0, 0);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
