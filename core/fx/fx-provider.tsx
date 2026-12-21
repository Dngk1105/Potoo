"use client";

import * as React from "react";
import type { AmbientSpec, FxLook, ShowerSpec, SkyMessage } from "./sky-messages";
import {
  FX_ALLOWS,
  FX_STORAGE_KEY,
  isFxLevel,
  nextFxLevel,
  startingFxLevel,
  type FxLevel,
} from "./level";

type FxValue = {
  level: FxLevel;
  /** lite, partial, full, lite. Remembered on this device. */
  cycle: () => void;
  /** The room's theme drifts these across the screen; null for nothing. */
  setAmbient: (spec: AmbientSpec | null) => void;
  /** A short shower of shapes. Fewer at partial, none at lite. */
  shower: (spec: ShowerSpec) => void;
};

const NOTHING: FxValue = { level: "full", cycle: () => {}, setAmbient: () => {}, shower: () => {} };

const FxContext = React.createContext<FxValue>(NOTHING);

/** Outside an FxProvider every call does nothing. */
export const useFx = (): FxValue => React.useContext(FxContext);

let level: FxLevel | null = null;
const listeners = new Set<() => void>();

function readLevel(): FxLevel {
  if (level) return level;
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(FX_STORAGE_KEY);
  } catch {
    // Storage can be off in private modes; then the default stands.
  }
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  level = startingFxLevel(stored, reduced);
  return level;
}

function setLevel(next: FxLevel) {
  level = next;
  try {
    window.localStorage.setItem(FX_STORAGE_KEY, next);
  } catch {
    // Not remembered, still applied.
  }
  listeners.forEach((listener) => listener());
}

/** For code outside React, such as a click handler on the whole page. */
export const fxLevelNow = (): FxLevel => {
  if (typeof window === "undefined") return "full";
  const domLevel = document.documentElement.dataset.fx ?? document.body?.dataset.fx;
  if (isFxLevel(domLevel)) return domLevel;
  return readLevel();
};

const themeLooks: FxLook[] = [];

/** A themed part of the page adds its look while it is shown. Returns the function that removes it. */
export function addThemeLook(look: FxLook): () => void {
  themeLooks.push(look);
  return () => {
    const at = themeLooks.lastIndexOf(look);
    if (at >= 0) themeLooks.splice(at, 1);
  };
}

/** The innermost theme's look; null outside a themed room. */
export const themeLookNow = (): FxLook | null => themeLooks.at(-1) ?? null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

type Sky = { post: (message: SkyMessage) => void; stop: () => void };

function startSky(canvas: HTMLCanvasElement): Sky | null {
  if (!("transferControlToOffscreen" in canvas) || typeof Worker === "undefined") return null;
  const worker = new Worker(new URL("./sky.worker.ts", import.meta.url), { type: "module" });
  const offscreen = canvas.transferControlToOffscreen();
  const size = () => ({
    width: window.innerWidth,
    height: window.innerHeight,
    ratio: Math.min(2, window.devicePixelRatio || 1),
  });
  worker.postMessage({ type: "start", canvas: offscreen, ...size() } satisfies SkyMessage, [
    offscreen,
  ]);
  // Dragging a window edge fires many resizes; each one would reallocate the canvas.
  let resizing: ReturnType<typeof setTimeout> | undefined;
  const onResize = () => {
    clearTimeout(resizing);
    resizing = setTimeout(
      () => worker.postMessage({ type: "size", ...size() } satisfies SkyMessage),
      150,
    );
  };
  const onVisible = () =>
    worker.postMessage({ type: "pause", paused: document.hidden } satisfies SkyMessage);
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisible);
  onVisible();
  return {
    post: (message) => worker.postMessage(message),
    stop: () => {
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisible);
      clearTimeout(resizing);
      worker.terminate();
    },
  };
}

// A canvas can hand itself to a worker only once, and React may detach and attach the same
// canvas again at once (Strict Mode). So the worker outlives a detach by one task.
const skies = new WeakMap<
  HTMLCanvasElement,
  { sky: Sky | null; timer?: ReturnType<typeof setTimeout> }
>();

function skyOf(canvas: HTMLCanvasElement): Sky | null {
  const known = skies.get(canvas);
  if (known) {
    clearTimeout(known.timer);
    return known.sky;
  }
  let sky: Sky | null = null;
  try {
    sky = startSky(canvas);
  } catch {
    // No effects on this browser; the app works the same.
  }
  skies.set(canvas, { sky });
  return sky;
}

function release(canvas: HTMLCanvasElement) {
  const known = skies.get(canvas);
  if (!known) return;
  known.timer = setTimeout(() => {
    // The canvas cannot be handed over again, so it keeps an entry with no sky.
    known.sky?.stop();
    known.sky = null;
  });
}

/** One effect layer over the whole app, drawn in a worker. */
export function FxProvider({ children }: { children: React.ReactNode }) {
  const current = React.useSyncExternalStore(subscribe, readLevel, () => "full" as const);
  const sky = React.useRef<Sky | null>(null);
  const ambient = React.useRef<AmbientSpec | null>(null);
  const allows = FX_ALLOWS[current];

  const canvasRef = React.useCallback((canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    sky.current = skyOf(canvas);
    return () => {
      sky.current = null;
      release(canvas);
    };
  }, []);

  React.useEffect(() => {
    document.documentElement.dataset.fx = current;
    document.body.dataset.fx = current;
    sky.current?.post({ type: "limit", maxParticles: allows.maxParticles });
    sky.current?.post({ type: "ambient", spec: allows.ambient ? ambient.current : null });
  }, [current, allows]);

  React.useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    const onChange = () => {
      let stored: string | null = null;
      try {
        stored = window.localStorage.getItem(FX_STORAGE_KEY);
      } catch {
        // Storage can be off in private modes.
      }
      if (!isFxLevel(stored) && mq.matches) {
        setLevel("lite");
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const allowed = React.useRef(allows);
  React.useEffect(() => {
    allowed.current = allows;
  }, [allows]);

  const setAmbient = React.useCallback((spec: AmbientSpec | null) => {
    ambient.current = spec;
    sky.current?.post({ type: "ambient", spec: allowed.current.ambient ? spec : null });
  }, []);
  const shower = React.useCallback((spec: ShowerSpec) => {
    const { showers, share } = allowed.current;
    if (!showers) return;
    const count = Math.max(1, Math.round(spec.count * share));
    sky.current?.post({ type: "shower", spec: { ...spec, count } });
  }, []);

  const value = React.useMemo<FxValue>(
    () => ({ level: current, cycle: () => setLevel(nextFxLevel(current)), setAmbient, shower }),
    [current, setAmbient, shower],
  );

  return (
    <FxContext.Provider value={value}>
      {children}
      <canvas
        ref={canvasRef}
        data-slot="fx-layer"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50 size-full"
      />
    </FxContext.Provider>
  );
}
