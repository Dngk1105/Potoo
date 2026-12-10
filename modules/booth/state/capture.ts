/** Longest side of a shot (proposals/architecture.md 7.1). */
const MAX_SIDE = 1280;
const JPEG_QUALITY = 0.9;

/** One frame of one's own camera, as it is: no mirror, no filter. Null when the camera is off. */
export function captureFrame(video: HTMLVideoElement | undefined): HTMLCanvasElement | null {
  if (!video || video.videoWidth === 0) return null;
  const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export const toJpeg = (canvas: HTMLCanvasElement): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
