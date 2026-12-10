"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Check, ChevronRight, Copy, LogOut } from "lucide-react";
import { Button } from "./button";
import { cn } from "./utils";

export interface StepBarItem {
  id: string;
  number: string;
  label: string;
}

export const DEFAULT_STEP_BAR_ITEMS: readonly StepBarItem[] = [
  { id: "frame", number: "01", label: "Chọn khung ảnh" },
  { id: "capture", number: "02", label: "Chụp ảnh" },
  { id: "download", number: "03", label: "Tải về máy" },
];

export function resolveActiveStepIndex(
  steps: readonly StepBarItem[],
  currentStep: number | string,
): number {
  if (steps.length === 0) {
    return -1;
  }

  if (typeof currentStep === "number") {
    if (!Number.isFinite(currentStep)) {
      return 0;
    }
    const zeroBased = Math.trunc(currentStep) - 1;
    return Math.min(Math.max(zeroBased, 0), steps.length - 1);
  }

  const normalized = currentStep.trim();
  const byId = steps.findIndex((step) => step.id === normalized || step.number === normalized);
  return byId >= 0 ? byId : 0;
}

export interface StepBarProps {
  steps?: readonly StepBarItem[];
  // Accepts either a 1-based step number (1, 2, 3) or a step id ("config", "lobby", "capture", "result").
  currentStep: number | string;
  onStepSelect?: (step: StepBarItem, stepNumber: number) => void;
  /** When true, completed steps (< currentStep) are permanently disabled and cannot be navigated back to. */
  oneWay?: boolean;
  /** Pin the StepBar cleanly to the top of the viewport (used when AppShell header is hidden). */
  sticky?: boolean;
  backHref?: string;
  backLabel?: string;
  backVariant?: "ghost" | "destructive";
  backDisabled?: boolean;
  onBack?: () => void;
  hideBack?: boolean;
  roomCode?: string | null;
  roomCodeLabel?: string;
  copyLabel?: string;
  copiedLabel?: string;
  onCopyRoomCode?: (roomCode: string) => void | Promise<void>;
  // Extra custom slot rendered beside the room code badge on the right side.
  rightSlot?: React.ReactNode;
  className?: string;
}

