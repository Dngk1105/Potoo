import { cutOut } from "./cut-out";
import { loadImage, type Picture } from "./picture";
import type { FrameSlot } from "@/core/contracts";
import { buildRenderPlan, type DrawCommand, type DrawImage } from "../logic/render";
import { canvasFilter, colorMatrix, recolor } from "../logic/filter";
import { placeAccessory, placeShot } from "../logic/shot";
import type { ShotRef, StripDoc, StripFilter } from "../logic/types";
import { MAX_CANVAS_AREA, MAX_CANVAS_SIDE } from "../logic/validate";

/** Servers add the shot row id to every shot, so a strip still draws after an account is deleted. */
export type ResolvedShotRef = ShotRef & { shotId?: string };

/** Tells the renderer where to load pixels from. Return null when an image is not available. */
export type StripImageSource = {
  shot(ref: ResolvedShotRef): string | null;
  /** The mask of a shot, in "shared" mode; without it the whole photo is drawn. */
  mask?(ref: ResolvedShotRef): string | null;
  /** Storage path of a frame overlay, scene or sticker. */
  asset(path: string): string | null;
};

export type DrawStripOptions = {
  /** Output width in pixels; height keeps the frame's ratio. Default is the frame width. */
  width?: number;
  background?: string;
  /** Fail with `IncompleteStripError` instead of leaving out a picture that did not load. */
  complete?: boolean;
};

export class IncompleteStripError extends Error {}

function clipPath(ctx: CanvasRenderingContext2D, clip: FrameSlot) {
  ctx.beginPath();
  if (clip.radius && ctx.roundRect)
    ctx.roundRect(clip.x, clip.y, clip.width, clip.height, clip.radius);
  else ctx.rect(clip.x, clip.y, clip.width, clip.height);
  ctx.clip();
}

/** Draw the image like CSS `object-fit: cover`. */
function drawCover(ctx: CanvasRenderingContext2D, image: Picture, clip: FrameSlot) {
  if (!image.width || !image.height) return;
  const { x, y, width, height } = placeShot(clip, image.width / image.height, null);
  ctx.drawImage(image, x, y, width, height);
}

const canvasHasFilter = () => "filter" in CanvasRenderingContext2D.prototype;

