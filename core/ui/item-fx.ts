import { fxLevelNow } from "@/core/fx";

/*
 * Two-point feedback for wearing an accessory or picking a filter: the chip that was pressed,
 * and the camera tile of the person who pressed it. Only transform and opacity animate.
 */

const SVG_NS = "http://www.w3.org/2000/svg";
const INK = "#1e2030";
const STAR = "M8 1 L9.8 6.2 L15 8 L9.8 9.8 L8 15 L6.2 9.8 L1 8 L6.2 6.2 Z";
const SPARK_COLORS = ["var(--mint)", "var(--mango)", "var(--primary)", "#ffffff"] as const;
const SPARKS = 7;
const SPARK_MS = 380;
const TING_MS = 520;
const GLEAM_MS = 1450;

type Corner = { left: string; top: string; tx: string; ty: string; size: number; delay: number };

// Two stars at each top corner, away from the face in the middle.
const CORNERS: readonly Corner[] = [
  { left: "10%", top: "12%", tx: "-8px", ty: "-8px", size: 18, delay: 0 },
  { left: "19%", top: "8%", tx: "4px", ty: "-10px", size: 12, delay: 50 },
  { left: "84%", top: "12%", tx: "8px", ty: "-8px", size: 18, delay: 20 },
  { left: "76%", top: "18%", tx: "10px", ty: "4px", size: 12, delay: 70 },
];

function moving(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  return fxLevelNow() !== "lite";
}

function full(): boolean {
  return moving() && fxLevelNow() === "full";
}

function restart(el: HTMLElement, className: string) {
  el.classList.remove("pb-chip-on", "pb-chip-off");
  // Wait a frame so the same class coming back starts its animation again.
  requestAnimationFrame(() => el.classList.add(className));
}

function sparkSvg(isStar: boolean, color: string, size: number): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("aria-hidden", "true");
  if (isStar) {
    svg.setAttribute("viewBox", "0 0 16 16");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", STAR);
    path.setAttribute("stroke-linejoin", "round");
    path.setAttribute("stroke-width", "1.4");
    path.style.fill = color;
    path.style.stroke = INK;
    svg.append(path);
    return svg;
  }
  svg.setAttribute("viewBox", "0 0 10 10");
  const dot = document.createElementNS(SVG_NS, "circle");
  dot.setAttribute("cx", "5");
  dot.setAttribute("cy", "5");
  dot.setAttribute("r", "3.5");
  dot.setAttribute("stroke-width", "1.4");
  dot.style.fill = color;
  dot.style.stroke = INK;
  svg.append(dot);
  return svg;
}

function spawnChipSparks(chip: HTMLElement) {
  const box = chip.getBoundingClientRect();
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  for (let i = 0; i < SPARKS; i++) {
    const angle = (Math.PI * 2 * i) / SPARKS + (Math.random() - 0.5) * 0.35;
    const reach = 30 + Math.random() * 18;
    const isStar = i % 2 === 0;
    const size = isStar ? 13 : 8;
    const spark = document.createElement("span");
    spark.className = "pb-micro-spark";
    spark.setAttribute("aria-hidden", "true");
    spark.style.setProperty("--x0", `${cx - size / 2}px`);
    spark.style.setProperty("--y0", `${cy - size / 2}px`);
    spark.style.setProperty("--dx", `${(Math.cos(angle) * reach).toFixed(1)}px`);
    spark.style.setProperty("--dy", `${(Math.sin(angle) * reach - 6).toFixed(1)}px`);
    const turn = (Math.random() > 0.5 ? 1 : -1) * (25 + Math.random() * 35);
    spark.style.setProperty("--r", `${turn.toFixed(0)}deg`);
    spark.append(sparkSvg(isStar, SPARK_COLORS[i % SPARK_COLORS.length], size));
    document.body.append(spark);
    setTimeout(() => spark.remove(), SPARK_MS + 60);
  }
}

/** The chip squishes on; wearing something new also throws a few sparks around it. */
export function chipFeedback(chip: HTMLElement, on: boolean, sparks: boolean) {
  if (!moving()) return;
  restart(chip, on ? "pb-chip-on" : "pb-chip-off");
  if (on && sparks && full()) spawnChipSparks(chip);
}

function tileOf(userId: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(
    `[data-slot="participant-tile"][data-user-id="${CSS.escape(userId)}"] [data-slot="participant-media"]`,
  );
}

function overlay(tile: HTMLElement, className: string, ms: number): HTMLElement {
  const layer = document.createElement("span");
  layer.className = className;
  layer.setAttribute("aria-hidden", "true");
  tile.append(layer);
  setTimeout(() => layer.remove(), ms);
  return layer;
}

/** Someone put an accessory on: a mint rim and stars in the top corners of their tile. */
export function tileTing(userId: string) {
  if (!full()) return;
  const tile = tileOf(userId);
  if (!tile) return;
  overlay(tile, "pb-rim-ting", TING_MS);
  const stars = overlay(tile, "pb-cam-sparkles", TING_MS);
  CORNERS.forEach((spot, i) => {
    const star = document.createElement("span");
    star.className = "pb-cam-star";
    star.style.left = spot.left;
    star.style.top = spot.top;
    star.style.setProperty("--tx", spot.tx);
    star.style.setProperty("--ty", spot.ty);
    star.style.setProperty("--d", `${spot.delay}ms`);
    star.append(sparkSvg(true, i % 2 === 0 ? "var(--mint)" : "var(--mango)", spot.size));
    stars.append(star);
  });
}

/** Someone changed filter: a light sweeps across their tile. */
export function tileGleam(userId: string) {
  if (!moving()) return;
  const tile = tileOf(userId);
  if (!tile) return;
  overlay(tile, "pb-lens-gleam", GLEAM_MS);
}