function StepBar({
  steps = DEFAULT_STEP_BAR_ITEMS,
  currentStep,
  onStepSelect,
  oneWay = false,
  sticky = false,
  backHref = "/",
  backLabel = "Trang chủ",
  backVariant = "ghost",
  backDisabled = false,
  onBack,
  hideBack = false,
  roomCode,
  roomCodeLabel = "Mã phòng",
  copyLabel = "Copy",
  copiedLabel = "Đã copy",
  onCopyRoomCode,
  rightSlot,
  className,
}: StepBarProps) {
  const [copied, setCopied] = React.useState(false);
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeIndex = resolveActiveStepIndex(steps, currentStep);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = React.useCallback(async () => {
    if (!roomCode) {
      return;
    }

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(roomCode);
      }
    } catch {
      // Ignore clipboard permission errors so callback feedback still runs cleanly.
    }

    await onCopyRoomCode?.(roomCode);
    setCopied(true);

    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 2000);
  }, [onCopyRoomCode, roomCode]);

  const BackIcon = backVariant === "destructive" ? LogOut : ArrowLeft;

  return (
    <div
      data-slot="step-bar"
      data-one-way={oneWay ? "true" : "false"}
      className={cn(
        "flex w-full flex-wrap items-center justify-between gap-2.5 rounded-lg border border-border bg-card px-3 py-2 text-card-foreground sm:gap-3 sm:px-4 sm:py-2.5",
        sticky &&
          "sticky top-0 z-40 rounded-none border-x-0 border-t-0 bg-background/95 backdrop-blur-xs",
        className,
      )}
    >
      {!hideBack ? (
        <div data-slot="step-bar-back" className="shrink-0">
          {onBack ? (
            <Button
              type="button"
              variant={backVariant === "destructive" ? "destructive" : "ghost"}
              size="sm"
              disabled={backDisabled}
              data-slot="step-bar-back-button"
              onClick={onBack}
              className={cn("gap-1.5 px-2.5", backVariant === "ghost" && "text-foreground")}
            >
              <BackIcon className="size-4" aria-hidden="true" />
              <span>{backLabel}</span>
            </Button>
          ) : (
            <Button
              asChild
              variant={backVariant === "destructive" ? "destructive" : "ghost"}
              size="sm"
              className={cn("gap-1.5 px-2.5", backVariant === "ghost" && "text-foreground")}
            >
              <Link href={backHref}>
                <BackIcon className="size-4" aria-hidden="true" />
                <span>{backLabel}</span>
              </Link>
            </Button>
          )}
        </div>
      ) : null}

      <nav
        aria-label="Tiến trình chụp ảnh"
        data-slot="step-bar-steps"
        className="order-3 w-full overflow-x-auto md:order-none md:w-auto md:flex-1"
      >
        <ol className="flex items-center justify-start gap-1.5 sm:justify-center sm:gap-2">
          {steps.map((step, index) => {
            const isActive = index === activeIndex;
            const isCompleted = index < activeIndex;
            const isLocked = oneWay && isCompleted;
            const state = isActive ? "active" : isCompleted ? "completed" : "upcoming";

            const pillClasses = cn(
              "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md border px-3 py-2 text-sm whitespace-nowrap transition-colors sm:min-h-9 sm:px-3.5 sm:py-1.5",
              isActive
                ? "border-primary bg-primary font-semibold text-primary-foreground"
                : isLocked
                  ? "cursor-not-allowed border-border bg-secondary/60 font-medium text-muted-foreground opacity-65"
                  : isCompleted
                    ? "border-border bg-secondary font-medium text-foreground"
                    : "border-border bg-background font-medium text-muted-foreground",
              onStepSelect &&
                !isLocked &&
                "cursor-pointer outline-none hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            );

            const content = (
              <>
                <span
                  data-slot="step-bar-number"
                  className={cn(
                    "inline-flex items-center justify-center font-display text-xs font-bold tracking-wider",
                    isActive ? "text-primary-foreground" : "text-muted-foreground",
                  )}
                >
                  {isLocked ? <Check className="size-3.5" aria-hidden="true" /> : step.number}
                </span>
                <span>{step.label}</span>
              </>
            );

            return (
              <li
                key={step.id}
                data-slot="step-bar-item"
                data-step-id={step.id}
                data-state={state}
                data-locked={isLocked ? "true" : "false"}
                aria-current={isActive ? "step" : undefined}
                className="flex shrink-0 items-center gap-1.5 sm:gap-2"
              >
                {onStepSelect ? (
                  <button
                    type="button"
                    disabled={isLocked}
                    aria-disabled={isLocked ? "true" : undefined}
                    onClick={() => {
                      if (isLocked) return;
                      onStepSelect(step, index + 1);
                    }}
                    className={pillClasses}
                  >
                    {content}
                  </button>
                ) : (
                  <span aria-disabled={isLocked ? "true" : undefined} className={pillClasses}>
                    {content}
                  </span>
                )}

                {index < steps.length - 1 ? (
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
      </nav>

      {roomCode || rightSlot ? (
        <div
          data-slot="step-bar-actions"
          className="ml-auto flex shrink-0 flex-wrap items-center gap-2 md:ml-0"
        >
          {roomCode ? (
            <div
              data-slot="step-bar-room-code"
              className="inline-flex items-center gap-2 rounded-md border border-border bg-secondary py-1 pr-1 pl-3"
            >
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-muted-foreground">{roomCodeLabel}</span>
                <span
                  data-slot="step-bar-room-code-value"
                  className="font-mono text-sm font-semibold tracking-wider text-foreground"
                >
                  {roomCode}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-slot="step-bar-copy-button"
                aria-label={`Sao chép ${roomCodeLabel.toLowerCase()} ${roomCode}`}
                onClick={() => {
                  void handleCopy();
                }}
                className="gap-1.5 px-3"
              >
                {copied ? (
                  <Check className="size-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="size-3.5" aria-hidden="true" />
                )}
                <span>{copied ? copiedLabel : copyLabel}</span>
              </Button>
            </div>
          ) : null}

          {rightSlot}
        </div>
      ) : null}
    </div>
  );
}

export { StepBar };
