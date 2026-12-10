import { canvasOf, maskToAlpha, paintCutOut, type FaceBox } from "@/modules/strip";
import { personMask } from "./segment";

/** Someone in the call and what their picture should look like. */
export type StagePerson = {
  userId: string;
  video: HTMLVideoElement | undefined;
  /** Face when they pressed READY. */
  anchor: FaceBox | null;
  alone: boolean;
  /** They wear something, so their face has to be followed. */
  needsFace: boolean;
};

export type LiveCut = { canvas: HTMLCanvasElement; face: FaceBox | null };

const WIDTH = 480;
const MASK_WIDTH = 224;

function frameOf(video: HTMLVideoElement): HTMLCanvasElement | null {
  if (!video.videoWidth || !video.videoHeight) return null;
  const frame = canvasOf(WIDTH, Math.round((WIDTH * video.videoHeight) / video.videoWidth));
  frame.getContext("2d")?.drawImage(video, 0, 0, frame.width, frame.height);
  return frame;
}

/** The person in the video right now, cut out. Null while there is no picture. */
export async function cutLive(
  person: StagePerson,
  findFace: (picture: HTMLCanvasElement) => Promise<FaceBox | null>,
): Promise<LiveCut | null> {
  const frame = person.video && frameOf(person.video);
  if (!frame) return null;
  const mask = await personMask(frame, {
    width: MASK_WIDTH,
    face: person.anchor,
    alone: person.alone,
  });
  const alpha = canvasOf(mask.width, mask.height);
  alpha.getContext("2d")?.putImageData(maskToAlpha(mask), 0, 0);
  const canvas = canvasOf(frame.width, frame.height);
  paintCutOut(canvas, frame, alpha);
  return { canvas, face: person.needsFace ? await findFace(frame) : null };
}
