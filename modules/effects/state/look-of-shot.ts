import type { PersonLook } from "@/core/contracts";
import type { ShotLook } from "@/modules/strip";
import { filterOf, wearing } from "../logic/catalog";
import { findFace } from "./find-face";

/** The round waits for the shot, so a slow phone gets no face rather than holding everyone up. */
const FACE_MS = 2000;

/** What to save with a shot so that it can be drawn with, or later without, the look. */
export async function lookOfShot(
  shot: HTMLCanvasElement,
  look: PersonLook | undefined,
): Promise<ShotLook> {
  const tooSlow = new Promise<null>((resolve) => setTimeout(() => resolve(null), FACE_MS));
  const face = await Promise.race([findFace(shot), tooSlow]);
  return {
    filter: filterOf(look?.filter),
    face,
    accessories: wearing(look?.accessories ?? []),
    // People move after READY: in a shared slot that measure is only for want of a better one.
    ...(look?.anchor && !face && { anchor: look.anchor }),
  };
}
