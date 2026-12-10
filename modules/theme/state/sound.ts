import type { ThemeSound } from "../logic/theme";

const VOLUME = 0.12;
const SECONDS = { tick: 0.18, shot: 0.6 };

let context: AudioContext | null = null;

/** Does nothing where the browser allows no sound. */
export function playSound(sound: ThemeSound, cue: "tick" | "shot") {
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    const end = context.currentTime + SECONDS[cue];
    oscillator.type = sound.wave;
    oscillator.frequency.value = sound[cue];
    volume.gain.setValueAtTime(VOLUME, context.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, end);
    oscillator.connect(volume).connect(context.destination);
    oscillator.start();
    oscillator.stop(end);
  } catch {
    // A booth without sound still works.
  }
}
