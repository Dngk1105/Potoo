import type { FrameSlot } from "@/core/contracts";
import { buildRenderPlan, type DrawCommand, type DrawImage } from "../logic/render";
import { canvasFilter, colorMatrix, recolor } from "../logic/filter";
import { placeAccessory, placeShot } from "../logic/shot";
import type { ShotRef, StripDoc, StripFilter } from "../logic/types";

/** Servers add the shot row id to every shot, so a strip still draws after an account is deleted. */
export type ResolvedShotRef = ShotRef & { shotId?: string };

/** Tells the renderer where to load pixels from. Return null when an image is not available. */
export type StripImageSource = {
  shot(ref: ResolvedShotRef): string | null;
  /** Storage path of a frame overlay, scene or sticker. */
  asset(path: string): string | null;
};

export type DrawStripOptions = {
  /** Output width in pixels; height keeps the frame's ratio. Default is the frame width. */
  width?: number;
  background?: string;
};

type Loaded = HTMLImageElement | ImageBitmap;

function loadImage(url: string): Promise<Loaded | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

function clipPath(ctx: CanvasRenderingContext2D, clip: FrameSlot) {
  ctx.beginPath();
  if (clip.radius && ctx.roundRect)
    ctx.roundRect(clip.x, clip.y, clip.width, clip.height, clip.radius);
  else ctx.rect(clip.x, clip.y, clip.width, clip.height);
  ctx.clip();
}

/** Draw the image like CSS `object-fit: cover`. */
function drawCover(ctx: CanvasRenderingContext2D, image: Loaded, clip: FrameSlot) {
  if (!image.width || !image.height) return;
  const { x, y, width, height } = placeShot(clip, image.width / image.height, null);
  ctx.drawImage(image, x, y, width, height);
}

const canvasHasFilter = () => "filter" in CanvasRenderingContext2D.prototype;

/** Safari has no canvas filter, so there the pixels are changed one by one. */
function recolored(image: Loaded, filter: StripFilter): Loaded | HTMLCanvasElement {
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
  image: Loaded,
  command: DrawImage,
  accessoryImage: (asset: string) => Loaded | null,
) {
  if (!image.width || !image.height) return;
  const { x, y, width, height, face, filter } = command;
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  if (command.mirrored) {
    ctx.translate(2 * x + width, 0);
    ctx.scale(-1, 1);
  }
  const rect = placeShot(command, image.width / image.height, face);
  let picture: Loaded | HTMLCanvasElement = image;
  if (canvasHasFilter()) ctx.filter = canvasFilter(filter);
  else if (filter) picture = recolored(image, filter);
  ctx.drawImage(picture, rect.x, rect.y, rect.width, rect.height);
  ctx.filter = "none";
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

/**
 * Draw a strip onto a new canvas by walking `buildRenderPlan`. Images that cannot be loaded are
 * skipped, so a missing shot leaves a hole instead of failing the whole strip.
 */
export async function drawStrip(
  doc: StripDoc,
  source: StripImageSource,
  options: DrawStripOptions = {},
): Promise<HTMLCanvasElement> {
  const plan = buildRenderPlan(doc);
  const ratio = (options.width ?? plan.width) / plan.width;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(plan.width * ratio);
  canvas.height = Math.round(plan.height * ratio);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");

  // Fetch every image at once, then draw in plan order.
  const urls = plan.commands.map((command) => urlOf(command, source));
  const worn = plan.commands.flatMap((command) =>
    command.kind === "image" ? command.accessories : [],
  );
  const accessoryUrl = (asset: string) => assetUrlOf(asset, source.asset);
  const wanted = new Set([...urls, ...worn.map(({ asset }) => accessoryUrl(asset))]);
  const loaded = new Map<string | null, Loaded | null>();
  await Promise.all(
    [...wanted].map(async (url) => {
      if (url) loaded.set(url, await loadImage(url));
    }),
  );
  const images = urls.map((url) => loaded.get(url) ?? null);

  ctx.scale(ratio, ratio);
  if (options.background) {
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, plan.width, plan.height);
  }
  plan.commands.forEach((command, i) => {
    const image = images[i];
    ctx.save();
    switch (command.kind) {
      case "image":
        if (image) {
          clipPath(ctx, command.clip);
          drawShot(ctx, image, command, (asset) => loaded.get(accessoryUrl(asset)) ?? null);
        }
        break;
      case "scene":
        if (image) {
          clipPath(ctx, command.clip);
          drawCover(ctx, image, command.clip);
        }
        break;
      case "overlay":
        if (image) ctx.drawImage(image, 0, 0, command.width, command.height);
        break;
      case "sticker":
        if (image) {
          const fit = (STICKER_SIZE * command.scale) / Math.max(image.width, image.height);
          const w = image.width * fit;
          const h = image.height * fit;
          ctx.translate(command.x, command.y);
          ctx.rotate((command.rotation * Math.PI) / 180);
          ctx.drawImage(image, -w / 2, -h / 2, w, h);
        }
        break;
      case "text":
        ctx.translate(command.x, command.y);
        ctx.rotate((command.rotation * Math.PI) / 180);
        ctx.fillStyle = command.color;
        ctx.font = `${command.size}px ${command.font}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(command.value, 0, 0);
        break;
    }
    ctx.restore();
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
