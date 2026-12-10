/** Something that can be drawn and knows its size. */
export type Picture = HTMLImageElement | ImageBitmap | HTMLCanvasElement;

/** Null when it cannot be loaded. */
export function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}
