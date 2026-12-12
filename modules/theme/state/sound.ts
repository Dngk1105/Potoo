import type { ThemeSound } from "../logic/theme";

const VOLUME = 0.12;
const SECONDS = { tick: 0.18, shot: 0.6 };

let context: AudioContext | null = null;
let blocked = false;
const listeners = new Set<() => void>();

function setBlocked(next: boolean) {
  if (blocked === next) return;
  blocked = next;
  for (const listener of listeners) listener();
}

function ensureContext(): AudioContext {
  if (!context) {
    context = new AudioContext();
    context.addEventListener?.("statechange", () => {
      setBlocked(context?.state !== "running");
    });
  }
  return context;
}

export function isSoundBlocked(): boolean {
  return blocked;
}

export function subscribeSoundBlocked(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Call it from a tap: Safari only lets sound start there. Tapping READY covers the countdown. */
export async function unlockSound(): Promise<boolean> {
  try {
    const ctx = ensureContext();
    // Not only "suspended": an iPhone says "interrupted" after a call or a locked screen.
    if (ctx.state !== "running") await ctx.resume();
    const running = ctx.state === "running";
    setBlocked(!running);
    return running;
  } catch {
    setBlocked(true);
    return false;
  }
}

/** Does nothing where the browser allows no sound. */
export function playSound(sound: ThemeSound, cue: "tick" | "shot") {
  try {
    const ctx = ensureContext();
    if (ctx.state !== "running") {
      setBlocked(true);
      void ctx.resume().then(
        () => setBlocked(ctx.state !== "running"),
        () => setBlocked(true),
      );
    } else {
      setBlocked(false);
    }
    const oscillator = ctx.createOscillator();
    const volume = ctx.createGain();
    const end = ctx.currentTime + SECONDS[cue];
    oscillator.type = sound.wave;
    oscillator.frequency.value = sound[cue];
    volume.gain.setValueAtTime(VOLUME, ctx.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, end);
    oscillator.connect(volume).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(end);
  } catch {
    // A booth without sound still works.
  }
}
