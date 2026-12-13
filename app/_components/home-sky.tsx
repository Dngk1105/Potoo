"use client";

import type * as React from "react";
import { useBoothTheme, useTheme } from "@/core/ui";
import { HOME_THEME_SHAPE, type HomeSkyShape } from "./home-burst";

type SkySpot = {
  left: string;
  top: string;
  durLight: string;
  durDark: string;
  delay: string;
  dx: string;
  dy: string;
  rot: string;
  colorIndex: number;
  size: number;
};

// Positioned strictly along outer page edges (>= 1280px) so particles never touch Hero copy or footer.
const SKY_SPOTS: readonly SkySpot[] = [
  {
    left: "1.4%",
    top: "18%",
    durLight: "8s",
    durDark: "2.6s",
    delay: "0s",
    dx: "10px",
    dy: "-14px",
    rot: "20deg",
    colorIndex: 0,
    size: 14,
  },
  {
    left: "2.4%",
    top: "43%",
    durLight: "10.5s",
    durDark: "3.4s",
    delay: "-0.7s",
    dx: "-10px",
    dy: "-16px",
    rot: "-20deg",
    colorIndex: 1,
    size: 15,
  },
  {
    left: "1.8%",
    top: "68%",
    durLight: "12s",
    durDark: "4.1s",
    delay: "-1.4s",
    dx: "10px",
    dy: "-15px",
    rot: "22deg",
    colorIndex: 2,
    size: 15,
  },
  {
    left: "2.8%",
    top: "83%",
    durLight: "9.4s",
    durDark: "3.0s",
    delay: "-2.1s",
    dx: "-8px",
    dy: "-12px",
    rot: "-18deg",
    colorIndex: 3,
    size: 13,
  },
  {
    left: "95.2%",
    top: "19%",
    durLight: "11s",
    durDark: "2.8s",
    delay: "-0.4s",
    dx: "-10px",
    dy: "-16px",
    rot: "-22deg",
    colorIndex: 1,
    size: 15,
  },
  {
    left: "96.4%",
    top: "45%",
    durLight: "8.8s",
    durDark: "3.8s",
    delay: "-1.9s",
    dx: "8px",
    dy: "-14px",
    rot: "18deg",
    colorIndex: 2,
    size: 14,
  },
  {
    left: "95%",
    top: "69%",
    durLight: "13s",
    durDark: "4.4s",
    delay: "-2.8s",
    dx: "-10px",
    dy: "-16px",
    rot: "-20deg",
    colorIndex: 0,
    size: 15,
  },
  {
    left: "94.6%",
    top: "83%",
    durLight: "10s",
    durDark: "3.2s",
    delay: "-1.1s",
    dx: "9px",
    dy: "-12px",
    rot: "22deg",
    colorIndex: 3,
    size: 14,
  },
];

const SKY_COLOR_VARS = [
  "var(--home-sky-1)",
  "var(--home-sky-2)",
  "var(--home-sky-3)",
  "var(--home-sky-4)",
] as const;

function SkyGlyph({ shape, color, size }: { shape: HomeSkyShape; color: string; size: number }) {
  if (shape === "snow") {
    return (
      <svg width={size} height={size} viewBox="0 0 18 18" className="block" aria-hidden="true">
        <g stroke={color} strokeWidth="2.2" strokeLinecap="round">
          <line x1="9" y1="2" x2="9" y2="16" />
          <line x1="2" y1="9" x2="16" y2="9" />
          <line x1="4" y1="4" x2="14" y2="14" />
          <line x1="14" y1="4" x2="4" y2="14" />
        </g>
      </svg>
    );
  }
  if (shape === "confetti") {
    return (
      <svg width={size} height={size} viewBox="0 0 18 18" className="block" aria-hidden="true">
        <rect
          x="3"
          y="4"
          width="12"
          height="9"
          rx="3"
          fill={color}
          stroke="var(--home-ink-stroke)"
          strokeWidth="1.6"
        />
      </svg>
    );
  }
  if (shape === "flower") {
    return (
      <svg width={size} height={size} viewBox="0 0 18 18" className="block" aria-hidden="true">
        <circle
          cx="9"
          cy="5"
          r="3.4"
          fill={color}
          stroke="var(--home-ink-stroke)"
          strokeWidth="1.3"
        />
        <circle
          cx="13"
          cy="9"
          r="3.4"
          fill={color}
          stroke="var(--home-ink-stroke)"
          strokeWidth="1.3"
        />
        <circle
          cx="9"
          cy="13"
          r="3.4"
          fill={color}
          stroke="var(--home-ink-stroke)"
          strokeWidth="1.3"
        />
        <circle
          cx="5"
          cy="9"
          r="3.4"
          fill={color}
          stroke="var(--home-ink-stroke)"
          strokeWidth="1.3"
        />
        <circle cx="9" cy="9" r="2.2" fill="var(--home-cam-body)" />
      </svg>
    );
  }
  if (shape === "sun") {
    return (
      <svg width={size} height={size} viewBox="0 0 18 18" className="block" aria-hidden="true">
        <circle
          cx="9"
          cy="9"
          r="5"
          fill={color}
          stroke="var(--home-ink-stroke)"
          strokeWidth="1.6"
        />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" className="block" aria-hidden="true">
      <path
        d="M9 1 L11.2 6.8 L17 9 L11.2 11.2 L9 17 L6.8 11.2 L1 9 L6.8 6.8 Z"
        fill={color}
        stroke="var(--home-ink-stroke)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Edge-placed 2D sky shapes that shift by theme and become twinkling stars in dark mode. */
export function HomeSky() {
  const boothTheme = useBoothTheme();
  const isDark = useTheme().theme === "dark";
  const shape: HomeSkyShape = isDark ? "star" : HOME_THEME_SHAPE[boothTheme];

  return (
    <div
      data-slot="home-sky"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {SKY_SPOTS.map((spot, index) => {
        const color =
          isDark && index % 2 === 0
            ? "var(--home-sun-gold)"
            : SKY_COLOR_VARS[spot.colorIndex % SKY_COLOR_VARS.length]!;
        const style = {
          left: spot.left,
          top: spot.top,
          "--dur": isDark ? spot.durDark : spot.durLight,
          "--delay": spot.delay,
          "--dx": spot.dx,
          "--dy": spot.dy,
          "--rot": spot.rot,
        } as React.CSSProperties;
        return (
          <div
            key={`${spot.left}-${spot.top}`}
            className="pb-home-sky-item hidden xl:block"
            style={style}
          >
            <SkyGlyph shape={shape} color={color} size={isDark ? spot.size - 1 : spot.size} />
          </div>
        );
      })}
    </div>
  );
}
