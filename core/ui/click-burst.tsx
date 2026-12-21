"use client";

import * as React from "react";
import { fxLevelNow, themeLookNow, type FxShape } from "@/core/fx";

/*
 * Click celebration & V12 "Bùng Cháy" juice engine:
 * - Click bursts: particles, shockwave ring, squish, micro-impact shake, combo streak, corner cannons.
 * - Hover (full mode, non-touch): 4 perimeter sparkles + rAF magnetic CTA pull.
 * Everything is decorative: aria-hidden, pointer-events none, off under reduced motion and lite mode.
 * Never calls preventDefault or stopPropagation so links and controls always activate normally.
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

// Party shapes for a booth without a theme.
const PLAIN: readonly FxShape[] = ["star", "heart", "ribbon", "dot"];

/** One 24×24 path per FX shape; the viewfinder and filmstrip draw them too. */
export const FX_SHAPE_PATHS: Record<FxShape, string> = {
  star: "M12 0 L15 9 L24 12 L15 15 L12 24 L9 15 L0 12 L9 9 Z",
  heart: "M12 21 L3 12 A5 5 0 0 1 12 5 A5 5 0 0 1 21 12 Z",
  ribbon: "M2 8 Q7 2 12 8 T22 8 L22 14 Q17 20 12 14 T2 14 Z",
  dot: "M12 6 A6 6 0 1 1 11.99 6 Z",
  ring: "M12 3 A9 9 0 1 1 11.99 3 Z M12 7 A5 5 0 1 0 12.01 7 Z",
  bubble: "M12 2 A10 10 0 1 1 11.99 2 Z M12 5 A7 7 0 1 0 12.01 5 Z",
  snow: "M11 0 H13 V24 H11 Z M1.6 5.4 L2.6 3.7 L22.4 18.6 L21.4 20.3 Z M1.6 18.6 L21.4 3.7 L22.4 5.4 L2.6 20.3 Z",
  diamond: "M12 0 L20 12 L12 24 L4 12 Z",
  balloon:
    "M12 1 C17 1 20 5 20 9 C20 14 15 17 12 17 C9 17 4 14 4 9 C4 5 7 1 12 1 Z M11 17 H13 V24 H11 Z",
  sun: "M12 6 A6 6 0 1 1 11.99 6 Z M11 0 H13 V4 H11 Z M11 20 H13 V24 H11 Z M0 11 H4 V13 H0 Z M20 11 H24 V13 H20 Z",
  petal:
    "M12 2 C15 2 15 8 12 10 C9 8 9 2 12 2 Z M22 9 C23 12 17 13 14 11 C15 8 21 6 22 9 Z M18 21 C16 23 13 18 13 14 C16 14 20 19 18 21 Z M6 21 C4 19 8 14 11 14 C11 18 8 23 6 21 Z M2 9 C3 6 9 8 10 11 C7 13 1 12 2 9 Z",
};

/** The theme's look when there is one; the danger tier keeps its own warning colors. */
function lookFor(spec: TierSpec, tier: Tier) {
  const theme = themeLookNow();
  if (!theme || tier === "danger") return { shapes: PLAIN, colors: spec.colors };
  return { shapes: theme.shapes, colors: theme.colors };
}

const EASE_BURST = "cubic-bezier(0.16, 1, 0.3, 1)";
const SVG_NS = "http://www.w3.org/2000/svg";

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function isBoothRoute(): boolean {
  return typeof window !== "undefined" && /\/booth(?:\/|$)/.test(window.location.pathname);
}

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export function createShapeSvg(shape: FxShape, color: string, size: number) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", FX_SHAPE_PATHS[shape]);
  path.setAttribute("fill", color);
  path.setAttribute("fill-rule", "evenodd");
  svg.append(path);
  return svg;
}

function makeOverlay() {
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.dataset.slot = "click-burst";
  layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden";
  document.body.append(layer);
  return layer;
}

function scheduleCleanup(node: Element, ms: number) {
  setTimeout(() => node.remove(), ms);
}

function spawnParticle(
  layer: HTMLElement,
  x: number,
  y: number,
  spec: TierSpec,
  look: { shapes: readonly FxShape[]; colors: readonly string[] },
) {
  const size = 8 + Math.random() * 8;
  const svg = createShapeSvg(pick(look.shapes), pick(look.colors), size);
  svg.setAttribute("class", "pb-fx-particle");
  svg.style.cssText = `position:absolute;left:${x - size / 2}px;top:${y - size / 2}px`;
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
  scheduleCleanup(svg, spec.duration + 80);
}

function spawnRing(layer: HTMLElement, x: number, y: number, color: string, delay: number) {
  const ring = document.createElement("span");
  ring.className = "pb-fx-shockwave";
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
  scheduleCleanup(ring, 580 + delay);
}

