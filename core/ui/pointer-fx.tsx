"use client";

import * as React from "react";
import { fxLevelNow, themeLookNow, type FxShape } from "@/core/fx";
import { createShapeSvg, isBoothRoute } from "./click-burst";

/*
 * Pointer-driven FX from the V12 wireframe: a themed trail behind the mouse, a soft spotlight on
 * static cards, a 3D tilt on interactive cards, and a ripple where a finger touches. Only
 * transform, opacity and CSS variables change; nothing here blocks or cancels an event.
 */

const TRAIL_EVERY_MS = 110;
const TRAIL_MS = 540;
const RIPPLE_MS = 440;
const TILT_DEG = 5;
const PLAIN_SHAPES: readonly FxShape[] = ["star", "heart", "dot"];
const PLAIN_COLORS = ["var(--primary)", "var(--mint)", "var(--mango)"] as const;

const SPOT = ".pb-static-card, [data-static-surface], [data-slot='callout']";
const TILT = ".pb-interactive-card, [data-tilt]";
const TOUCH = "[data-slot='button'], [data-slot='chip'], .pb-interactive-card, [role='tab']";

function still(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function fullFx(): boolean {
  return !still() && !isBoothRoute() && fxLevelNow() === "full";
}

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}

function spawnTrail(x: number, y: number) {
  const look = themeLookNow();
  const shape = pick(look?.shapes ?? PLAIN_SHAPES);
  const color = pick(look?.colors ?? PLAIN_COLORS);
  const dot = document.createElement("span");
  dot.className = "pb-trail-dot";
  dot.setAttribute("aria-hidden", "true");
  dot.style.left = `${x + (Math.random() - 0.5) * 10}px`;
  dot.style.top = `${y + (Math.random() - 0.5) * 10}px`;
  dot.append(createShapeSvg(shape, color, 12));
  document.body.append(dot);
  setTimeout(() => dot.remove(), TRAIL_MS);
}

function spawnRipple(x: number, y: number) {
  const ripple = document.createElement("span");
  ripple.className = "pb-touch-ripple";
  ripple.setAttribute("aria-hidden", "true");
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;
  document.body.append(ripple);
  setTimeout(() => ripple.remove(), RIPPLE_MS);
}

type Follow = { el: HTMLElement | null; box: DOMRect | null; x: number; y: number; frame: number };

function follower(): Follow {
  return { el: null, box: null, x: 0, y: 0, frame: 0 };
}

function release(follow: Follow, reset: (el: HTMLElement) => void) {
  if (follow.el) reset(follow.el);
  follow.el = null;
  follow.box = null;
}

function track(follow: Follow, event: PointerEvent, paint: (f: Follow) => void) {
  if (!follow.el || !follow.box) return;
  follow.x = event.clientX - follow.box.left;
  follow.y = event.clientY - follow.box.top;
  if (follow.frame) return;
  follow.frame = requestAnimationFrame(() => {
    follow.frame = 0;
    if (follow.el) paint(follow);
  });
}

function paintSpot({ el, x, y }: Follow) {
  el?.style.setProperty("--mx", `${x.toFixed(0)}px`);
  el?.style.setProperty("--my", `${y.toFixed(0)}px`);
}

function paintTilt({ el, box, x, y }: Follow) {
  if (!el || !box) return;
  const nx = (x / Math.max(1, box.width) - 0.5) * 2;
  const ny = (y / Math.max(1, box.height) - 0.5) * 2;
  const rx = (-ny * TILT_DEG).toFixed(2);
  const ry = (nx * TILT_DEG).toFixed(2);
  el.style.transform = `perspective(680px) translateY(-5px) rotateX(${rx}deg) rotateY(${ry}deg) scale(1.025)`;
}

const clearTilt = (el: HTMLElement) => {
  el.style.transform = "";
};
const keepSpot = () => {};

function setupPointerFx(): () => void {
  const spot = follower();
  const tilt = follower();
  let lastTrail = 0;

  const onEnter = (event: PointerEvent) => {
    if (event.pointerType === "touch" || !fullFx() || !(event.target instanceof HTMLElement))
      return;
    if (event.target.matches(SPOT)) {
      spot.el = event.target;
      spot.box = event.target.getBoundingClientRect();
    }
    if (event.target.matches(TILT) && !event.target.matches(":disabled")) {
      tilt.el = event.target;
      tilt.box = event.target.getBoundingClientRect();
    }
  };
  const onLeave = (event: Event) => {
    if (event.target === spot.el) release(spot, keepSpot);
    if (event.target === tilt.el) release(tilt, clearTilt);
  };
  const onMove = (event: PointerEvent) => {
    if (event.pointerType === "touch" || !fullFx()) return;
    track(spot, event, paintSpot);
    track(tilt, event, paintTilt);
    const now = performance.now();
    if (now - lastTrail < TRAIL_EVERY_MS) return;
    lastTrail = now;
    spawnTrail(event.clientX, event.clientY);
  };
  const onDown = (event: PointerEvent) => {
    if (event.pointerType !== "touch" || still() || isBoothRoute() || fxLevelNow() === "lite")
      return;
    if (!(event.target instanceof Element)) return;
    const target = event.target.closest(TOUCH);
    if (!target || target.matches(":disabled")) return;
    spawnRipple(event.clientX, event.clientY);
  };

  document.addEventListener("pointerenter", onEnter, true);
  document.addEventListener("pointerleave", onLeave, true);
  document.addEventListener("pointercancel", onLeave, true);
  document.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointerdown", onDown, { passive: true });
  return () => {
    document.removeEventListener("pointerenter", onEnter, true);
    document.removeEventListener("pointerleave", onLeave, true);
    document.removeEventListener("pointercancel", onLeave, true);
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerdown", onDown);
    release(tilt, clearTilt);
  };
}

/** Mounted once next to ClickBurst. */
export function PointerFx() {
  React.useEffect(() => setupPointerFx(), []);
  return null;
}

/** Items of a list come in one after another, 45ms apart. Not at lite or with reduced motion. */
export function staggerIn(container: Element | null, selector = ":scope > *") {
  if (!container || still() || isBoothRoute() || fxLevelNow() === "lite") return;
  const items = Array.from(container.querySelectorAll<HTMLElement>(selector)).slice(0, 8);
  items.forEach((item, index) => {
    item.style.setProperty("--stagger", `${index * 45}ms`);
    item.classList.remove("pb-stage-in");
  });
  requestAnimationFrame(() => {
    for (const item of items) item.classList.add("pb-stage-in");
  });
}
