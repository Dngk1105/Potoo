"use client";

import { useTranslations } from "next-intl";
import * as React from "react";
import type { PersonLook } from "@/core/contracts";
import { Chip, chipFeedback } from "@/core/ui";
import { ACCESSORIES, FILTERS, NO_LOOK } from "../logic/catalog";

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

type GroupProps = { label: string; hint: string; children: React.ReactNode };

function ChipGroup({ label, hint, children }: GroupProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <p aria-hidden="true" className="text-[13px] font-extrabold text-muted-foreground">
        {label} {hint}
      </p>
      <div
        role="group"
        aria-label={label}
        className="scroll-row -mx-4 flex gap-2 px-4 py-1.5 sm:flex-wrap"
      >
        {children}
      </div>
    </div>
  );
}

/** Filter (one) and accessories (any), as two rows of word chips. */
export function LookPicker({ look = NO_LOOK, onChange, suggested }: LookPickerProps) {
  const t = useTranslations("studio.effects.lookPicker");
  const toggle = (name: string) =>
    look.accessories.includes(name)
      ? look.accessories.filter((worn) => worn !== name)
      : [...look.accessories, name].slice(-5);
  const pickFilter = (event: React.MouseEvent<HTMLButtonElement>, name: string | null) => {
    if (look.filter !== name) chipFeedback(event.currentTarget, true, false);
    onChange({ ...look, filter: name });
  };
  return (
    <div data-slot="look-picker" className="flex min-w-0 flex-col gap-2">
      <ChipGroup label={t("accessoryGroup")} hint={t("accessoryHint")}>
        {suggestedFirst(ACCESSORIES, suggested?.accessories).map(({ name, label }) => {
          const worn = look.accessories.includes(name);
          return (
            <Chip
              key={name}
              data-burst="none"
              pressed={worn}
              onClick={(event) => {
                chipFeedback(event.currentTarget, !worn, true);
                onChange({ ...look, accessories: toggle(name) });
              }}
            >
              {label}
            </Chip>
          );
        })}
      </ChipGroup>
      <ChipGroup label={t("filterGroup")} hint={t("filterHint")}>
        <Chip
          data-burst="none"
          pressed={look.filter === null}
          onClick={(event) => pickFilter(event, null)}
        >
          {t("original")}
        </Chip>
        {suggestedFirst<(typeof FILTERS)[number]>(FILTERS, suggested?.filters).map(
          ({ name, label }) => (
            <Chip
              key={name}
              data-burst="none"
              pressed={look.filter === name}
              onClick={(event) => pickFilter(event, name)}
            >
              {label}
            </Chip>
          ),
        )}
      </ChipGroup>
    </div>
  );
}