function spawnLabel(layer: HTMLElement, x: number, y: number, text: string) {
  const pill = document.createElement("span");
  pill.className = "pb-fx-float-pop";
  // Drawn by CSS from the attribute: decoration, not text a checker should read mid-fade.
  pill.dataset.text = text;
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
  scheduleCleanup(pill, 960);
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
  // Controls with their own feedback opt out.
  if (named === "none") return null;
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
  if (typeof window === "undefined" || reducedMotion() || isBoothRoute()) return;
  const level = fxLevelNow();
  if (level === "lite") return;
  const layer = document.querySelector<HTMLElement>('[data-slot="click-burst"]') ?? makeOverlay();
  const spec = TIERS[tier];
  const look = lookFor(spec, tier);
  const count = level === "partial" ? Math.ceil(spec.count / 2) : spec.count;
  for (let i = 0; i < count; i += 1) spawnParticle(layer, x, y, spec, look);
  for (let i = 0; i < spec.rings; i += 1) spawnRing(layer, x, y, look.colors[0]!, i * 120);
  if (label) spawnLabel(layer, x, y, label);
}

/** Fire dual bottom-corner confetti cannons (full mode only, auto-cleaned < 1.3s). */
export function spawnCornerCannons() {
  if (typeof window === "undefined" || reducedMotion() || isBoothRoute() || fxLevelNow() !== "full")
    return;
  const layer = document.querySelector<HTMLElement>('[data-slot="click-burst"]') ?? makeOverlay();
  const look = lookFor(TIERS.mega, "mega");
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  for (const side of [0, 1]) {
    const ox = side === 0 ? 18 : vw - 18;
    const oy = vh - 24;
    const dir = side === 0 ? 1 : -1;
    for (let i = 0; i < 16; i += 1) {
      const bit = document.createElement("span");
      bit.className = "pb-fx-confetti pb-cannon-bit";
      bit.setAttribute("aria-hidden", "true");
      bit.style.left = `${ox}px`;
      bit.style.top = `${oy}px`;
      const dx1 = dir * (110 + Math.random() * 240);
      const dy1 = -(200 + Math.random() * 260);
      bit.style.setProperty("--cx1", `${dx1.toFixed(0)}px`);
      bit.style.setProperty("--cy1", `${dy1.toFixed(0)}px`);
      bit.style.setProperty("--cx2", `${(dx1 * 1.35).toFixed(0)}px`);
      bit.style.setProperty("--cy2", `${(dy1 * 0.45 + 140).toFixed(0)}px`);
      const delay = i * 14;
      bit.style.animationDelay = `${delay}ms`;
      bit.append(
        createShapeSvg(
          look.shapes[i % look.shapes.length]!,
          look.colors[i % look.colors.length]!,
          13,
        ),
      );
      layer.append(bit);
      scheduleCleanup(bit, 1020 + delay);
    }
  }
}

let comboCount = 0;
let comboTimer: ReturnType<typeof setTimeout> | undefined;

function triggerImpactAndCombo(target: HTMLElement) {
  target.classList.remove("pb-impact-shake");
  requestAnimationFrame(() => target.classList.add("pb-impact-shake"));
  setTimeout(() => target.classList.remove("pb-impact-shake"), 280);

  clearTimeout(comboTimer);
  comboCount = Math.min(comboCount + 1, 9);
  comboTimer = setTimeout(() => {
    comboCount = 0;
  }, 950);
  if (comboCount < 2) return;

  const layer = document.querySelector<HTMLElement>('[data-slot="click-burst"]') ?? makeOverlay();
  const rect = target.getBoundingClientRect();
  const label = comboCount >= 4 ? `COMBO x${comboCount}! 🔥` : `x${comboCount} ✨`;
  spawnLabel(layer, rect.left + rect.width / 2, Math.max(44, rect.top - 10), label);
}

function handleClick(event: MouseEvent) {
  if (!(event.target instanceof Element)) return;
  const target = event.target.closest<HTMLElement>("[data-burst], [aria-pressed]");
  if (!target || target.matches(":disabled") || reducedMotion() || isBoothRoute()) return;
  const level = fxLevelNow();
  if (level === "lite") return;
  const tier = tierOf(target);
  if (!tier) return;
  const { x, y } = origin(event, target);
  bounce(target, tier);
  spawnBurst(x, y, tier, target.dataset.burstLabel);
  if (level === "full" && target.dataset.magnetic === "true") {
    triggerImpactAndCombo(target);
  }
  if (level === "full" && target.hasAttribute("data-celebrate")) {
    spawnCornerCannons();
  }
}

