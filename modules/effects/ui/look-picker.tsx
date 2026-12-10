"use client";

import type { PersonLook } from "@/core/contracts";
import { Button } from "@/core/ui";
import { ACCESSORIES, FILTERS, NO_LOOK } from "../logic/catalog";

type ChoiceProps = { label: string; on: boolean; onClick: () => void };

function Choice({ label, on, onClick }: ChoiceProps) {
  return (
    <Button
      type="button"
      size="sm"
      variant={on ? "default" : "outline"}
      aria-pressed={on}
      onClick={onClick}
    >
      {label}
    </Button>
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
  const toggle = (name: string) =>
    look.accessories.includes(name)
      ? look.accessories.filter((worn) => worn !== name)
      : [...look.accessories, name].slice(-5);
  return (
    <div data-slot="look-picker" className="flex flex-col gap-2">
      <div role="group" aria-label="Filter" className="flex flex-wrap gap-1.5">
        <Choice
          label="Gốc"
          on={look.filter === null}
          onClick={() => onChange({ ...look, filter: null })}
        />
        {suggestedFirst<(typeof FILTERS)[number]>(FILTERS, suggested?.filters).map(
          ({ name, label }) => (
            <Choice
              key={name}
              label={label}
              on={look.filter === name}
              onClick={() => onChange({ ...look, filter: name })}
            />
          ),
        )}
      </div>
      <div role="group" aria-label="Accessory" className="flex flex-wrap gap-1.5">
        {suggestedFirst(ACCESSORIES, suggested?.accessories).map(({ name, label }) => (
          <Choice
            key={name}
            label={label}
            on={look.accessories.includes(name)}
            onClick={() => onChange({ ...look, accessories: toggle(name) })}
          />
        ))}
      </div>
    </div>
  );
}
