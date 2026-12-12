import { afterEach, describe, expect, test, vi } from "vitest";

const SOUND = { wave: "sine" as const, tick: 440, shot: 880 };

function fakeAudioContext(initialState: AudioContextState, resumeTo: AudioContextState) {
  let state = initialState;
  const listeners = new Set<() => void>();
  const ctx = {
    get state() {
      return state;
    },
    currentTime: 0,
    destination: {},
    addEventListener: vi.fn((_type: string, fn: () => void) => listeners.add(fn)),
    resume: vi.fn(async () => {
      state = resumeTo;
      for (const fn of listeners) fn();
    }),
    createOscillator: () => ({
      type: "sine",
      frequency: { value: 0 },
      connect: () => ({ connect: () => {} }),
      start: vi.fn(),
      stop: vi.fn(),
    }),
    createGain: () => ({
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    }),
  };
  return {
    ctx,
    setResumeTo(next: AudioContextState) {
      resumeTo = next;
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("sound unlock fallback (G25)", () => {
  test("marks sound as blocked when AudioContext stays suspended and clears on unlockSound", async () => {
    const fake = fakeAudioContext("suspended", "suspended");
    vi.stubGlobal(
      "AudioContext",
      vi.fn(function AudioContextMock() {
        return fake.ctx;
      }),
    );

    const mod = await import("./sound");
    const onChange = vi.fn();
    const unsubscribe = mod.subscribeSoundBlocked(onChange);

    expect(mod.isSoundBlocked()).toBe(false);
    mod.playSound(SOUND, "tick");
    await Promise.resolve();
    expect(mod.isSoundBlocked()).toBe(true);
    expect(onChange).toHaveBeenCalled();

    fake.setResumeTo("running");
    const unlocked = await mod.unlockSound();
    expect(unlocked).toBe(true);
    expect(mod.isSoundBlocked()).toBe(false);
    unsubscribe();
  });

  test("stays unblocked when AudioContext is already running", async () => {
    const fake = fakeAudioContext("running", "running");
    vi.stubGlobal(
      "AudioContext",
      vi.fn(function AudioContextMock() {
        return fake.ctx;
      }),
    );

    const mod = await import("./sound");
    mod.playSound(SOUND, "shot");
    await Promise.resolve();
    expect(mod.isSoundBlocked()).toBe(false);
  });

  test("comes back after an iPhone interrupted it, such as for a phone call", async () => {
    const fake = fakeAudioContext("interrupted" as AudioContextState, "running");
    vi.stubGlobal(
      "AudioContext",
      vi.fn(function AudioContextMock() {
        return fake.ctx;
      }),
    );
    const mod = await import("./sound");
    expect(await mod.unlockSound()).toBe(true);
    expect(fake.ctx.resume).toHaveBeenCalled();
  });
});