function spawnHoverSparks(el: Element) {
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;
  const look = lookFor(TIERS.mega, "mega");
  for (let i = 0; i < 4; i += 1) {
    const spark = document.createElement("span");
    spark.className = "pb-hover-spark";
    spark.setAttribute("aria-hidden", "true");
    const isTop = i % 2 === 0;
    const edgeX = rect.left + rect.width * (0.15 + Math.random() * 0.7);
    const edgeY = isTop ? rect.top + 2 : rect.bottom - 2;
    spark.style.left = `${edgeX}px`;
    spark.style.top = `${edgeY}px`;
    spark.style.setProperty("--sx", `${((Math.random() - 0.5) * 34).toFixed(1)}px`);
    spark.style.setProperty(
      "--sy",
      `${((isTop ? -1 : 1) * (14 + Math.random() * 18)).toFixed(1)}px`,
    );
    spark.append(
      createShapeSvg(
        look.shapes[i % look.shapes.length]!,
        look.colors[i % look.colors.length]!,
        11,
      ),
    );
    document.body.append(spark);
    scheduleCleanup(spark, 540);
  }
}

function setupHoverSparks(): () => void {
  let lastSparkTs = 0;
  const onEnter = (event: PointerEvent) => {
    if (
      event.pointerType === "touch" ||
      reducedMotion() ||
      isBoothRoute() ||
      fxLevelNow() !== "full"
    )
      return;
    if (!(event.target instanceof Element)) return;
    const el = event.target.closest("[data-slot='button'], .pb-interactive-card, [aria-pressed]");
    if (!el || el.matches(":disabled")) return;
    const now = performance.now();
    if (now - lastSparkTs < 110) return;
    lastSparkTs = now;
    spawnHoverSparks(el);
  };
  document.addEventListener("pointerenter", onEnter, true);
  return () => document.removeEventListener("pointerenter", onEnter, true);
}

function setupMagneticCta(): () => void {
  let magEl: HTMLElement | null = null;
  let magRect: DOMRect | null = null;
  let magRaf = 0;
  let mx = 0;
  let my = 0;

  const clearMagnet = () => {
    if (magEl) magEl.style.transform = "";
    magEl = null;
    magRect = null;
  };

  const onEnter = (event: PointerEvent) => {
    if (
      event.pointerType === "touch" ||
      reducedMotion() ||
      isBoothRoute() ||
      fxLevelNow() !== "full"
    )
      return;
    if (!(event.target instanceof Element)) return;
    // The pointer is often on a child (icon, span) of the link or button.
    const target = event.target.closest<HTMLElement>('[data-magnetic="true"]');
    if (!target || target.matches(":disabled")) return;
    magEl = target;
    magRect = magEl.getBoundingClientRect();
  };

  const onMove = (event: PointerEvent) => {
    if (!magEl || !magRect) return;
    if (fxLevelNow() !== "full") {
      clearMagnet();
      return;
    }
    const halfW = magRect.width / 2 || 1;
    const halfH = magRect.height / 2 || 1;
    mx = ((event.clientX - (magRect.left + halfW)) / halfW) * 4;
    my = ((event.clientY - (magRect.top + halfH)) / halfH) * 3;
    if (magRaf) return;
    magRaf = requestAnimationFrame(() => {
      if (magEl) {
        magEl.style.transform = `translate3d(${mx.toFixed(1)}px, ${(my - 2).toFixed(1)}px, 0) scale(1.045)`;
      }
      magRaf = 0;
    });
  };

  const onExit = (event: Event) => {
    if (magEl && event.target === magEl) clearMagnet();
  };
  // A press on a child of the button lets go of it too.
  const onDown = (event: Event) => {
    if (magEl && event.target instanceof Node && magEl.contains(event.target)) clearMagnet();
  };

  document.addEventListener("pointerenter", onEnter, true);
  document.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointerdown", onDown, true);
  document.addEventListener("pointerleave", onExit, true);
  document.addEventListener("pointercancel", onExit, true);

  return () => {
    clearMagnet();
    if (magRaf) cancelAnimationFrame(magRaf);
    document.removeEventListener("pointerenter", onEnter, true);
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerdown", onDown, true);
    document.removeEventListener("pointerleave", onExit, true);
    document.removeEventListener("pointercancel", onExit, true);
  };
}

/** Mount once near the root. */
export function ClickBurst() {
  React.useEffect(() => {
    // Capture phase runs before state toggles (e.g. FxToggle full -> lite) while never blocking navigation.
    document.addEventListener("click", handleClick, { capture: true });
    const stopSparks = setupHoverSparks();
    const stopMagnet = setupMagneticCta();
    return () => {
      document.removeEventListener("click", handleClick, { capture: true });
      stopSparks();
      stopMagnet();
      clearTimeout(comboTimer);
      document.querySelector('[data-slot="click-burst"]')?.remove();
      document.querySelectorAll(".pb-hover-spark").forEach((node) => node.remove());
    };
  }, []);
  return null;
}
