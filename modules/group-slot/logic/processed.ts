// A worker machine sends one video per person, 640 wide and 720 high: the picture (640x360) on
// top, its black-and-white mask (640x360) below, white being the person.
import type { FaceBox } from "@/modules/strip";

export type Rect = { x: number; y: number; width: number; height: number };

export type ProcessedLayout = { picture: Rect; mask: Rect };

const ASPECT = 640 / 720;
const PICTURE_ASPECT = 640 / 360;
const ASPECT_TOLERANCE = 0.02;

/** Maps a face anchor measured on a raw camera into the worker's letterboxed 16:9 picture (G18). */
export function letterboxFace(face: FaceBox, outAspect = PICTURE_ASPECT): FaceBox {
  if (!face.aspect || Math.abs(face.aspect - outAspect) < 0.01) return face;
  if (face.aspect < outAspect) {
    const scaleX = face.aspect / outAspect;
    const offsetX = (1 - scaleX) / 2;
    return {
      ...face,
      x: offsetX + face.x * scaleX,
      width: face.width * scaleX,
      aspect: outAspect,
    };
  }
  const scaleY = outAspect / face.aspect;
  const offsetY = (1 - scaleY) / 2;
  return {
    ...face,
    y: offsetY + face.y * scaleY,
    height: face.height * scaleY,
    aspect: outAspect,
  };
}

/** Where the picture and the mask sit in a video of this size; null if it is not that kind of video. */
export function processedLayout(videoWidth: number, videoHeight: number): ProcessedLayout | null {
  if (!videoWidth || !videoHeight) return null;
  if (Math.abs(videoWidth / videoHeight - ASPECT) > ASPECT_TOLERANCE) return null;
  const half = Math.floor(videoHeight / 2);
  return {
    picture: { x: 0, y: 0, width: videoWidth, height: half },
    mask: { x: 0, y: half, width: videoWidth, height: half },
  };
}

/** The number of pictures shown so far, and since when it has not changed. */
export type Pulse = { pictures: number; movedAt: number };

/** A frozen video (a worker that hangs but does not leave) must not hold on to the picture. */
export const FROZEN_AFTER_MS = 3000;

export function nextPulse(previous: Pulse | undefined, pictures: number, now: number): Pulse {
  if (!previous || previous.pictures !== pictures) return { pictures, movedAt: now };
  return previous;
}

export const isFrozen = (pulse: Pulse, now: number) => now - pulse.movedAt > FROZEN_AFTER_MS;
