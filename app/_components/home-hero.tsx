"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  BOOTH_THEMES,
  type BoothThemeKey,
  Button,
  fireHomeShockwave,
  setBoothTheme,
  useBoothTheme,
} from "@/core/ui";
import { HomeArt } from "./home-art";
import { fireHomeBurst } from "./home-burst";

/** Hero section combining the theme-synced copy/CTA/theme-pills with the 2D booth stage card. */
export function HomeHero() {
  const t = useTranslations("shell.home");
  const boothTheme = useBoothTheme();
  const [themePulse, setThemePulse] = React.useState(0);
  const stageWrapRef = React.useRef<HTMLDivElement | null>(null);

  function selectTheme(next: BoothThemeKey, triggerEl: HTMLButtonElement) {
    setBoothTheme(next);
    setThemePulse((count) => count + 1);
    fireHomeShockwave(triggerEl, next);
    fireHomeBurst(stageWrapRef.current, next, 14);
  }

  return (
    <section
      data-slot="home-hero"
      className="pb-home-hero-grid grid items-center gap-6 rounded-3xl py-3 lg:grid-cols-[1fr_1.08fr] lg:gap-10 lg:px-2 lg:py-4"
    >
      <div className="flex flex-col items-start gap-4">
        <span
          data-slot="home-eyebrow-pill"
          className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--home-border)] bg-[var(--home-primary-soft)] px-3 py-1 text-xs font-black text-[var(--home-primary)]"
        >
          <span className="pb-live-dot shrink-0" aria-hidden="true" />
          <span>{t(`themeTags.${boothTheme}`)}</span>
        </span>

        <h1 className="font-display text-[40px] leading-[1.06] font-black tracking-tight sm:text-5xl lg:text-[54px]">
          {t("heroTitle")}
        </h1>

        <p className="max-w-md text-base leading-relaxed font-semibold text-pretty text-muted-foreground sm:text-lg">
          {t("heroDescription")}
        </p>

        <div className="mt-1 flex flex-wrap items-center gap-3">
          <Button
            asChild
            size="lg"
            data-slot="home-enter-room-cta"
            className="rounded-2xl px-7 text-base font-black"
          >
            <Link href="/room/new">
              <span>{t("enterRoom")}</span>
              <ArrowRight className="size-5" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <div className="mt-2 flex w-full flex-col gap-2">
          <span className="text-xs font-extrabold tracking-wide text-muted-foreground">
            {t("themeBarLabel")}
          </span>
          <div
            data-slot="home-theme-pills"
            role="group"
            aria-label={t("themeGroupLabel")}
            className="flex flex-wrap gap-1.5"
          >
            {BOOTH_THEMES.map((key) => {
              const active = boothTheme === key;
              return (
                <button
                  key={key}
                  type="button"
                  data-slot="home-theme-pill"
                  data-theme={key}
                  data-burst="none"
                  aria-pressed={active}
                  onClick={(event) => selectTheme(key, event.currentTarget)}
                  className="pb-home-theme-pill cursor-pointer text-xs font-extrabold whitespace-nowrap"
                >
                  <span
                    data-theme={key}
                    aria-hidden="true"
                    className="pb-home-swatch size-2.5 shrink-0 rounded-full border-[1.5px] border-[var(--home-border)]"
                  />
                  <span>{t(`themes.${key}`)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div ref={stageWrapRef} className="mx-auto w-full max-w-md lg:max-w-none">
        <HomeArt themePulse={themePulse} />
      </div>
    </section>
  );
}
