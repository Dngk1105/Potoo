import { maskToAlpha, paintCutOut, type FaceBox } from "@/modules/strip";
import { keepConnectedRgba } from "../logic/mask";
import {
  isFrozen,
  letterboxFace,
  nextPulse,
  processedLayout,
  type Pulse,
} from "../logic/processed";
import { pooledCanvas } from "./canvas-pool";
import { personMask } from "./segment";

/** Someone in the call and what their picture should look like. */
export type StagePerson = {
  userId: string;
  video: HTMLVideoElement | undefined;
  /** Picture and mask made by a worker machine. Used while it plays, else `video` is cut here. */
  processed?: HTMLVideoElement;
  /** Face when they pressed READY. */
  anchor: FaceBox | null;
  alone: boolean;
  /** They wear something, so their face has to be followed. */
  needsFace: boolean;
};

export type LiveCut = { canvas: HTMLCanvasElement; face: FaceBox | null; fromWorker?: boolean };

const WIDTH = 480;
const MASK_WIDTH = 224;

function frameOf(video: HTMLVideoElement, poolKey: string): HTMLCanvasElement | null {
  if (!video.videoWidth || !video.videoHeight) return null;
  const frame = pooledCanvas(
    `${poolKey}:frame`,
    WIDTH,
    Math.round((WIDTH * video.videoHeight) / video.videoWidth),
  );
  frame.getContext("2d")?.drawImage(video, 0, 0, frame.width, frame.height);
  return frame;
}

const pulses = new WeakMap<HTMLVideoElement, Pulse>();

/** Picture and mask from a worker's video, or null when it is missing, frozen or the wrong shape. */
function fromWorker(video: HTMLVideoElement | undefined, poolKey: string) {
  if (!video || video.readyState < 2) return null;
  const layout = processedLayout(video.videoWidth, video.videoHeight);
  if (!layout) return null;
  const now = performance.now();
  // Not currentTime: for a live stream it keeps running when no picture comes anymore.
  const { totalVideoFrames } = video.getVideoPlaybackQuality();
  const pulse = nextPulse(pulses.get(video), totalVideoFrames, now);
  pulses.set(video, pulse);
  if (isFrozen(pulse, now)) return null;
  const { picture, mask } = layout;
  const frame = pooledCanvas(
    `${poolKey}:frame`,
    WIDTH,
    Math.round((WIDTH * picture.height) / picture.width),
  );
  frame
    .getContext("2d")
    ?.drawImage(
      video,
      picture.x,
      picture.y,
      picture.width,
      picture.height,
      0,
      0,
      frame.width,
      frame.height,
    );
  const small = pooledCanvas(
    `${poolKey}:mask`,
    MASK_WIDTH,
    Math.round((MASK_WIDTH * mask.height) / mask.width),
  );
  const context = small.getContext("2d", { willReadFrequently: true });
  context?.drawImage(
    video,
    mask.x,
    mask.y,
    mask.width,
    mask.height,
    0,
    0,
    small.width,
    small.height,
  );
  const data = context?.getImageData(0, 0, small.width, small.height);
  return data ? { frame, mask: data } : null;
}

/** The person in the video right now, cut out. Null while there is no picture. */
export async function cutLive(
  person: StagePerson,
  findFace: (picture: HTMLCanvasElement) => Promise<FaceBox | null>,
): Promise<LiveCut | null> {
  const poolKey = person.userId;
  const worked = fromWorker(person.processed, poolKey);
  const frame = worked?.frame ?? (person.video && frameOf(person.video, poolKey));
  if (!frame) return null;
  let mask: ImageData;
  if (worked) {
    const anchor = person.anchor ? letterboxFace(person.anchor) : null;
    mask = person.alone
      ? new ImageData(
          keepConnectedRgba(worked.mask.data, worked.mask, anchor),
          worked.mask.width,
          worked.mask.height,
        )
      : worked.mask;
  } else {
    mask = await personMask(frame, { width: MASK_WIDTH, face: person.anchor, alone: person.alone });
  }
  const alpha = pooledCanvas(`${poolKey}:alpha`, mask.width, mask.height);
  alpha.getContext("2d")?.putImageData(maskToAlpha(mask), 0, 0);
  const canvas = pooledCanvas(`${poolKey}:out`, frame.width, frame.height);
  paintCutOut(canvas, frame, alpha);
  return {
    canvas,
    face: person.needsFace ? await findFace(frame) : null,
    fromWorker: Boolean(worked),
  };
}
