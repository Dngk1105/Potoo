"use client";

import { useTranslations } from "next-intl";
import * as React from "react";
import { BOOTH_THEMES, type BoothThemeKey, cn, useBoothTheme } from "@/core/ui";
import { fireHomeBurst } from "./home-burst";

function PolaroidSticker({ stickerKey }: { stickerKey: BoothThemeKey }) {
  if (stickerKey === "winter") {
    return (
      <g stroke="var(--home-primary)" strokeWidth="3" strokeLinecap="round">
        <line x1="195" y1="196" x2="195" y2="224" />
        <line x1="181" y1="210" x2="209" y2="210" />
        <line x1="185" y1="200" x2="205" y2="220" />
        <line x1="205" y1="200" x2="185" y2="220" />
      </g>
    );
  }
  if (stickerKey === "birthday") {
    return (
      <g>
        <rect
          x="179"
          y="210"
          width="32"
          height="16"
          rx="4"
          fill="var(--home-cake-pink)"
          stroke="var(--home-ink-stroke)"
          strokeWidth="2.2"
        />
        <rect
          x="193"
          y="200"
          width="4"
          height="10"
          fill="var(--home-cam-accent)"
          stroke="var(--home-ink-stroke)"
          strokeWidth="1.6"
        />
        <circle cx="195" cy="197" r="3" fill="var(--home-flash-bg)" />
      </g>
    );
  }
  if (stickerKey === "summer") {
    return (
      <g>
        <circle
          cx="195"
          cy="210"
          r="10"
          fill="var(--home-sun-gold)"
          stroke="var(--home-ink-stroke)"
          strokeWidth="2.2"
        />
        <g stroke="var(--home-cam-accent)" strokeWidth="2.4" strokeLinecap="round">
          <line x1="195" y1="194" x2="195" y2="197" />
          <line x1="195" y1="223" x2="195" y2="226" />
          <line x1="179" y1="210" x2="182" y2="210" />
          <line x1="208" y1="210" x2="211" y2="210" />
        </g>
      </g>
    );
  }
  if (stickerKey === "tet") {
    return (
      <g>
        <rect
          x="183"
          y="196"
          width="24"
          height="29"
          rx="4"
          fill="var(--home-cam-body)"
          stroke="var(--home-ink-stroke)"
          strokeWidth="2.2"
        />
        <circle
          cx="195"
          cy="210"
          r="5"
          fill="var(--home-sun-gold)"
          stroke="var(--home-ink-stroke)"
          strokeWidth="1.6"
        />
      </g>
    );
  }
  return (
    <path
      d="M195 196 L199.5 205.5 L210 207 L202.2 214.2 L204.2 224.5 L195 219.5 L185.8 224.5 L187.8 214.2 L180 207 L190.5 205.5 Z"
      fill="var(--home-cam-accent)"
      stroke="var(--home-ink-stroke)"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
  );
}

