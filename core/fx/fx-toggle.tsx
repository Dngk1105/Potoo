"use client";

import { Sparkle, Sparkles, WandSparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, type ButtonProps } from "@/core/ui/button";
import type { FxLevel } from "./level";
import { useFx } from "./fx-provider";

const ICON: Record<FxLevel, typeof Sparkle> = {
  lite: Sparkle,
  partial: Sparkles,
  full: WandSparkles,
};

export type FxToggleProps = Omit<ButtonProps, "children" | "onClick"> & { showLabel?: boolean };

/** One button: each press goes lite, partial, full, lite. */
export function FxToggle({ showLabel = false, variant = "ghost", size, ...props }: FxToggleProps) {
  const t = useTranslations("shell.ui.fxToggle");
  const { level, cycle } = useFx();
  const Icon = ICON[level];
  const label = t("label", { level: t(level) });
  return (
    <Button
      data-slot="fx-toggle"
      data-toggle-fx=""
      data-fx={level}
      variant={variant}
      size={size ?? (showLabel ? "default" : "icon")}
      aria-label={label}
      title={label}
      onClick={cycle}
      {...props}
    >
      <Icon className="size-5" aria-hidden="true" />
      {showLabel ? <span>{label}</span> : null}
    </Button>
  );
}
