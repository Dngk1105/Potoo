import { createAsker, LOST } from "@/core/vision";
import { canvasOf, MASK_EDGE } from "@/modules/strip";
import type { LiveMask, LiveRequest, SegmentReply, SegmentRequest } from "./segment-messages";
import { maskToRgba, onlyConnected, ovalMask, type FaceFraction } from "../logic/mask";
import { segmenterIn, type Found } from "./segmenter";

// Where no worker can start (old browser, tests), the page runs the model itself.
const findOnPage = segmenterIn("page");

const segmenter = createAsker<SegmentRequest, SegmentReply>(
  () => new Worker(new URL("./segment.worker.ts", import.meta.url), { type: "module" }),
);

async function findPerson(picture: HTMLCanvasElement): Promise<Found | null> {
  const image = picture.getContext("2d")?.getImageData(0, 0, picture.width, picture.height);
  const reply = image ? await segmenter.ask({ image }, [image.data.buffer]) : LOST;
  if (reply !== LOST && "found" in reply && reply.found) return reply.found;
  // The worker could not start the model (no WebGL there, say); the page may still manage.
  if (reply !== LOST) segmenter.drop();
  return findOnPage(picture);
}

/** Where live pictures are cut. "page" is the slow way out, for browsers whose worker cannot. */
export const cutPlace = (): "worker" | "page" => (segmenter.isLost() ? "page" : "worker");

export type LiveMaskOptions = Pick<LiveRequest, "since" | "face" | "alone"> & {
  /** Width of the mask in pixels: fewer is faster. */
  width: number;
};

/**
 * The mask of a live picture, made in the worker without reading a pixel back on the page.
 * Null when there is no such worker: use `personMask`.
 */
export async function liveMask(
  picture: HTMLCanvasElement,
  { width, ...options }: LiveMaskOptions,
): Promise<LiveMask | null> {
  if (segmenter.isLost() || typeof createImageBitmap !== "function") return null;
  let small: ImageBitmap;
  try {
    small = await createImageBitmap(picture, {
      resizeWidth: width,
      resizeHeight: Math.round((width * picture.height) / picture.width),
    });
  } catch {
    return null;
  }
  const reply = await segmenter.ask({ ...options, edge: MASK_EDGE, picture: small }, [small]);
  if (reply === LOST) return null;
  if ("live" in reply && reply.live) return reply.live;
  segmenter.drop();
  return null;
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
  // Read back on every frame, so keep it on the CPU.
  small
    .getContext("2d", { willReadFrequently: true })
    ?.drawImage(picture, 0, 0, small.width, small.height);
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