/** Safari has no canvas filter, so there the pixels are changed one by one. */
function recolored(image: Picture, filter: StripFilter): Picture {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return image;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  recolor(pixels.data, colorMatrix(filter));
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

/** A shot with its filter, cropped around the face, then the accessories on that face. */
function drawShot(
  ctx: CanvasRenderingContext2D,
  image: Picture,
  command: DrawImage,
  accessoryImage: (asset: string) => Picture | null,
) {
  if (!image.width || !image.height) return;
  const { x, y, width, height, face, filter } = command;
  if (!face) {
    // ShotImage shows the middle of such a shot, cut to its own box.
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();
  }
  if (command.mirrored) {
    ctx.translate(2 * x + width, 0);
    ctx.scale(-1, 1);
  }
  const rect = placeShot(command, image.width / image.height, face);
  let picture = image;
  if (canvasHasFilter()) ctx.filter = canvasFilter(filter);
  else if (filter) picture = recolored(image, filter);
  ctx.drawImage(picture, rect.x, rect.y, rect.width, rect.height);
  if (canvasHasFilter()) ctx.filter = "none";
  if (!face) return;
  for (const accessory of command.accessories) {
    const worn = accessoryImage(accessory.asset);
    if (!worn) continue;
    const place = placeAccessory(rect, face, accessory);
    ctx.save();
    ctx.translate(place.x, place.y);
    ctx.rotate((place.rotation * Math.PI) / 180);
    ctx.drawImage(worn, -place.size / 2, -place.size / 2, place.size, place.size);
    ctx.restore();
  }
}

/** Width and height of the box a sticker of scale 1 is fitted into, in frame pixels. */
export const STICKER_SIZE = 200;

/**
 * A path starting with "/" is a file of the app itself, such as a built-in sticker. Not "//host":
 * that would be somebody else's server.
 */
export function assetUrlOf(path: string, signed: StripImageSource["asset"]): string | null {
  return /^\/\w/.test(path) ? path : signed(path);
}

function urlOf(command: DrawCommand, source: StripImageSource): string | null {
  switch (command.kind) {
    case "image":
      return source.shot(command.src);
    case "scene":
    case "overlay":
      // An empty overlay path means the frame has no border image.
      return command.path ? assetUrlOf(command.path, source.asset) : null;
    case "sticker":
      return assetUrlOf(command.asset, source.asset);
    default:
      return null;
  }
}

/** Where the painter gets its pictures. Null leaves one out. */
export type Pictures = {
  shot(command: DrawImage): Picture | null;
  asset(path: string): Picture | null;
};

function paintSticker(
  ctx: CanvasRenderingContext2D,
  command: Extract<DrawCommand, { kind: "sticker" }>,
  image: Picture,
) {
  const fit = (STICKER_SIZE * command.scale) / Math.max(image.width, image.height);
  const width = image.width * fit;
  const height = image.height * fit;
  ctx.translate(command.x, command.y);
  ctx.rotate((command.rotation * Math.PI) / 180);
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
}

function paintText(ctx: CanvasRenderingContext2D, command: Extract<DrawCommand, { kind: "text" }>) {
  ctx.translate(command.x, command.y);
  ctx.rotate((command.rotation * Math.PI) / 180);
  ctx.fillStyle = command.color;
  ctx.font = `${command.size}px ${command.font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(command.value, 0, 0);
}

function pictureFor(command: DrawCommand, pictures: Pictures): Picture | null {
  if (command.kind === "image") return pictures.shot(command);
  if (command.kind === "sticker") return pictures.asset(command.asset);
  // An empty overlay path means the frame has no border image.
  if (command.kind === "text" || !command.path) return null;
  return pictures.asset(command.path);
}

function paintPicture(
  ctx: CanvasRenderingContext2D,
  command: Exclude<DrawCommand, { kind: "text" }>,
  image: Picture,
  pictures: Pictures,
) {
  switch (command.kind) {
    case "image":
      clipPath(ctx, command.clip);
      drawShot(ctx, image, command, pictures.asset);
      return;
    case "scene":
      clipPath(ctx, command.clip);
      drawCover(ctx, image, command.clip);
      return;
    case "overlay":
      ctx.drawImage(image, 0, 0, command.width, command.height);
      return;
    case "sticker":
      paintSticker(ctx, command, image);
  }
}

/** Draws a plan, in order. Strip, booth and lobby look the same because all of them use this. */
export function paint(
  ctx: CanvasRenderingContext2D,
  commands: readonly DrawCommand[],
  pictures: Pictures,
) {
  for (const command of commands) {
    const image = pictureFor(command, pictures);
    ctx.save();
    if (command.kind === "text") paintText(ctx, command);
    else if (image) paintPicture(ctx, command, image, pictures);
    ctx.restore();
  }
}

/** Clamps canvas output so saved strips with extreme sizes cannot exhaust tab memory. */
export function safeCanvasSize(
  planWidth: number,
  planHeight: number,
  targetWidth?: number,
): { width: number; height: number; ratio: number } {
  if (
    !Number.isFinite(planWidth) ||
    !Number.isFinite(planHeight) ||
    planWidth <= 0 ||
    planHeight <= 0
  ) {
    throw new RangeError("Invalid strip dimensions");
  }
  if (targetWidth !== undefined && (!Number.isFinite(targetWidth) || targetWidth <= 0)) {
    throw new RangeError("Invalid target width");
  }
  const baseRatio = (targetWidth ?? planWidth) / planWidth;
  const rawWidth = planWidth * baseRatio;
  const rawHeight = planHeight * baseRatio;
  const sideCap = MAX_CANVAS_SIDE / Math.max(rawWidth, rawHeight);
  const areaCap = Math.sqrt(MAX_CANVAS_AREA / (rawWidth * rawHeight));
  const scale = Math.min(1, sideCap, areaCap);
  const finalRatio = baseRatio * scale;
  const width = Math.max(1, Math.round(planWidth * finalRatio));
  const height = Math.max(1, Math.round(planHeight * finalRatio));
  return { width, height, ratio: width / planWidth };
}

/** Whether every photo, and every other picture that has an address, is there. */
function isComplete(
  commands: readonly DrawCommand[],
  source: StripImageSource,
  loaded: ReadonlyMap<string | null, unknown>,
): boolean {
  const photos = commands.filter((command) => command.kind === "image");
  return (
    photos.every(({ src }) => source.shot(src) !== null) && [...loaded.values()].every(Boolean)
  );
}

/**
 * Draw a strip onto a new canvas by walking `buildRenderPlan`. Images that cannot be loaded are
 * skipped, so a missing shot leaves a hole instead of failing the whole strip, unless `complete`.
 */
export async function drawStrip(
  doc: StripDoc,
  source: StripImageSource,
  options: DrawStripOptions = {},
): Promise<HTMLCanvasElement> {
  const plan = buildRenderPlan(doc);
  const { width, height, ratio } = safeCanvasSize(plan.width, plan.height, options.width);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");

  // Fetch every image at once, then draw in plan order.
  const worn = plan.commands.flatMap((command) =>
    command.kind === "image" ? command.accessories : [],
  );
  const masks = plan.commands.map((command) =>
    command.kind === "image" && command.cutOut ? (source.mask?.(command.src) ?? null) : null,
  );
  const wanted = new Set([
    ...plan.commands.map((command) => urlOf(command, source)),
    ...worn.map(({ asset }) => assetUrlOf(asset, source.asset)),
    ...masks,
  ]);
  const loaded = new Map<string | null, HTMLImageElement | null>();
  await Promise.all(
    [...wanted].map(async (url) => {
      if (url) loaded.set(url, (await loadImage(url)) ?? (await loadImage(url)));
    }),
  );
  if (options.complete && !isComplete(plan.commands, source, loaded))
    throw new IncompleteStripError("A picture of the strip did not load");
  // Fonts of the app load when first used, and a canvas does not wait for them.
  const fonts = plan.commands.flatMap((command) => (command.kind === "text" ? [command] : []));
  await Promise.all(
    fonts.map(({ size, font, value }) =>
      document.fonts?.load(`${size}px ${font}`, value).catch(() => []),
    ),
  );
  const pictureOf = (url: string | null) => loaded.get(url) ?? null;

  ctx.scale(ratio, ratio);
  if (options.background) {
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, plan.width, plan.height);
  }
  paint(ctx, plan.commands, {
    shot(command) {
      const photo = pictureOf(source.shot(command.src));
      const mask = command.cutOut ? pictureOf(source.mask?.(command.src) ?? null) : null;
      return photo && mask ? cutOut(photo, mask) : photo;
    },
    asset: (path) => pictureOf(assetUrlOf(path, source.asset)),
  });
  return canvas;
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not export PNG"))),
      "image/png",
    );
  });
}

/** Save a PNG through a temporary link; works on laptops and phones. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
