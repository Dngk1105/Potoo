"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Check, ChevronRight, Copy, LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "./button";
import { cn } from "./utils";

export interface StepBarItem {
  id: string;
  number: string;
  label: string;
}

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

type StepState = "active" | "completed" | "upcoming";

function stepState(index: number, activeIndex: number): StepState {
  if (index === activeIndex) return "active";
  return index < activeIndex ? "completed" : "upcoming";
}

const STEP_TONES: Record<StepState | "locked", string> = {
  active: "border-primary bg-primary font-semibold text-primary-foreground",
  locked:
    "cursor-not-allowed border-border bg-secondary/60 font-medium text-muted-foreground opacity-65",
  completed: "border-border bg-secondary font-medium text-foreground",
  upcoming: "border-border bg-background font-medium text-muted-foreground",
};

function StepBarBack({
  href,
  label,
  variant,
  disabled,
  onBack,
}: {
  href: string;
  label: string;
  variant: "ghost" | "destructive";
  disabled: boolean;
  onBack?: () => void;
}) {
  const BackIcon = variant === "destructive" ? LogOut : ArrowLeft;
  const className = cn("gap-1.5 px-2.5", variant === "ghost" && "text-foreground");
  const content = (
    <>
      <BackIcon className="size-4" aria-hidden="true" />
      <span>{label}</span>
    </>
  );
  return (
    <div data-slot="step-bar-back" className="shrink-0">
      {onBack ? (
        <Button
          type="button"
          variant={variant}
          size="sm"
          disabled={disabled}
          data-slot="step-bar-back-button"
          onClick={onBack}
          className={className}
        >
          {content}
        </Button>
      ) : (
        <Button asChild variant={variant} size="sm" className={className}>
          <Link href={href}>{content}</Link>
        </Button>
      )}
    </div>
  );
}

function StepBarStep({
  step,
  state,
  oneWay,
  isLast,
  onSelect,
}: {
  step: StepBarItem;
  state: StepState;
  oneWay: boolean;
  isLast: boolean;
  onSelect?: () => void;
}) {
  const isActive = state === "active";
  const isLocked = oneWay && state === "completed";
  const ariaDisabled = isLocked ? "true" : undefined;
  const tone = STEP_TONES[isLocked ? "locked" : state];
  const pillClasses = cn(
    "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md border px-3 py-2 text-sm whitespace-nowrap transition-colors sm:min-h-9 sm:px-3.5 sm:py-1.5",
    tone,
    onSelect &&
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
      {/* On a phone only the current step is spelled out, so that the row never scrolls. */}
      <span className={cn(!isActive && "sr-only sm:not-sr-only")}>{step.label}</span>
    </>
  );
  return (
    <li
      data-slot="step-bar-item"
      data-step-id={step.id}
      data-state={state}
      data-locked={isLocked ? "true" : "false"}
      aria-current={isActive ? "step" : undefined}
      className="flex shrink-0 items-center gap-1.5 sm:gap-2"
    >
      {onSelect ? (
        <button
          type="button"
          disabled={isLocked}
          aria-disabled={ariaDisabled}
          onClick={onSelect}
          className={pillClasses}
        >
          {content}
        </button>
      ) : (
        <span aria-disabled={ariaDisabled} className={pillClasses}>
          {content}
        </span>
      )}

      {isLast ? null : (
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      )}
    </li>
  );
}

