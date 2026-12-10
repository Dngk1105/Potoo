import type { FrameSlot } from "@/core/contracts";
import { buildRenderPlan, type DrawCommand } from "../logic/render";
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

const FILTERS: Record<string, string> = {
  bw: "grayscale(1) contrast(1.1)",
  warm: "sepia(0.5) contrast(1.05)",
  cool: "saturate(0.75) contrast(1.05)",
};

/** Canvas filter string for a strip filter; unknown names draw the image as it is. */
export function canvasFilter(filter: StripFilter | null): string {
  if (!filter) return "none";
  const preset = FILTERS[filter.name];
  if (preset) return preset;
  const { brightness, contrast, saturate, blur } = filter.params;
  const parts = [
    brightness !== undefined && `brightness(${brightness})`,
    contrast !== undefined && `contrast(${contrast})`,
    saturate !== undefined && `saturate(${saturate})`,
    blur !== undefined && `blur(${blur}px)`,
  ].filter(Boolean);
  return parts.length ? parts.join(" ") : "none";
}

function clipPath(ctx: CanvasRenderingContext2D, clip: FrameSlot) {
  ctx.beginPath();
  if (clip.radius && ctx.roundRect)
    ctx.roundRect(clip.x, clip.y, clip.width, clip.height, clip.radius);
  else ctx.rect(clip.x, clip.y, clip.width, clip.height);
  ctx.clip();
}

/** Draw the image like CSS `object-fit: cover` inside the box, mirrored when asked. */
function drawCover(
  ctx: CanvasRenderingContext2D,
  image: Loaded,
  box: { x: number; y: number; width: number; height: number },
  mirrored: boolean,
) {
  const iw = image.width;
  const ih = image.height;
  if (!iw || !ih) return;
  const scale = Math.max(box.width / iw, box.height / ih);
  const sw = box.width / scale;
  const sh = box.height / scale;
  ctx.save();
  if (mirrored) {
    ctx.translate(box.x + box.width, box.y);
    ctx.scale(-1, 1);
    ctx.drawImage(image, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, box.width, box.height);
  } else {
    ctx.drawImage(image, (iw - sw) / 2, (ih - sh) / 2, sw, sh, box.x, box.y, box.width, box.height);
  }
  ctx.restore();
}

/** Width and height of the box a sticker of scale 1 is fitted into, in frame pixels. */
export const STICKER_SIZE = 200;

/** A path starting with "/" is a file of the app itself, such as a built-in sticker. */
export function assetUrlOf(path: string, signed: StripImageSource["asset"]): string | null {
  return path.startsWith("/") ? path : signed(path);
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
  const cache = new Map<string, Promise<Loaded | null>>();
  const images = await Promise.all(
    urls.map((url) => {
      if (!url) return null;
      if (!cache.has(url)) cache.set(url, loadImage(url));
      return cache.get(url)!;
    }),
  );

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
          ctx.filter = canvasFilter(command.filter);
          drawCover(ctx, image, command, command.mirrored);
        }
        break;
      case "scene":
        if (image) {
          clipPath(ctx, command.clip);
          drawCover(ctx, image, command.clip, false);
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
