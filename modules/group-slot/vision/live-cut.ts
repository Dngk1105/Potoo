import { canvasOf, maskToAlpha, paintCutOut, type FaceBox } from "@/modules/strip";
import type { LiveMask } from "./segment-messages";
import { keepConnectedRgba } from "../logic/mask";
import { FIRST_PACE, nextTurn, paceAfter } from "../logic/pace";
import { isSamePicture, NOTHING_SEEN, seeNow, type Seen } from "../logic/picture-count";
import {
  isFrozen,
  letterboxFace,
  nextPulse,
  processedLayout,
  type Pulse,
} from "../logic/processed";
import { createMatte } from "./matte";
import { liveMask, personMask } from "./segment";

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

export type LiveCut = {
  canvas: HTMLCanvasElement;
  /** Being looked for; null when it was not asked for. Nobody waits for it to draw. */
  face: Promise<FaceBox | null> | null;
  fromWorker?: boolean;
};

const WIDTH = 480;
const MASK_WIDTH = 224;

/** A mask is made anew this often even when nothing seems to move; less often on a slow device. */
const MASK_LASTS_MS = 1000;
const MASK_LASTS_SLOW_MS = 3000;

/** Pictures shown so far. Not currentTime: for a live stream it keeps running without pictures. */
const picturesOf = (video: HTMLVideoElement) => video.getVideoPlaybackQuality().totalVideoFrames;

/** Redraws `canvas` in place: a new one for each picture keeps the garbage collector busy. */
function frameOf(video: HTMLVideoElement, canvas: HTMLCanvasElement): boolean {
  if (!video.videoWidth || !video.videoHeight) return false;
  const height = Math.round((WIDTH * video.videoHeight) / video.videoWidth);
  if (canvas.width !== WIDTH || canvas.height !== height) {
    canvas.width = WIDTH;
    canvas.height = height;
  }
  canvas.getContext("2d")?.drawImage(video, 0, 0, WIDTH, height);
  return true;
}

const pulses = new WeakMap<HTMLVideoElement, Pulse>();

/** Whether a worker's video can be used: there, not frozen, of the right shape. */
function isWorking(video: HTMLVideoElement | undefined): video is HTMLVideoElement {
  if (!video || video.readyState < 2) return false;
  if (!processedLayout(video.videoWidth, video.videoHeight)) return false;
  const now = performance.now();
  const pulse = nextPulse(pulses.get(video), picturesOf(video), now);
  pulses.set(video, pulse);
  return !isFrozen(pulse, now);
}

