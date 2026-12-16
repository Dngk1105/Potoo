"use client";

import { RefreshCw, WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import { Button } from "./button";
import { cn } from "./utils";

export interface NetworkNavigatorLike {
  onLine?: boolean;
}

export interface NetworkWindowLike {
  addEventListener: (type: "online" | "offline", listener: () => void) => void;
  removeEventListener: (type: "online" | "offline", listener: () => void) => void;
}

// Read browser online status safely; default to true on server or unsupported runtimes.
export function readNavigatorOnline(
  nav: NetworkNavigatorLike | undefined = typeof navigator !== "undefined" ? navigator : undefined,
): boolean {
  if (!nav || typeof nav.onLine !== "boolean") {
    return true;
  }
  return nav.onLine;
}

// Subscribe to window online/offline transitions and return an unsubscribe cleanup.
export function subscribeNetworkStatus(
  onStoreChange: () => void,
  win: NetworkWindowLike | undefined = typeof window !== "undefined" ? window : undefined,
): () => void {
  if (!win) {
    return () => {};
  }
  win.addEventListener("online", onStoreChange);
  win.addEventListener("offline", onStoreChange);
  return () => {
    win.removeEventListener("online", onStoreChange);
    win.removeEventListener("offline", onStoreChange);
  };
}

function getClientNetworkSnapshot(): boolean {
  return readNavigatorOnline();
}

function getServerNetworkSnapshot(): boolean {
  return true;
}

// Reactive hook reflecting navigator.onLine via useSyncExternalStore without hydration drift.
export function useNetworkStatus(): { isOnline: boolean } {
  const isOnline = React.useSyncExternalStore(
    subscribeNetworkStatus,
    getClientNetworkSnapshot,
    getServerNetworkSnapshot,
  );
  return { isOnline };
}

// Probe origin health to avoid false offline banners when navigator.onLine is unreliable.
export async function verifyOnlineReachable(fetchImpl: typeof fetch = fetch): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    await fetchImpl("/api/health", {
      method: "HEAD",
      cache: "no-store",
      signal: controller.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export interface OfflineBannerProps extends React.ComponentProps<"div"> {
  // Force showing the banner while online (useful for /dev/ui previews and tests).
  forceVisible?: boolean;
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
}

function OfflineBanner({
  forceVisible = false,
  title,
  description,
  onRetry,
  retryLabel,
  className,
  ...props
}: OfflineBannerProps) {
  const t = useTranslations("shell.ui.offlineBanner");
  const { isOnline } = useNetworkStatus();
  const [probeOffline, setProbeOffline] = React.useState(false);

  React.useEffect(() => {
    if (forceVisible) {
      return;
    }
    let active = true;
    if (isOnline) {
      const timer = setTimeout(() => {
        if (active) setProbeOffline(false);
      }, 0);
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }
    void verifyOnlineReachable().then((reachable) => {
      if (active) setProbeOffline(!reachable);
    });
    return () => {
      active = false;
    };
  }, [forceVisible, isOnline]);

  const handleRetry = () => {
    onRetry?.();
    if (!forceVisible) {
      void verifyOnlineReachable().then((reachable) => {
        if (reachable) setProbeOffline(false);
      });
    }
  };

  const visible = forceVisible || (!isOnline && probeOffline);

  return (
    <div
      data-slot="offline-banner-region"
      aria-live="polite"
      aria-atomic="true"
      className={cn(visible ? "w-full" : undefined)}
    >
      {visible ? (
        <div
          data-slot="offline-banner"
          role="status"
          className={cn(
            "w-full border-b border-destructive/30 bg-destructive/10 text-foreground",
            className,
          )}
          {...props}
        >
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-start gap-2.5 sm:items-center">
              <span
                aria-hidden="true"
                className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-destructive/15 text-destructive sm:mt-0"
              >
                <WifiOff className="size-4" />
              </span>
              <div className="min-w-0 space-y-0.5 text-sm">
                <p className="font-display leading-snug font-semibold text-foreground">
                  {title ?? t("title")}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {description ?? t("description")}
                </p>
              </div>
            </div>

            {onRetry ? (
              <Button
                data-slot="offline-banner-retry"
                variant="mint"
                size="sm"
                onClick={handleRetry}
                className="w-full shrink-0 sm:w-auto"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                <span>{retryLabel ?? t("retry")}</span>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export { OfflineBanner };
