import * as React from "react";
import { loadImage, type Picture } from "./picture";

/** Below the first value a pixel is background, above the second it is the person. */
export const MASK_EDGE = [0.45, 0.8] as const;
/** Share of the width over which someone cut off by the side of their camera fades out. */
export const SIDE_FADE = 0.1;

/** A black and white mask (white is the person) as see-through pixels. Changes `mask`. */
export function maskToAlpha(mask: ImageData): ImageData {
  const { data } = mask;
  for (let i = 0; i < data.length; i += 4) {
    const share = (data[i]! / 255 - MASK_EDGE[0]) / (MASK_EDGE[1] - MASK_EDGE[0]);
    data[i] = data[i + 1] = data[i + 2] = 255;
    data[i + 3] = Math.min(1, Math.max(0, share)) * 255;
  }
  return mask;
}

export function canvasOf(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Share of the height over which the lower edge fades out. */
export const FOOT_FADE = 0.06;

/** Where the camera cut someone off must not be a straight line. */
function fadeSides(context: CanvasRenderingContext2D, width: number, height: number) {
  const fade = context.createLinearGradient(0, 0, width, 0);
  fade.addColorStop(0, "transparent");
  fade.addColorStop(SIDE_FADE, "black");
  fade.addColorStop(1 - SIDE_FADE, "black");
  fade.addColorStop(1, "transparent");
  context.fillStyle = fade;
  context.fillRect(0, 0, width, height);
  const foot = context.createLinearGradient(0, 0, 0, height);
  foot.addColorStop(1 - FOOT_FADE, "black");
  foot.addColorStop(1, "transparent");
  context.fillStyle = foot;
  context.fillRect(0, 0, width, height);
}

/** Draws the person in `picture` on `canvas`. `alpha` is see-through where the background is. */
export function paintCutOut(
  canvas: HTMLCanvasElement,
  picture: CanvasImageSource,
  alpha: CanvasImageSource,
) {
  const { width, height } = canvas;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, width, height);
  context.drawImage(picture, 0, 0, width, height);
  context.globalCompositeOperation = "destination-in";
  context.drawImage(alpha, 0, 0, width, height);
  fadeSides(context, width, height);
  context.globalCompositeOperation = "source-over";
}

/** The person in a photo, given the photo's mask. */
export function cutOut(photo: Picture, mask: Picture): HTMLCanvasElement | null {
  const small = canvasOf(mask.width, mask.height);
  const context = small.getContext("2d");
  if (!context || !mask.width || !mask.height) return null;
  context.drawImage(mask, 0, 0);
  context.putImageData(maskToAlpha(context.getImageData(0, 0, mask.width, mask.height)), 0, 0);
  const canvas = canvasOf(photo.width, photo.height);
  paintCutOut(canvas, photo, small);
  return canvas;
}

async function cutOutUrl(photoUrl: string, maskUrl: string): Promise<string> {
  const [photo, mask] = await Promise.all([loadImage(photoUrl), loadImage(maskUrl)]);
  const canvas = photo && mask ? cutOut(photo, mask) : null;
  const blob = canvas && (await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve)));
  // Better the whole photo than nothing.
  return blob ? URL.createObjectURL(blob) : photoUrl;
}

/** Address of the person cut out of a photo; null until it is ready. */
export function useCutOut(photoUrl: string, maskUrl: string): string | null {
  const [made, setMade] = React.useState<{ of: string; url: string } | null>(null);
  const of = `${photoUrl} ${maskUrl}`;
  React.useEffect(() => {
    let stopped = false;
    let url: string | null = null;
    const release = () => {
      if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
    };
    void cutOutUrl(photoUrl, maskUrl).then((ready) => {
      url = ready;
      if (stopped) release();
      else setMade({ of: `${photoUrl} ${maskUrl}`, url });
    });
    return () => {
      stopped = true;
      release();
    };
  }, [photoUrl, maskUrl]);
  return made?.of === of ? made.url : null;
}
