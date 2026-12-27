"use client";

import type * as React from "react";
import { cn } from "./utils";

export type ChipProps = Omit<React.ComponentProps<"button">, "type"> & {
  /** Pressed chips turn mint. */
  pressed: boolean;
};

/** A pill toggle with words, mint when on. */
export function Chip({ pressed, className, ...props }: ChipProps) {
  return (
    <button
      type="button"
      data-slot="chip"
      aria-pressed={pressed}
      className={cn(
        "inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-2 border-border-control bg-card px-3.5 text-[13px] font-extrabold whitespace-nowrap text-foreground shadow-[0_2px_0_var(--border-control)] outline-none focus-visible:ring-3 focus-visible:ring-mint sm:h-9",
        "hover:bg-secondary active:translate-y-0.5 active:scale-95 active:shadow-none",
        "aria-pressed:border-mint-deep aria-pressed:bg-mint aria-pressed:text-on-mint aria-pressed:shadow-[0_3px_0_var(--mint-deep)]",
        className,
      )}
      {...props}
    />
  );
}