function ThemeCameraProps({ boothTheme }: { boothTheme: BoothThemeKey }) {
  return (
    <>
      <g
        data-slot="home-prop-winter"
        data-active={boothTheme === "winter" ? "true" : undefined}
        className="pb-home-prop"
      >
        <path
          d="M114 60 C114 34, 162 34, 162 60 Z"
          fill="var(--home-beanie-top)"
          stroke="var(--home-ink-stroke)"
          strokeWidth="3.5"
        />
        <rect
          x="108"
          y="54"
          width="60"
          height="13"
          rx="6.5"
          fill="var(--home-paper)"
          stroke="var(--home-ink-stroke)"
          strokeWidth="3"
        />
        <circle
          cx="138"
          cy="30"
          r="8"
          fill="var(--home-paper)"
          stroke="var(--home-ink-stroke)"
          strokeWidth="3"
        />
      </g>

      <g
        data-slot="home-prop-birthday"
        data-active={boothTheme === "birthday" ? "true" : undefined}
        className="pb-home-prop"
      >
        <polygon
          points="195,8 172,56 218,56"
          fill="var(--home-cam-accent)"
          stroke="var(--home-ink-stroke)"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <line x1="181" y1="36" x2="209" y2="36" stroke="var(--home-paper)" strokeWidth="3.5" />
        <circle
          cx="195"
          cy="10"
          r="7"
          fill="var(--home-cam-body)"
          stroke="var(--home-ink-stroke)"
          strokeWidth="3"
        />
      </g>

      <g
        data-slot="home-prop-summer"
        data-active={boothTheme === "summer" ? "true" : undefined}
        className="pb-home-prop"
      >
        <rect
          x="132"
          y="70"
          width="38"
          height="24"
          rx="8"
          fill="var(--home-ink-stroke)"
          stroke="var(--home-sun-gold)"
          strokeWidth="3"
        />
        <rect
          x="178"
          y="70"
          width="38"
          height="24"
          rx="8"
          fill="var(--home-ink-stroke)"
          stroke="var(--home-sun-gold)"
          strokeWidth="3"
        />
        <line x1="170" y1="80" x2="178" y2="80" stroke="var(--home-sun-gold)" strokeWidth="3.5" />
        <line
          x1="140"
          y1="78"
          x2="152"
          y2="78"
          stroke="var(--home-paper)"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.7"
        />
        <line
          x1="186"
          y1="78"
          x2="198"
          y2="78"
          stroke="var(--home-paper)"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.7"
        />
      </g>

      <g
        data-slot="home-prop-tet"
        data-active={boothTheme === "tet" ? "true" : undefined}
        className="pb-home-prop"
      >
        <g transform="translate(268, 60)">
          <circle
            cx="0"
            cy="-11"
            r="8"
            fill="var(--home-sun-gold)"
            stroke="var(--home-ink-stroke)"
            strokeWidth="2.8"
          />
          <circle
            cx="11"
            cy="-3"
            r="8"
            fill="var(--home-sun-gold)"
            stroke="var(--home-ink-stroke)"
            strokeWidth="2.8"
          />
          <circle
            cx="7"
            cy="9"
            r="8"
            fill="var(--home-sun-gold)"
            stroke="var(--home-ink-stroke)"
            strokeWidth="2.8"
          />
          <circle
            cx="-7"
            cy="9"
            r="8"
            fill="var(--home-sun-gold)"
            stroke="var(--home-ink-stroke)"
            strokeWidth="2.8"
          />
          <circle
            cx="-11"
            cy="-3"
            r="8"
            fill="var(--home-sun-gold)"
            stroke="var(--home-ink-stroke)"
            strokeWidth="2.8"
          />
          <circle
            cx="0"
            cy="0"
            r="5"
            fill="var(--home-cam-body)"
            stroke="var(--home-ink-stroke)"
            strokeWidth="2.2"
          />
        </g>
      </g>
    </>
  );
}

export interface HomeArtProps {
  className?: string;
  /** Bumped externally when the user picks a theme so the camera pops & reprints. */
  themePulse?: number;
}

