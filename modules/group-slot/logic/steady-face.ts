import type { FaceBox } from "@/modules/strip";

/** Moving or growing less than this is breathing, not moving. */
const STILL = 0.06;
/** How much of the way to go for each new look at the face. */
const PACE = 0.3;

const toward = (from: number, to: number) => from + (to - from) * PACE;

/** The measure to size and place a person by: follows them, but slowly and not for every breath. */
export function steadyFace(previous: FaceBox | undefined, found: FaceBox): FaceBox {
  if (!previous || previous.aspect !== found.aspect) return found;
  const still =
    Math.abs(found.height / previous.height - 1) < STILL &&
    Math.abs(found.x - previous.x) < STILL &&
    Math.abs(found.y - previous.y) < STILL;
  if (still) return previous;
  return {
    ...found,
    x: toward(previous.x, found.x),
    y: toward(previous.y, found.y),
    width: toward(previous.width, found.width),
    height: toward(previous.height, found.height),
  };
}

/** Shoulders are about this many face widths across. */
const SHOULDERS = 2.3;

/** So close to the camera that their shoulders are cut off. */
export const isTooClose = (face: FaceBox): boolean => face.width * SHOULDERS > 1;