/** Picture and mask from a worker's video, on the CPU. */
function fromWorker(video: HTMLVideoElement) {
  const layout = processedLayout(video.videoWidth, video.videoHeight);
  if (!layout) return null;
  const { picture, mask } = layout;
  const frame = canvasOf(WIDTH, Math.round((WIDTH * picture.height) / picture.width));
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
  const small = canvasOf(MASK_WIDTH, Math.round((MASK_WIDTH * mask.height) / mask.width));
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

export type FindFace = (picture: HTMLCanvasElement | HTMLVideoElement) => Promise<FaceBox | null>;

function alphaOf(mask: ImageData): HTMLCanvasElement {
  const alpha = canvasOf(mask.width, mask.height);
  alpha.getContext("2d")?.putImageData(maskToAlpha(mask), 0, 0);
  return alpha;
}

function cutWorked(
  { frame, mask }: NonNullable<ReturnType<typeof fromWorker>>,
  person: StagePerson,
  findFace: FindFace,
): LiveCut {
  const anchor = person.anchor ? letterboxFace(person.anchor) : null;
  const kept = person.alone
    ? new ImageData(keepConnectedRgba(mask.data, mask, anchor), mask.width, mask.height)
    : mask;
  const canvas = canvasOf(frame.width, frame.height);
  paintCutOut(canvas, frame, alphaOf(kept));
  return { canvas, face: person.needsFace ? findFace(frame) : null, fromWorker: true };
}

/** What is kept of someone between two pictures. */
type Kept = {
  video: HTMLVideoElement;
  frame: HTMLCanvasElement;
  canvas: HTMLCanvasElement;
  seen: Seen;
  /** The mask when the page made it, without a worker. */
  onPage: HTMLCanvasElement | null;
  mask: { made: LiveMask & { alpha: ImageBitmap }; at: number; of: StagePerson } | null;
};

const sameMask = (a: StagePerson, b: StagePerson) => a.alone === b.alone && a.anchor === b.anchor;

/** Cuts people out of their live videos. One per stage; `close` when the stage goes. */
export function createLiveCutter(findFace: FindFace) {
  const everyone = new Map<string, Kept>();
  const lookedAt = new Map<string, number>();
  const matte = createMatte(WIDTH, Math.round((WIDTH * 9) / 16));
  let pace = FIRST_PACE;
  let asking = false;
  let masks = 0;

  function keptOf(userId: string, video: HTMLVideoElement): Kept {
    const known = everyone.get(userId);
    if (known?.video === video) return known;
    known?.mask?.made.alpha.close();
    const kept: Kept = {
      video,
      frame: canvasOf(1, 1),
      canvas: canvasOf(1, 1),
      seen: NOTHING_SEEN,
      onPage: null,
      mask: null,
    };
    everyone.set(userId, kept);
    return kept;
  }

  /** `frame` as it is now; `skipped` when the mask in use still fits. */
  async function alphaFor(
    kept: Kept,
    person: StagePerson,
  ): Promise<{ alpha: CanvasImageSource; skipped: boolean }> {
    const { frame, mask } = kept;
    const now = performance.now();
    const lasts = pace.free ? MASK_LASTS_SLOW_MS : MASK_LASTS_MS;
    const fits = mask !== null && now - mask.at < lasts && sameMask(mask.of, person);
    const options = { width: MASK_WIDTH, face: person.anchor, alone: person.alone };
    const made = await liveMask(frame, { ...options, since: fits ? mask.made.thumbnail : null });
    if (!made) {
      kept.onPage = alphaOf(await personMask(frame, options));
      return { alpha: kept.onPage, skipped: false };
    }
    const { alpha, thumbnail } = made;
    if (!alpha) return { alpha: mask!.made.alpha, skipped: true };
    mask?.made.alpha.close();
    kept.mask = { made: { alpha, thumbnail }, at: now, of: person };
    return { alpha, skipped: false };
  }

  /** The same, measured. */
  async function timedAlpha(kept: Kept, person: StagePerson): Promise<CanvasImageSource> {
    const start = performance.now();
    const { alpha, skipped } = await alphaFor(kept, person);
    const now = performance.now();
    pace = paceAfter(pace, { ms: now - start, now, people: everyone.size, skipped });
    if (!skipped) masks += 1;
    return alpha;
  }

  function paintKept({ canvas, frame }: Kept, alpha: CanvasImageSource) {
    if (canvas.width !== frame.width || canvas.height !== frame.height) {
      canvas.width = frame.width;
      canvas.height = frame.height;
    }
    paintCutOut(canvas, frame, alpha);
  }

  /** Slow devices: asks for the next mask when it is time, without anybody waiting for it. */
  function askNext(people: readonly StagePerson[]) {
    if (asking || performance.now() < pace.nextAt) return;
    const live = people.filter(({ userId, video }) => everyone.get(userId)?.video === video);
    const turn = nextTurn(
      lookedAt,
      live.map(({ userId }) => userId),
    );
    const person = live.find(({ userId }) => userId === turn);
    if (!person) return;
    lookedAt.set(person.userId, performance.now());
    asking = true;
    void timedAlpha(everyone.get(person.userId)!, person)
      .catch(() => {})
      .finally(() => {
        asking = false;
      });
  }

  /** A worker did the cutting: only the two halves of its video have to come together. */
  function cutProcessed(person: StagePerson, video: HTMLVideoElement): LiveCut | "same" | null {
    const kept = keptOf(person.userId, video);
    const pictures = picturesOf(video);
    const now = performance.now();
    if (isSamePicture(kept.seen, pictures, now)) return "same";
    kept.seen = seeNow(kept.seen, pictures, now);
    // Taking out whoever walks by behind needs the mask on the CPU.
    const matted = person.alone ? null : matte.cut(video);
    if (!matted) {
      const worked = fromWorker(video);
      return worked && cutWorked(worked, person, findFace);
    }
    const { canvas, frame } = kept;
    if (canvas.width !== matted.width) {
      canvas.width = matted.width;
      canvas.height = matted.height;
    }
    const context = canvas.getContext("2d");
    context?.clearRect(0, 0, canvas.width, canvas.height);
    context?.drawImage(matted, 0, 0);
    let face: LiveCut["face"] = null;
    if (person.needsFace) {
      frame.width = matted.width;
      frame.height = matted.height;
      // Only the upper half is the picture.
      const { videoWidth, videoHeight } = video;
      frame
        .getContext("2d")
        ?.drawImage(video, 0, 0, videoWidth, videoHeight / 2, 0, 0, frame.width, frame.height);
      face = findFace(frame);
    }
    return { canvas, face, fromWorker: true };
  }

  return {
    /**
     * The person in the video right now, cut out. Null while there is no picture, "same" when the
     * video shows nothing new since the last time.
     */
    async cut(person: StagePerson): Promise<LiveCut | "same" | null> {
      if (isWorking(person.processed)) {
        const worked = cutProcessed(person, person.processed);
        if (worked) return worked;
      }
      if (!person.video) return null;
      const kept = keptOf(person.userId, person.video);
      const pictures = picturesOf(person.video);
      const now = performance.now();
      if (isSamePicture(kept.seen, pictures, now)) return "same";
      if (!frameOf(person.video, kept.frame)) return null;
      const known = pace.free ? (kept.mask?.made.alpha ?? kept.onPage) : null;
      paintKept(kept, known ?? (await timedAlpha(kept, person)));
      kept.seen = seeNow(kept.seen, pictures, now);
      return {
        canvas: kept.canvas,
        face: person.needsFace ? findFace(person.video) : null,
        fromWorker: false,
      };
    },
    /** Call before each round of `cut`, with everyone in it. */
    startRound(people: readonly StagePerson[]) {
      for (const [userId, { mask }] of everyone) {
        if (people.some((person) => person.userId === userId)) continue;
        mask?.made.alpha.close();
        everyone.delete(userId);
        lookedAt.delete(userId);
      }
      if (pace.free) askNext(people);
    },
    /** For the readout on the stage. */
    figures: () => ({ masks, costMs: pace.costMs, free: pace.free }),
    close() {
      for (const { mask } of everyone.values()) mask?.made.alpha.close();
      everyone.clear();
      matte.close();
    },
  };
}