/** Interactive 2D instant-camera stage card with theme props, global-pointer lens parallax, and flash snap. */
export function HomeArt({ className, themePulse = 0 }: HomeArtProps) {
  const t = useTranslations("shell.home");
  const boothTheme = useBoothTheme();
  const [snapState, setSnapState] = React.useState<{
    theme: BoothThemeKey;
    clicks: number;
    flashToken: number;
    popToken: number;
  }>({ theme: boothTheme, clicks: 0, flashToken: 0, popToken: themePulse });

  const stageRef = React.useRef<HTMLButtonElement | null>(null);
  const lensRef = React.useRef<SVGGElement | null>(null);

  const stickerOffset = snapState.theme === boothTheme ? snapState.clicks : 0;
  const activeIndex = (BOOTH_THEMES.indexOf(boothTheme) + stickerOffset) % BOOTH_THEMES.length;
  const stickerKey = BOOTH_THEMES[activeIndex] ?? boothTheme;
  const popKey = snapState.popToken + themePulse;
  const flashKey = snapState.flashToken;

  // Global window pointermove so the lens keeps tracking the cursor even outside the card.
  React.useEffect(() => {
    const finePointer = window.matchMedia?.("(pointer: fine)").matches ?? false;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (!finePointer || reduced) {
      return;
    }

    let rafId = 0;

    const resetLens = () => {
      if (lensRef.current) {
        lensRef.current.style.transform = "translate3d(0px, 0px, 0)";
      }
    };

    const onMove = (event: PointerEvent) => {
      if (document.documentElement.dataset.fx !== "full" || !stageRef.current || !lensRef.current) {
        resetLens();
        return;
      }
      const rect = stageRef.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const normX = Math.max(-1, Math.min(1, (event.clientX - cx) / (rect.width * 0.65 || 1)));
      const normY = Math.max(-1, Math.min(1, (event.clientY - cy) / (rect.height * 0.65 || 1)));
      const dx = normX * 6;
      const dy = normY * 5;

      if (rafId) {
        cancelAnimationFrame(rafId);
      }
      rafId = requestAnimationFrame(() => {
        if (lensRef.current) {
          lensRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
        }
      });
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", resetLens);

    return () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
      }
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseleave", resetLens);
    };
  }, []);

  function handleCameraSnap() {
    setSnapState((prev) => ({
      theme: boothTheme,
      clicks: prev.theme === boothTheme ? prev.clicks + 1 : 1,
      flashToken: prev.flashToken + 1,
      popToken: prev.popToken + 1,
    }));
    fireHomeBurst(stageRef.current, boothTheme, 10);
  }

  return (
    <figure
      data-slot="home-art"
      data-static-surface=""
      className={cn("pb-home-stage-card cursor-default overflow-hidden rounded-[26px]", className)}
    >
      <button
        ref={stageRef}
        type="button"
        data-slot="home-camera-trigger"
        data-burst="none"
        aria-label={t("art.clickAria")}
        onClick={handleCameraSnap}
        className="pb-home-stage-canvas relative grid min-h-72 w-full cursor-pointer place-items-center overflow-hidden border-b-2 border-[var(--home-border)] px-4 pt-6 pb-4 text-left focus-visible:outline-3 focus-visible:outline-ring focus-visible:-outline-offset-3 sm:min-h-80"
      >
        <div className="pb-home-ring-light" aria-hidden="true" />
        {flashKey > 0 ? (
          <div
            key={`flash-${flashKey}`}
            data-flashing="true"
            className="pb-home-flash"
            aria-hidden="true"
          />
        ) : null}

        <div className="pointer-events-none absolute inset-x-3 top-2.5 z-10 flex items-center justify-between gap-2">
          <span
            data-slot="home-stage-theme"
            className="rounded-full border-2 border-[var(--home-border)] bg-[var(--home-card)] px-2.5 py-1 text-[11px] font-black text-[var(--home-ink)] shadow-[0_2px_0_var(--home-border)]"
          >
            {t(`themeBadges.${boothTheme}`)}
          </span>
          <span className="rounded-full border-2 border-mint bg-mint-soft px-2.5 py-1 text-[11px] font-black text-mint-ink shadow-[0_2px_0_var(--home-border)]">
            {t("art.clickHint")}
          </span>
        </div>

        <div
          key={`art-${popKey}-${boothTheme}`}
          data-popping={popKey > 0 ? "true" : undefined}
          className="pb-home-booth-art"
        >
          <svg
            viewBox="0 0 390 270"
            role="img"
            aria-label={t("art.label")}
            className="block h-auto w-full"
          >
            <g className="pb-home-strip-left">
              <rect
                x="26"
                y="42"
                width="76"
                height="162"
                rx="14"
                fill="var(--home-paper)"
                stroke="var(--home-ink-stroke)"
                strokeWidth="3.5"
              />
              <rect
                x="36"
                y="54"
                width="56"
                height="40"
                rx="7"
                fill="var(--home-strip-1)"
                stroke="var(--home-ink-stroke)"
                strokeWidth="2.5"
              />
              <rect
                x="36"
                y="102"
                width="56"
                height="40"
                rx="7"
                fill="var(--home-strip-2)"
                stroke="var(--home-ink-stroke)"
                strokeWidth="2.5"
              />
              <rect
                x="36"
                y="150"
                width="56"
                height="40"
                rx="7"
                fill="var(--home-strip-3)"
                stroke="var(--home-ink-stroke)"
                strokeWidth="2.5"
              />
            </g>

            <g className="pb-home-strip-right">
              <rect
                x="288"
                y="54"
                width="76"
                height="156"
                rx="14"
                fill="var(--home-paper)"
                stroke="var(--home-ink-stroke)"
                strokeWidth="3.5"
              />
              <rect
                x="298"
                y="66"
                width="56"
                height="60"
                rx="7"
                fill="var(--home-strip-4)"
                stroke="var(--home-ink-stroke)"
                strokeWidth="2.5"
              />
              <rect
                x="298"
                y="134"
                width="56"
                height="60"
                rx="7"
                fill="var(--home-strip-5)"
                stroke="var(--home-ink-stroke)"
                strokeWidth="2.5"
              />
            </g>

            <g
              key={`polaroid-${stickerKey}-${popKey}`}
              data-slot="home-polaroid"
              data-sticker={stickerKey}
              data-printing={popKey > 0 ? "true" : undefined}
              className="pb-home-polaroid-out"
            >
              <rect
                x="150"
                y="176"
                width="90"
                height="82"
                rx="10"
                fill="var(--home-paper)"
                stroke="var(--home-ink-stroke)"
                strokeWidth="3.5"
              />
              <rect
                x="159"
                y="185"
                width="72"
                height="50"
                rx="6"
                fill="var(--home-polaroid-bg)"
                stroke="var(--home-ink-stroke)"
                strokeWidth="2.5"
              />
              <PolaroidSticker stickerKey={stickerKey} />
            </g>

            <g>
              <path
                d="M158 58 L168 38 L222 38 L232 58 Z"
                fill="var(--home-cam-accent)"
                stroke="var(--home-ink-stroke)"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
              <rect
                x="128"
                y="47"
                width="24"
                height="12"
                rx="5"
                fill="var(--home-shutter)"
                stroke="var(--home-ink-stroke)"
                strokeWidth="3"
              />
              <rect
                x="106"
                y="58"
                width="178"
                height="126"
                rx="26"
                fill="var(--home-cam-body)"
                stroke="var(--home-ink-stroke)"
                strokeWidth="4"
              />
              <rect
                x="110"
                y="102"
                width="170"
                height="78"
                rx="18"
                fill="var(--home-paper)"
                stroke="var(--home-ink-stroke)"
                strokeWidth="3.5"
              />
              <rect x="112" y="128" width="166" height="8" fill="var(--home-cam-stripe-1)" />
              <rect x="112" y="136" width="166" height="8" fill="var(--home-cam-stripe-2)" />
              <rect x="112" y="144" width="166" height="8" fill="var(--home-cam-stripe-3)" />
              <rect
                x="234"
                y="72"
                width="32"
                height="18"
                rx="7"
                fill="var(--home-flash-bg)"
                stroke="var(--home-ink-stroke)"
                strokeWidth="3"
              />

              <g ref={lensRef} data-slot="home-camera-lens">
                <circle
                  cx="195"
                  cy="134"
                  r="39"
                  fill="var(--home-paper)"
                  stroke="var(--home-ink-stroke)"
                  strokeWidth="4"
                />
                <circle cx="195" cy="134" r="28" fill="var(--home-ink-stroke)" />
                <circle
                  cx="195"
                  cy="134"
                  r="19"
                  fill="var(--home-lens-teal)"
                  stroke="var(--home-ink-stroke)"
                  strokeWidth="2.5"
                />
                <circle cx="195" cy="134" r="9" fill="var(--home-ink-stroke)" />
                <circle cx="187" cy="126" r="4.5" fill="var(--home-paper)" />
              </g>

              <ThemeCameraProps boothTheme={boothTheme} />
            </g>
          </svg>
        </div>
      </button>

      <figcaption className="flex flex-wrap items-center justify-between gap-2.5 bg-[var(--home-card)] px-4 py-3.5">
        <div>
          <p className="font-display text-base font-black text-[var(--home-ink)]">
            {t("art.title")}
          </p>
          <p className="text-xs font-bold text-[var(--home-ink-muted)]">
            {t("art.waiting1")} {t("art.waiting2")}
          </p>
        </div>
        <span
          data-slot="home-stage-ready-pill"
          className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--home-border)] bg-[var(--home-surface)] px-3 py-1 text-xs font-black whitespace-nowrap text-[var(--home-ink)]"
        >
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-full border border-[var(--home-ink)] bg-mint"
          />
          {t("art.readyPill")}
        </span>
      </figcaption>
    </figure>
  );
}
