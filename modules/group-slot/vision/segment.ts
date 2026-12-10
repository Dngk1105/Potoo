import { createSegmenter } from "@/core/vision";
import { canvasOf } from "@/modules/strip";
import { maskToRgba, onlyConnected, ovalMask, type FaceFraction } from "../logic/mask";

type Segmenter = Awaited<ReturnType<typeof createSegmenter>>;

let segmenter: Promise<Segmenter | null> | null = null;

const start = (delegate: "GPU" | "CPU") => createSegmenter(delegate).catch(() => null);

/** Downloads the model ahead of time. Null when this device cannot run it. */
function warmUpSegmenter(): Promise<Segmenter | null> {
  segmenter ??= start("GPU").then((ready) => ready ?? start("CPU"));
  return segmenter;
}

/** Some phones start the GPU fine and then fail on the first picture. */
function switchToCpu() {
  segmenter = start("CPU");
  return segmenter;
}

function confidenceOf(ready: Segmenter, picture: HTMLCanvasElement) {
  const result = ready.segment(picture);
  try {
    // The last one is the person, whether or not the model also gives the background.
    const mask = result.confidenceMasks?.at(-1);
    if (!mask) throw new Error("The segmenter returned no mask");
    return { values: mask.getAsFloat32Array().slice(), width: mask.width, height: mask.height };
  } finally {
    result.close();
  }
}

async function findPerson(picture: HTMLCanvasElement) {
  const ready = await warmUpSegmenter();
  if (!ready) return null;
  try {
    return confidenceOf(ready, picture);
  } catch {
    const cpu = await switchToCpu();
    try {
      return cpu && confidenceOf(cpu, picture);
    } catch {
      segmenter = Promise.resolve(null);
      return null;
    }
  }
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
