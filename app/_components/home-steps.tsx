"use client";

import type * as React from "react";
import { useTranslations } from "next-intl";
import { Card, cn } from "@/core/ui";

const STEP_BADGE_CLASS = [
  "bg-mint text-on-mint",
  "bg-mango text-sun-ink",
  "bg-[var(--home-primary)] text-[var(--home-primary-fg)]",
] as const;

/** Three-step onboarding cards with pointer-tracked radial spotlight in FX=full. */
export function HomeSteps() {
  const t = useTranslations("shell.home");
  const steps = [
    { num: "01", title: t("step1Title"), text: t("step1Text") },
    { num: "02", title: t("step2Title"), text: t("step2Text") },
    { num: "03", title: t("step3Title"), text: t("step3Text") },
  ];

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (document.documentElement.dataset.fx !== "full") {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", `${Math.round(event.clientX - rect.left)}px`);
    event.currentTarget.style.setProperty("--my", `${Math.round(event.clientY - rect.top)}px`);
  }

  return (
    <ol
      data-slot="home-steps-summary"
      className="grid gap-4 border-t-2 border-[var(--home-border-soft)] pt-4 md:grid-cols-3"
    >
      {steps.map(({ num, title, text }, index) => (
        <li key={num}>
          <Card
            onPointerMove={handlePointerMove}
            className="pb-home-step-card flex h-full flex-col gap-2 rounded-2xl p-4"
          >
            <div className="flex items-center gap-2.5">
              <span
                className={cn(
                  "rounded-full border-2 border-[var(--home-border)] px-2.5 py-0.5 text-[11px] font-black",
                  STEP_BADGE_CLASS[index] ?? STEP_BADGE_CLASS[0],
                )}
              >
                {num}
              </span>
              <h2 className="font-display text-base font-black">{title}</h2>
            </div>
            <p className="text-sm leading-relaxed font-semibold text-muted-foreground">{text}</p>
          </Card>
        </li>
      ))}
    </ol>
  );
}
