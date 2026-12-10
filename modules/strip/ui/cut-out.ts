import * as React from "react";
import { loadImage, type Picture } from "./picture";

/** Below the first value a pixel is background, above the second it is the person. */
const EDGE = [0.35, 0.65] as const;
/** Width of the white sticker border, as a share of the picture. */
const BORDER = 0.007;
const DIRECTIONS = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6);

/** A black and white mask (white is the person) as see-through pixels. Changes `mask`. */
export function maskToAlpha(mask: ImageData): ImageData {
  const { data } = mask;
  for (let i = 0; i < data.length; i += 4) {
    const share = (data[i]! / 255 - EDGE[0]) / (EDGE[1] - EDGE[0]);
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

/** Draws the person in `picture`, with a white border, on `canvas`. `alpha` is see-through where
 * the background is. */
export function paintCutOut(canvas: HTMLCanvasElement, picture: CanvasImageSource, alpha: Picture) {
  const { width, height } = canvas;
  const person = canvasOf(width, height);
  const draw = person.getContext("2d");
  const out = canvas.getContext("2d");
  if (!draw || !out) return;
  draw.drawImage(picture, 0, 0, width, height);
  draw.globalCompositeOperation = "destination-in";
  draw.drawImage(alpha, 0, 0, width, height);

  const border = BORDER * width;
  out.clearRect(0, 0, width, height);
  for (const angle of DIRECTIONS)
    out.drawImage(alpha, Math.cos(angle) * border, Math.sin(angle) * border, width, height);
  out.drawImage(person, 0, 0);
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
