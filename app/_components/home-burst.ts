"use client";

import type { BoothThemeKey } from "@/core/ui";

const SVG_NS = "http://www.w3.org/2000/svg";

export type HomeSkyShape = "star" | "snow" | "confetti" | "sun" | "flower";

export const HOME_THEME_SHAPE: Record<BoothThemeKey, HomeSkyShape> = {
  none: "star",
  winter: "snow",
  birthday: "confetti",
  summer: "sun",
  tet: "flower",
};

const SKY_COLORS = [
  "var(--home-sky-1)",
  "var(--home-sky-2)",
  "var(--home-sky-3)",
  "var(--home-sky-4)",
] as const;

function appendLine(parent: SVGElement, x1: string, y1: string, x2: string, y2: string) {
  const line = document.createElementNS(SVG_NS, "line");
  line.setAttribute("x1", x1);
  line.setAttribute("y1", y1);
  line.setAttribute("x2", x2);
  line.setAttribute("y2", y2);
  parent.append(line);
}

function appendCircle(
  parent: SVGElement,
  cx: string,
  cy: string,
  r: string,
  fill: string,
  stroke?: string,
  strokeWidth?: string,
) {
  const c = document.createElementNS(SVG_NS, "circle");
  c.setAttribute("cx", cx);
  c.setAttribute("cy", cy);
  c.setAttribute("r", r);
  c.setAttribute("fill", fill);
  if (stroke) c.setAttribute("stroke", stroke);
  if (strokeWidth) c.setAttribute("stroke-width", strokeWidth);
  parent.append(c);
}

function buildShapeSvg(shape: HomeSkyShape, color: string, size: number): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("viewBox", "0 0 18 18");
  const ink = "var(--home-ink-stroke)";

  if (shape === "snow") {
    const g = document.createElementNS(SVG_NS, "g");
    g.setAttribute("stroke", color);
    g.setAttribute("stroke-width", "2.2");
    g.setAttribute("stroke-linecap", "round");
    appendLine(g, "9", "2", "9", "16");
    appendLine(g, "2", "9", "16", "9");
    appendLine(g, "4", "4", "14", "14");
    appendLine(g, "14", "4", "4", "14");
    svg.append(g);
    return svg;
  }

  if (shape === "confetti") {
    const rect = document.createElementNS(SVG_NS, "rect");
    rect.setAttribute("x", "3");
    rect.setAttribute("y", "4");
    rect.setAttribute("width", "12");
    rect.setAttribute("height", "9");
    rect.setAttribute("rx", "3");
    rect.setAttribute("fill", color);
    rect.setAttribute("stroke", ink);
    rect.setAttribute("stroke-width", "1.6");
    svg.append(rect);
    return svg;
  }

  if (shape === "flower") {
    appendCircle(svg, "9", "5", "3.4", color, ink, "1.3");
    appendCircle(svg, "13", "9", "3.4", color, ink, "1.3");
    appendCircle(svg, "9", "13", "3.4", color, ink, "1.3");
    appendCircle(svg, "5", "9", "3.4", color, ink, "1.3");
    appendCircle(svg, "9", "9", "2.2", "var(--home-cam-body)");
    return svg;
  }

  if (shape === "sun") {
    appendCircle(svg, "9", "9", "5", color, ink, "1.6");
    return svg;
  }

  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", "M9 1 L11.2 6.8 L17 9 L11.2 11.2 L9 17 L6.8 11.2 L1 9 L6.8 6.8 Z");
  path.setAttribute("fill", color);
  path.setAttribute("stroke", ink);
  path.setAttribute("stroke-width", "1.4");
  path.setAttribute("stroke-linejoin", "round");
  svg.append(path);
  return svg;
}

function ensureBurstLayer(): HTMLElement {
  const existing = document.querySelector<HTMLElement>('[data-slot="home-burst-layer"]');
  if (existing) {
    return existing;
  }
  const layer = document.createElement("div");
  layer.dataset.slot = "home-burst-layer";
  layer.className = "pointer-events-none fixed inset-0 z-50 overflow-hidden";
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);
  return layer;
}

/** Fires localized 2D particles around an element center at FX=full (auto-cleaned < 600ms). */
export function fireHomeBurst(
  anchor: HTMLElement | null,
  themeKey: BoothThemeKey,
  count: number,
): void {
  if (typeof window === "undefined" || typeof document === "undefined" || !anchor) {
    return;
  }
  if (document.documentElement.dataset.fx !== "full") {
    return;
  }
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  const rect = anchor.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const shape = HOME_THEME_SHAPE[themeKey];
  const layer = ensureBurstLayer();

  for (let i = 0; i < count; i += 1) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
    const dist = 70 + Math.random() * 82;
    const dx = Math.cos(ang) * dist;
    const dy = Math.sin(ang) * dist - 14;
    const size = 13 + (i % 3) * 4;
    const node = document.createElement("div");
    node.className = "pb-home-burst-p";
    node.style.setProperty("--x0", `${(cx - size / 2).toFixed(1)}px`);
    node.style.setProperty("--y0", `${(cy - size / 2).toFixed(1)}px`);
    node.style.setProperty("--dx", `${dx.toFixed(1)}px`);
    node.style.setProperty("--dy", `${dy.toFixed(1)}px`);
    node.style.setProperty(
      "--r",
      `${((i % 2 === 0 ? 1 : -1) * (35 + Math.random() * 45)).toFixed(0)}deg`,
    );
    node.append(buildShapeSvg(shape, SKY_COLORS[i % SKY_COLORS.length]!, size));
    layer.append(node);
    setTimeout(() => node.remove(), 580);
  }
}
