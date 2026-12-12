"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "./utils";

const MAX_VISIBLE_TOASTS = 5;

const toastVariants = cva(
  "pointer-events-auto relative flex w-full items-start gap-3 rounded-xl border p-4 shadow-md transition-all",
  {
    variants: {
      variant: {
        default: "border-toast bg-toast text-toast-ink",
        accent: "border-border bg-accent text-accent-foreground",
        destructive: "border-destructive/30 bg-destructive text-destructive-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

// Secondary text and the close icon follow the toast's own surface.
const TOAST_DESCRIPTION = {
  default: "text-toast-ink/85",
  accent: "text-muted-foreground",
  destructive: "text-destructive-foreground/90",
} as const;

const TOAST_CLOSE = {
  default: "text-toast-ink hover:bg-toast-ink/15",
  accent: "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
  destructive:
    "text-destructive-foreground/80 hover:bg-destructive-foreground/15 hover:text-destructive-foreground",
} as const;

export type ToastVariant = NonNullable<VariantProps<typeof toastVariants>["variant"]>;

/** Something that went wrong takes longer to read. */
const DURATION_MS: Record<ToastVariant, number> = {
  default: 4000,
  accent: 4000,
  destructive: 8000,
};

export interface ToastInput {
  id?: string;
  title: string;
  description?: string;
  variant?: ToastVariant;
  // Pass 0 to keep the toast open until manually dismissed.
  duration?: number;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  duration: number;
}

type Listener = () => void;

let toastSequence = 0;
let toastsState: ToastItem[] = [];
const listeners = new Set<Listener>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function scheduleDismiss(id: string, duration: number) {
  const existing = timers.get(id);
  if (existing) {
    clearTimeout(existing);
    timers.delete(id);
  }
  if (duration > 0) {
    const timer = setTimeout(() => {
      dismissToast(id);
    }, duration);
    timers.set(id, timer);
  }
}

export function toast(input: ToastInput): string {
  const id = input.id ?? `toast-${++toastSequence}`;
  const item: ToastItem = {
    id,
    title: input.title,
    description: input.description,
    variant: input.variant ?? "default",
    duration: input.duration ?? DURATION_MS[input.variant ?? "default"],
  };

  // Replace existing toast with the same id or prepend and cap the queue.
  const withoutDuplicate = toastsState.filter((entry) => entry.id !== id);
  const next = [item, ...withoutDuplicate];
  const evicted = next.slice(MAX_VISIBLE_TOASTS);
  for (const dropped of evicted) {
    const timer = timers.get(dropped.id);
    if (timer) {
      clearTimeout(timer);
      timers.delete(dropped.id);
    }
  }

  toastsState = next.slice(0, MAX_VISIBLE_TOASTS);
  scheduleDismiss(id, item.duration);
  emitChange();
  return id;
}

export function dismissToast(id: string): void {
  const timer = timers.get(id);
  if (timer) {
    clearTimeout(timer);
    timers.delete(id);
  }
  const next = toastsState.filter((entry) => entry.id !== id);
  if (next.length === toastsState.length) {
    return;
  }
  toastsState = next;
  emitChange();
}

export function clearToasts(): void {
  for (const timer of timers.values()) {
    clearTimeout(timer);
  }
  timers.clear();
  if (toastsState.length === 0) {
    return;
  }
  toastsState = [];
  emitChange();
}

function subscribeToasts(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getToastsSnapshot(): ToastItem[] {
  return toastsState;
}

const EMPTY_TOASTS: ToastItem[] = [];

function getServerToastsSnapshot(): ToastItem[] {
  return EMPTY_TOASTS;
}

export interface ToastContextValue {
  toasts: ToastItem[];
  toast: typeof toast;
  dismiss: typeof dismissToast;
  clear: typeof clearToasts;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

function ToastProvider({ children }: { children: React.ReactNode }) {
  const toasts = React.useSyncExternalStore(
    subscribeToasts,
    getToastsSnapshot,
    getServerToastsSnapshot,
  );

  const value = React.useMemo<ToastContextValue>(
    () => ({
      toasts,
      toast,
      dismiss: dismissToast,
      clear: clearToasts,
    }),
    [toasts],
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

function useToast(): ToastContextValue {
  const context = React.useContext(ToastContext);
  const storeToasts = React.useSyncExternalStore(
    subscribeToasts,
    getToastsSnapshot,
    getServerToastsSnapshot,
  );

  if (context) {
    return context;
  }

  return {
    toasts: storeToasts,
    toast,
    dismiss: dismissToast,
    clear: clearToasts,
  };
}

export type ToastProps = React.ComponentProps<"div"> &
  VariantProps<typeof toastVariants> & {
    title: string;
    description?: string;
    onDismiss?: () => void;
  };

function Toast({
  className,
  variant = "default",
  title,
  description,
  onDismiss,
  ...props
}: ToastProps) {
  const t = useTranslations("shell.ui.toast");
  const tone: ToastVariant = variant ?? "default";
  return (
    <div
      data-slot="toast"
      data-variant={variant}
      role={variant === "destructive" ? "alert" : "status"}
      className={cn(toastVariants({ variant }), className)}
      {...props}
    >
      <div className="min-w-0 flex-1 space-y-1">
        <p data-slot="toast-title" className="font-display text-sm leading-snug font-semibold">
          {title}
        </p>
        {description ? (
          <p
            data-slot="toast-description"
            className={cn("text-sm leading-snug", TOAST_DESCRIPTION[tone])}
          >
            {description}
          </p>
        ) : null}
      </div>
      {onDismiss ? (
        <button
          type="button"
          data-slot="toast-close"
          aria-label={t("close")}
          onClick={onDismiss}
          className={cn(
            "-my-1 -mr-1 inline-flex size-11 shrink-0 items-center justify-center rounded-lg transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-8",
            TOAST_CLOSE[tone],
          )}
        >
          <X className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

function ToastViewport({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="toast-viewport"
      aria-live="polite"
      aria-atomic="false"
      className={cn(
        "pointer-events-none fixed inset-x-0 top-0 z-50 mx-auto flex max-h-screen w-full flex-col gap-2 p-4 sm:max-w-sm",
        className,
      )}
      {...props}
    />
  );
}

function Toaster() {
  const { toasts, dismiss } = useToast();

  // Always there, so that a screen reader knows of it before the first message.
  return (
    <ToastViewport>
      {toasts.map((item) => (
        <Toast
          key={item.id}
          title={item.title}
          description={item.description}
          variant={item.variant}
          onDismiss={() => dismiss(item.id)}
          onPointerEnter={() => scheduleDismiss(item.id, 0)}
          onPointerLeave={() => scheduleDismiss(item.id, item.duration)}
        />
      ))}
    </ToastViewport>
  );
}

export { Toast, Toaster, ToastProvider, ToastViewport, toastVariants, useToast };
