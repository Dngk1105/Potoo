// A worker machine sends one video per person, 640 wide and 720 high: the picture (640x360) on
// top, its black-and-white mask (640x360) below, white being the person.

export type Rect = { x: number; y: number; width: number; height: number };

export type ProcessedLayout = { picture: Rect; mask: Rect };

const ASPECT = 640 / 720;
const ASPECT_TOLERANCE = 0.02;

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

/** The last playback position seen, and since when it has not moved. */
export type Pulse = { time: number; movedAt: number };

/** A frozen video (a worker that hangs but does not leave) must not hold on to the picture. */
export const FROZEN_AFTER_MS = 3000;

export function nextPulse(previous: Pulse | undefined, time: number, now: number): Pulse {
  if (!previous || previous.time !== time) return { time, movedAt: now };
  return previous;
}

export const isFrozen = (pulse: Pulse, now: number) => now - pulse.movedAt > FROZEN_AFTER_MS;