function StepBarRoomCode({
  roomCode,
  label,
  copyLabel,
  copiedLabel,
  onCopy,
}: {
  roomCode: string;
  label: string;
  copyLabel: string;
  copiedLabel: string;
  onCopy?: (roomCode: string) => void | Promise<void>;
}) {
  const t = useTranslations("shell.ui.stepBar");
  const [copied, setCopied] = React.useState(false);
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = React.useCallback(async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(roomCode);
      }
    } catch {
      // Ignore clipboard permission errors so callback feedback still runs cleanly.
    }

    await onCopy?.(roomCode);
    setCopied(true);

    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 2000);
  }, [onCopy, roomCode]);

  const CopyIcon = copied ? Check : Copy;
  return (
    <div
      data-slot="step-bar-room-code"
      className="inline-flex items-center gap-2 rounded-md border border-border bg-secondary py-1 pr-1 pl-3"
    >
      <div className="flex items-center gap-1.5 text-xs">
        <span className="text-muted-foreground">{label}</span>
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
        aria-label={t("copyAria", { label: label.toLowerCase(), code: roomCode })}
        onClick={() => {
          void handleCopy();
        }}
        className="gap-1.5 px-3"
      >
        <CopyIcon className="size-3.5" aria-hidden="true" />
        <span>{copied ? copiedLabel : copyLabel}</span>
      </Button>
    </div>
  );
}

function StepBar({
  steps: stepsProp,
  currentStep,
  onStepSelect,
  oneWay = false,
  sticky = false,
  backHref = "/",
  backLabel,
  backVariant = "ghost",
  backDisabled = false,
  onBack,
  hideBack = false,
  roomCode,
  roomCodeLabel,
  copyLabel,
  copiedLabel,
  onCopyRoomCode,
  rightSlot,
  className,
}: StepBarProps) {
  const t = useTranslations("shell.ui.stepBar");
  const steps: readonly StepBarItem[] = stepsProp ?? [
    { id: "frame", number: "01", label: t("stepFrame") },
    { id: "capture", number: "02", label: t("stepCapture") },
    { id: "download", number: "03", label: t("stepDownload") },
  ];
  const activeIndex = resolveActiveStepIndex(steps, currentStep);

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
      {hideBack ? null : (
        <StepBarBack
          href={backHref}
          label={backLabel ?? t("back")}
          variant={backVariant}
          disabled={backDisabled}
          onBack={onBack}
        />
      )}

      <nav
        aria-label={t("progress")}
        data-slot="step-bar-steps"
        className="order-3 w-full overflow-x-auto md:order-none md:w-auto md:flex-1"
      >
        <ol className="flex items-center justify-start gap-1.5 sm:justify-center sm:gap-2">
          {steps.map((step, index) => (
            <StepBarStep
              key={step.id}
              step={step}
              state={stepState(index, activeIndex)}
              oneWay={oneWay}
              isLast={index === steps.length - 1}
              onSelect={onStepSelect && (() => onStepSelect(step, index + 1))}
            />
          ))}
        </ol>
      </nav>

      {roomCode || rightSlot ? (
        <div
          data-slot="step-bar-actions"
          className="ml-auto flex shrink-0 flex-wrap items-center gap-2 md:ml-0"
        >
          {roomCode ? (
            <StepBarRoomCode
              roomCode={roomCode}
              label={roomCodeLabel ?? t("roomCode")}
              copyLabel={copyLabel ?? t("copy")}
              copiedLabel={copiedLabel ?? t("copied")}
              onCopy={onCopyRoomCode}
            />
          ) : null}

          {rightSlot}
        </div>
      ) : null}
    </div>
  );
}

/** Where a room is at: lobby, a session being taken, or its strip. */
export type RoomStep = "lobby" | "capture" | "result";

export interface RoomStepBarProps {
  /** The host made the room; the others came in. */
  isHost: boolean;
  step: RoomStep;
  className?: string;
}

/** Shows the step only: every step stays reachable through the room's own links. */
function RoomStepBar({ isHost, step, className }: RoomStepBarProps) {
  const t = useTranslations("shell.ui.stepBar");
  const steps: readonly StepBarItem[] = [
    isHost
      ? { id: "create", number: "01", label: t("stepCreateRoom") }
      : { id: "join", number: "01", label: t("stepJoinRoom") },
    { id: "lobby", number: "02", label: t("stepLobby") },
    { id: "capture", number: "03", label: t("stepCapture") },
    { id: "result", number: "04", label: t("stepResult") },
  ];
  return <StepBar steps={steps} currentStep={step} hideBack sticky className={className} />;
}

export { RoomStepBar, StepBar };
