"use client";

import * as React from "react";

/*
 * Click celebration: particles, a shockwave ring and a squish on the pressed control.
 * Controls opt in with `data-burst` (Button sets it per variant); toggles with `aria-pressed` pop.
 * `data-burst-label` floats a short reaction pill above the click.
 * Everything is decorative: aria-hidden, pointer-events none, off under reduced motion.
 */

type Tier = "mega" | "pop" | "tap" | "danger";

type TierSpec = {
  count: number;
  rings: number;
  distance: number;
  duration: number;
  colors: readonly string[];
};

const PARTY = ["var(--primary)", "var(--mint)", "var(--mango)", "var(--cobalt)"] as const;

const TIERS: Record<Tier, TierSpec> = {
  mega: { count: 24, rings: 2, distance: 120, duration: 820, colors: PARTY },
  pop: { count: 14, rings: 1, distance: 80, duration: 560, colors: PARTY },
  tap: { count: 10, rings: 1, distance: 48, duration: 420, colors: PARTY },
  danger: {
    count: 14,
    rings: 1,
    distance: 70,
    duration: 480,
    colors: ["var(--destructive)", "var(--mango)"],
  },
};

const SHAPES = [
  // 4-point star
  "M12 0 L15 9 L24 12 L15 15 L12 24 L9 15 L0 12 L9 9 Z",
  // heart
  "M12 21 L3 12 A5 5 0 0 1 12 5 A5 5 0 0 1 21 12 Z",
  // confetti ribbon
  "M2 8 Q7 2 12 8 T22 8 L22 14 Q17 20 12 14 T2 14 Z",
  // dot
  "M12 6 A6 6 0 1 1 11.99 6 Z",
] as const;

const EASE_BURST = "cubic-bezier(0.16, 1, 0.3, 1)";
const SVG_NS = "http://www.w3.org/2000/svg";

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

function makeOverlay() {
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.dataset.slot = "click-burst";
  layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden";
  document.body.append(layer);
  return layer;
}

function spawnParticle(layer: HTMLElement, x: number, y: number, spec: TierSpec) {
  const size = 8 + Math.random() * 8;
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.style.cssText = `position:absolute;left:${x - size / 2}px;top:${y - size / 2}px`;
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", pick(SHAPES));
  path.setAttribute("fill", pick(spec.colors));
  svg.append(path);
  layer.append(svg);

  const angle = Math.random() * Math.PI * 2;
  const reach = spec.distance * (0.5 + Math.random() * 0.5);
  const dx = Math.cos(angle) * reach;
  const dy = Math.sin(angle) * reach;
  const spin = (Math.random() - 0.5) * 540;
  const motion = svg.animate(
    [
      { transform: "translate(0, 0) rotate(0deg) scale(0.4)", opacity: 1 },
      {
        transform: `translate(${dx}px, ${dy}px) rotate(${spin}deg) scale(1)`,
        opacity: 1,
        offset: 0.7,
      },
      { transform: `translate(${dx}px, ${dy + 16}px) rotate(${spin}deg) scale(0.6)`, opacity: 0 },
    ],
    { duration: spec.duration, easing: EASE_BURST },
  );
  motion.onfinish = () => svg.remove();
}

function spawnRing(layer: HTMLElement, x: number, y: number, color: string, delay: number) {
  const ring = document.createElement("span");
  ring.style.cssText = `position:absolute;left:${x - 20}px;top:${y - 20}px;width:40px;height:40px;border-radius:999px;border:3px solid ${color}`;
  layer.append(ring);
  const motion = ring.animate(
    [
      { transform: "scale(0.3)", opacity: 0.9 },
      { transform: "scale(2.6)", opacity: 0 },
    ],
    { duration: 520, delay, easing: EASE_BURST, fill: "backwards" },
  );
  motion.onfinish = () => ring.remove();
}

function spawnLabel(layer: HTMLElement, x: number, y: number, text: string) {
  const pill = document.createElement("span");
  pill.textContent = text;
  pill.style.cssText = `position:absolute;left:${x}px;top:${y - 28}px;translate:-50% 0;padding:4px 12px;border-radius:999px;background:var(--toast);color:var(--toast-ink);font:800 13px/18px var(--font-heading),system-ui,sans-serif;white-space:nowrap`;
  layer.append(pill);
  const motion = pill.animate(
    [
      { transform: "translateY(8px) scale(0.6)", opacity: 0 },
      { transform: "translateY(-12px) scale(1)", opacity: 1, offset: 0.3 },
      { transform: "translateY(-40px) scale(1)", opacity: 0 },
    ],
    { duration: 900, easing: EASE_BURST },
  );
  motion.onfinish = () => pill.remove();
}

function bounce(target: HTMLElement, tier: Tier) {
  if (tier === "danger") {
    target.animate(
      [
        { translate: "0 0" },
        { translate: "-4px 0" },
        { translate: "4px 0" },
        { translate: "-3px 0" },
        { translate: "0 0" },
      ],
      { duration: 340 },
    );
    return;
  }
  target.animate(
    [{ scale: "1 1" }, { scale: "1.09 0.89" }, { scale: "0.95 1.06" }, { scale: "1 1" }],
    { duration: 360, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
  );
}

function tierOf(target: HTMLElement): Tier | null {
  const named = target.dataset.burst;
  if (named && named in TIERS) return named as Tier;
  if (target.hasAttribute("aria-pressed")) return "pop";
  return null;
}

function origin(event: MouseEvent, target: HTMLElement) {
  // Keyboard activation reports no pointer position.
  if (event.detail > 0) return { x: event.clientX, y: event.clientY };
  const box = target.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/** Fire one burst at a point; screens call it for moments that are not clicks (shutter, result). */
export function spawnBurst(x: number, y: number, tier: Tier = "mega", label?: string) {
  if (typeof window === "undefined" || reducedMotion()) return;
  const layer = document.querySelector<HTMLElement>('[data-slot="click-burst"]') ?? makeOverlay();
  const spec = TIERS[tier];
  for (let i = 0; i < spec.count; i += 1) spawnParticle(layer, x, y, spec);
  for (let i = 0; i < spec.rings; i += 1) spawnRing(layer, x, y, spec.colors[0], i * 120);
  if (label) spawnLabel(layer, x, y, label);
}

function handleClick(event: MouseEvent) {
  if (!(event.target instanceof Element)) return;
  const target = event.target.closest<HTMLElement>("[data-burst], [aria-pressed]");
  if (!target || target.matches(":disabled") || reducedMotion()) return;
  const tier = tierOf(target);
  if (!tier) return;
  const { x, y } = origin(event, target);
  bounce(target, tier);
  spawnBurst(x, y, tier, target.dataset.burstLabel);
}

/** Mount once near the root. */
export function ClickBurst() {
  React.useEffect(() => {
    document.addEventListener("click", handleClick);
    return () => {
      document.removeEventListener("click", handleClick);
      document.querySelector('[data-slot="click-burst"]')?.remove();
    };
  }, []);
  return null;
}
