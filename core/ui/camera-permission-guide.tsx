"use client";

import { LoaderCircle, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import { Button } from "./button";
import { cn } from "./utils";

export type CameraPermissionErrorReason = "denied" | "not-found" | "in-use" | "unknown";

export type CameraGuidePlatform =
  "chrome-desktop" | "chrome-android" | "safari-ios" | "safari-macos";

export interface CameraGuidePlatformSpec {
  id: CameraGuidePlatform;
  label: string;
  steps: readonly string[];
}

// Map common getUserMedia DOMException names into a normalized errorReason.
export function mapMediaErrorToReason(error: unknown): CameraPermissionErrorReason {
  if (!error || typeof error !== "object") {
    return "unknown";
  }

  const name = "name" in error && typeof error.name === "string" ? error.name : "";

  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
    case "SecurityError":
      return "denied";
    case "NotFoundError":
    case "DevicesNotFoundError":
    case "OverconstrainedError":
      return "not-found";
    case "NotReadableError":
    case "TrackStartError":
    case "AbortError":
      return "in-use";
    default:
      return "unknown";
  }
}

// Detect the most relevant browser platform tab from a User-Agent string.
export function detectCameraGuidePlatform(userAgent?: string | null): CameraGuidePlatform {
  const ua = (userAgent ?? "").toLowerCase();
  if (!ua) {
    return "chrome-desktop";
  }

  const isIOS = /iphone|ipad|ipod/.test(ua);
  const isAndroid = /android/.test(ua);
  const isMac = /macintosh|mac os x/.test(ua) && !isIOS;
  const isChromeLike = /chrome|crios|chromium|edg/.test(ua);
  const isSafari = /safari/.test(ua) && !isChromeLike;

  if (isIOS) {
    return "safari-ios";
  }
  if (isAndroid) {
    return "chrome-android";
  }
  if (isMac && isSafari) {
    return "safari-macos";
  }
  return "chrome-desktop";
}

export interface CameraPermissionGuideProps extends React.ComponentProps<"div"> {
  errorReason?: CameraPermissionErrorReason;
  onRetry?: () => void;
  isRetrying?: boolean;
  retryLabel?: string;
  secondaryAction?: React.ReactNode;
  /** Which steps to show first; without it, those of the browser in use. */
  platform?: CameraGuidePlatform;
}

const neverChanges = () => () => {};

function usePlatform(): CameraGuidePlatform {
  return React.useSyncExternalStore(
    neverChanges,
    () => detectCameraGuidePlatform(navigator.userAgent),
    () => "chrome-desktop",
  );
}

function PlatformSteps({ platform }: { platform: CameraGuidePlatformSpec }) {
  return (
    <div data-slot={`camera-guide-panel-${platform.id}`}>
      <p className="text-sm font-semibold">{platform.label}</p>
      <ol className="mt-1.5 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed marker:font-semibold">
        {platform.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </div>
  );
}

/** What to do about a camera or mic that did not open. The way to try again stays in view. */
function CameraPermissionGuide({
  errorReason = "denied",
  onRetry,
  isRetrying = false,
  retryLabel,
  secondaryAction,
  platform,
  className,
  ...props
}: CameraPermissionGuideProps) {
  const t = useTranslations("shell.ui.cameraPermissionGuide");
  const detected = usePlatform();
  const current = platform ?? detected;
  // Copy is built from the translations; the exported constants are kept for tests only.
  const errorCopy: Record<CameraPermissionErrorReason, { tip: string }> = {
    denied: { tip: t("tipDenied") },
    "not-found": { tip: t("tipNotFound") },
    "in-use": { tip: t("tipInUse") },
    unknown: { tip: t("tipUnknown") },
  };
  const platforms: readonly CameraGuidePlatformSpec[] = [
    {
      id: "chrome-desktop",
      label: t("chromeDesktopLabel"),
      steps: [t("chromeDesktopStep1"), t("chromeDesktopStep2"), t("chromeDesktopStep3")],
    },
    {
      id: "chrome-android",
      label: t("chromeAndroidLabel"),
      steps: [t("chromeAndroidStep1"), t("chromeAndroidStep2"), t("chromeAndroidStep3")],
    },
    {
      id: "safari-ios",
      label: t("safariIosLabel"),
      steps: [t("safariIosStep1"), t("safariIosStep2"), t("safariIosStep3")],
    },
    {
      id: "safari-macos",
      label: t("safariMacosLabel"),
      steps: [t("safariMacosStep1"), t("safariMacosStep2"), t("safariMacosStep3")],
    },
  ];
  const first = platforms.find(({ id }) => id === current)!;
  return (
    <div
      data-slot="camera-permission-guide"
      data-error-reason={errorReason}
      className={cn("flex flex-col gap-4", className)}
      {...props}
    >
      <p role="note" className="text-sm leading-relaxed">
        {errorCopy[errorReason].tip}
      </p>
      {errorReason === "denied" ? (
        <>
          <PlatformSteps platform={first} />
          <details className="text-sm">
            <summary className="flex min-h-11 cursor-pointer items-center font-medium text-primary">
              {t("otherPlatforms")}
            </summary>
            <div className="flex flex-col gap-4 pt-2">
              {platforms
                .filter((one) => one !== first)
                .map((one) => (
                  <PlatformSteps key={one.id} platform={one} />
                ))}
            </div>
          </details>
        </>
      ) : null}
      {onRetry || secondaryAction ? (
        <div className="sticky bottom-0 flex gap-2 bg-card pt-2 pb-6">
          {onRetry ? (
            <Button
              type="button"
              size="lg"
              variant="mint"
              data-slot="camera-permission-retry"
              disabled={isRetrying}
              onClick={onRetry}
              className="flex-1"
            >
              {isRetrying ? (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw aria-hidden="true" />
              )}
              {isRetrying ? t("opening") : (retryLabel ?? t("retry"))}
            </Button>
          ) : null}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}

export { CameraPermissionGuide };
