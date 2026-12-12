import type { Unsubscribe } from "@/core/contracts";
import { playSound, type ThemeSound } from "@/modules/theme";
import type { Stage } from "../logic/stage";
import type { BoothRun } from "./booth-run";

const cueOf = (stage: Stage) => (stage.kind === "countdown" ? stage.seconds : stage.kind);

/** The theme's sounds: one for each second of the countdown, one for the photo. */
export function playCues(run: BoothRun, sound: ThemeSound): Unsubscribe {
  let last = cueOf(run.getSnapshot().stage);
  return run.subscribe(() => {
    const cue = cueOf(run.getSnapshot().stage);
    if (cue === last) return;
    last = cue;
    if (typeof cue === "number") playSound(sound, "tick");
    if (cue === "collecting") playSound(sound, "shot");
  });
}
