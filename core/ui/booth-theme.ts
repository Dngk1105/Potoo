"use client";

import * as React from "react";

export const BOOTH_THEMES = ["none", "winter", "birthday", "summer", "tet"] as const;

export type BoothThemeKey = (typeof BOOTH_THEMES)[number];

export const BOOTH_THEME_STORAGE_KEY = "potoo-booth-theme";

/** Maps home booth theme keys to the seeded theme asset IDs in `assets`. */
export const BOOTH_THEME_ASSET_ID: Record<Exclude<BoothThemeKey, "none">, string> = {
  winter: "74e30000-0000-4000-8000-000000000001",
  birthday: "74e30000-0000-4000-8000-000000000002",
  summer: "74e30000-0000-4000-8000-000000000003",
  tet: "74e30000-0000-4000-8000-000000000004",
};

type BoothThemeListener = () => void;

let currentBoothTheme: BoothThemeKey = "none";
const boothThemeListeners = new Set<BoothThemeListener>();

function emitBoothThemeChange(): void {
  for (const listener of boothThemeListeners) {
    listener();
  }
}

function subscribeBoothTheme(listener: BoothThemeListener): () => void {
  boothThemeListeners.add(listener);
  return () => {
    boothThemeListeners.delete(listener);
  };
}

function getBoothThemeSnapshot(): BoothThemeKey {
  return currentBoothTheme;
}

function browserLocalStorage(): Storage | null {
  return typeof window !== "undefined" ? window.localStorage : null;
}

function documentRoot(): HTMLElement | null {
  return typeof document !== "undefined" ? document.documentElement : null;
}

export function isBoothThemeKey(value: unknown): value is BoothThemeKey {
  return typeof value === "string" && (BOOTH_THEMES as readonly string[]).includes(value);
}

export function readStoredBoothTheme(storage?: Pick<Storage, "getItem"> | null): BoothThemeKey {
  try {
    const target = storage !== undefined ? storage : browserLocalStorage();
    const raw = target?.getItem(BOOTH_THEME_STORAGE_KEY);
    return isBoothThemeKey(raw) ? raw : "none";
  } catch {
    return "none";
  }
}

export function applyBoothThemeToDocument(theme: BoothThemeKey, root?: HTMLElement | null): void {
  const target = root !== undefined ? root : documentRoot();
  if (!target?.dataset) {
    return;
  }
  target.dataset.boothTheme = theme;
}

function persistBoothTheme(theme: BoothThemeKey): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(BOOTH_THEME_STORAGE_KEY, theme);
    }
  } catch {
    // Ignore storage failures in restricted browsing modes.
  }
}

export function setBoothTheme(theme: BoothThemeKey, options?: { persist?: boolean }): void {
  const shouldPersist = options?.persist ?? true;
  if (shouldPersist) {
    persistBoothTheme(theme);
  }
  applyBoothThemeToDocument(theme);
  if (currentBoothTheme !== theme) {
    currentBoothTheme = theme;
    emitBoothThemeChange();
  }
}

export function useBoothTheme(): BoothThemeKey {
  const theme = React.useSyncExternalStore(
    subscribeBoothTheme,
    getBoothThemeSnapshot,
    () => "none" as BoothThemeKey,
  );

  React.useEffect(() => {
    const initial = readStoredBoothTheme();
    setBoothTheme(initial, { persist: false });

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== BOOTH_THEME_STORAGE_KEY) {
        return;
      }
      setBoothTheme(isBoothThemeKey(event.newValue) ? event.newValue : "none", { persist: false });
    };

    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  return theme;
}

function canFireFullWave(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  if (document.documentElement.dataset.fx !== "full") {
    return false;
  }
  return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function ensureWaveLayer(): HTMLElement {
  const existing = document.querySelector<HTMLElement>('[data-slot="home-wave-layer"]');
  if (existing) {
    return existing;
  }
  const layer = document.createElement("div");
  layer.dataset.slot = "home-wave-layer";
  layer.className = "pb-home-wave-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);
  return layer;
}

function centerCoords(anchor: HTMLElement | null): { cx: number; cy: number } {
  if (!anchor) {
    return { cx: window.innerWidth / 2, cy: window.innerHeight / 2 };
  }
  const rect = anchor.getBoundingClientRect();
  return { cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2 };
}

/** Compositor-only Iris Ripple expanding from the Light/Dark toggle button. */
export function fireHomeIrisRipple(anchor: HTMLElement | null, toDark: boolean): void {
  if (!canFireFullWave()) {
    return;
  }
  const { cx, cy } = centerCoords(anchor);
  const maxDim = Math.max(window.innerWidth, window.innerHeight);
  const ring = document.createElement("div");
  ring.className = "pb-home-iris-ring";
  ring.dataset.to = toDark ? "dark" : "light";
  ring.style.setProperty("--wx", `${(cx - maxDim * 0.75).toFixed(1)}px`);
  ring.style.setProperty("--wy", `${(cy - maxDim * 0.75).toFixed(1)}px`);
  ensureWaveLayer().append(ring);
  setTimeout(() => ring.remove(), 540);
}

/** Compositor-only Theme Shockwave expanding from the clicked theme pill. */
export function fireHomeShockwave(anchor: HTMLElement | null, themeKey: BoothThemeKey): void {
  if (!canFireFullWave()) {
    return;
  }
  const { cx, cy } = centerCoords(anchor);
  const maxDim = Math.max(window.innerWidth, window.innerHeight);
  const ring = document.createElement("div");
  ring.className = "pb-home-wave-ring";
  ring.dataset.theme = themeKey;
  ring.style.setProperty("--wx", `${(cx - maxDim * 0.7).toFixed(1)}px`);
  ring.style.setProperty("--wy", `${(cy - maxDim * 0.7).toFixed(1)}px`);
  ensureWaveLayer().append(ring);
  setTimeout(() => ring.remove(), 580);
}
