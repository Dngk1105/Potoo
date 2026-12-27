import type { StripDoc } from "../logic/types";
import { canvasToPng, downloadBlob, drawStrip, type StripImageSource } from "./draw-strip";

/** The strip as a file to send or keep. Fails when a photo of it did not load. */
export async function stripPng(
  doc: StripDoc,
  source: StripImageSource,
  name: string,
): Promise<File> {
  const canvas = await drawStrip(doc, source, { background: "#ffffff", complete: true });
  return new File([await canvasToPng(canvas)], `${name}.png`, { type: "image/png" });
}

/**
 * Whether to hand the picture to another app, such as a group chat or Photos. Laptops have a share
 * sheet too, but nobody looks for their chat there.
 */
export function canSharePictures(): boolean {
  if (typeof navigator === "undefined" || !navigator.canShare) return false;
  if (!matchMedia("(pointer: coarse)").matches) return false;
  return navigator.canShare({ files: [new File([], "strip.png", { type: "image/png" })] });
}

/** To another app where the device can, otherwise into the downloads. */
export async function sharePng(file: File): Promise<"shared" | "downloaded" | "cancelled"> {
  if (!canSharePictures()) {
    downloadBlob(file, file.name);
    return "downloaded";
  }
  try {
    await navigator.share({ files: [file] });
    return "shared";
  } catch (error) {
    if ((error as Error).name === "AbortError") return "cancelled";
    downloadBlob(file, file.name);
    return "downloaded";
  }
}
