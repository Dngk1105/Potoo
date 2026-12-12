"use client";

import type * as React from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import type { PersonLook } from "@/core/contracts";
import { cn } from "@/core/ui";
import { canvasFilter } from "@/modules/strip";
import { ACCESSORIES, filterOf, FILTERS, NO_LOOK } from "../logic/catalog";

type ChoiceProps = {
  label: string;
  on: boolean;
  onClick: () => void;
  /** A small picture of what it does. */
  children: React.ReactNode;
};

function Choice({ label, on, onClick, children }: ChoiceProps) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      data-burst="pop"
      className="group flex w-17 shrink-0 cursor-pointer flex-col items-center gap-1 rounded-xl text-center text-xs font-medium outline-none"
    >
      <span
        className={cn(
          "flex size-15 items-center justify-center overflow-hidden rounded-xl border-2 border-border-control bg-secondary transition group-focus-visible:ring-2 group-focus-visible:ring-ring group-active:scale-95 motion-reduce:group-active:scale-100",
          on && "border-primary bg-accent ledge ledge-primary",
        )}
      >
        {children}
      </span>
      <span className={cn(on && "font-bold text-primary")}>{label}</span>
    </button>
  );
}

/** A face to see a filter on. */
function FilterSample({ name }: { name: string | null }) {
  return (
    <svg
      viewBox="0 0 60 60"
      aria-hidden="true"
      className="size-full"
      style={{ filter: canvasFilter(filterOf(name)) }}
    >
      <rect width="60" height="60" className="fill-sun" />
      <path d="M0 60V44Q15 34 30 44T60 42V60Z" className="fill-person-4" />
      <circle cx="30" cy="30" r="17" className="fill-person-2" />
      <g className="fill-sticker">
        <circle cx="24" cy="27" r="2.6" />
        <circle cx="36" cy="27" r="2.6" />
        <path d="M22 34q8 9 16 0z" />
      </g>
    </svg>
  );
}

export type LookPickerProps = {
  look: PersonLook | undefined;
  onChange: (look: PersonLook) => void;
  /** Names a theme goes with; they come first. */
  suggested?: { filters: readonly string[]; accessories: readonly string[] };
};

function suggestedFirst<T extends { name: string }>(
  all: readonly T[],
  names: readonly string[] = [],
): T[] {
  const isSuggested = ({ name }: T) => names.includes(name);
  return [...all.filter(isSuggested), ...all.filter((one) => !isSuggested(one))];
}

/** Filter (one) and accessories (any). */
export function LookPicker({ look = NO_LOOK, onChange, suggested }: LookPickerProps) {
  const t = useTranslations("studio.effects.lookPicker");
  const toggle = (name: string) =>
    look.accessories.includes(name)
      ? look.accessories.filter((worn) => worn !== name)
      : [...look.accessories, name].slice(-5);
  return (
    <div data-slot="look-picker" className="flex min-w-0 flex-col gap-1">
      <p aria-hidden="true" className="text-sm font-semibold">
        {t("accessoryGroup")}{" "}
        <span className="font-normal text-muted-foreground">{t("accessoryHint")}</span>
      </p>
      <div
        role="group"
        aria-label={t("accessoryGroup")}
        className="scroll-row -mx-4 flex gap-2 px-4 py-1.5 sm:flex-wrap"
      >
        {suggestedFirst(ACCESSORIES, suggested?.accessories).map(({ name, label, asset }) => (
          <Choice
            key={name}
            label={label}
            on={look.accessories.includes(name)}
            onClick={() => onChange({ ...look, accessories: toggle(name) })}
          >
            <Image unoptimized src={asset} alt="" width={44} height={44} />
          </Choice>
        ))}
      </div>
      <p aria-hidden="true" className="text-sm font-semibold">
        {t("filterGroup")}{" "}
        <span className="font-normal text-muted-foreground">{t("filterHint")}</span>
      </p>
      <div
        role="group"
        aria-label={t("filterGroup")}
        className="scroll-row -mx-4 flex gap-2 px-4 py-1.5 sm:flex-wrap"
      >
        <Choice
          label={t("original")}
          on={look.filter === null}
          onClick={() => onChange({ ...look, filter: null })}
        >
          <FilterSample name={null} />
        </Choice>
        {suggestedFirst<(typeof FILTERS)[number]>(FILTERS, suggested?.filters).map(
          ({ name, label }) => (
            <Choice
              key={name}
              label={label}
              on={look.filter === name}
              onClick={() => onChange({ ...look, filter: name })}
            >
              <FilterSample name={name} />
            </Choice>
          ),
        )}
      </div>
    </div>
  );
}
