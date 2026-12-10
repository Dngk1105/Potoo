"use client";

import * as React from "react";
import { LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "./button";
import { cn } from "./utils";

export type CameraPermissionErrorReason = "denied" | "not-found" | "in-use" | "unknown";

export type CameraGuidePlatform =
  "chrome-desktop" | "chrome-android" | "safari-ios" | "safari-macos";

export const CAMERA_ERROR_COPY: Record<CameraPermissionErrorReason, { tip: string }> = {
  denied: {
    tip: "Mở cài đặt quyền của trang theo các bước dưới đây, đổi Camera và Micro sang Cho phép rồi bấm Thử lại.",
  },
  "not-found": {
    tip: "Cắm lại webcam hoặc tai nghe, hoặc bật thiết bị có sẵn trong cài đặt của máy rồi bấm Thử lại.",
  },
  "in-use": {
    tip: "Đóng Zoom, Google Meet, OBS hoặc tab khác đang dùng thiết bị này rồi bấm Thử lại.",
  },
  unknown: {
    tip: "Kiểm tra quyền của trang rồi bấm Thử lại. Nếu mở từ Zalo hay Messenger, hãy mở link bằng Chrome hoặc Safari.",
  },
};

export interface CameraGuidePlatformSpec {
  id: CameraGuidePlatform;
  label: string;
  steps: readonly string[];
}

export const CAMERA_GUIDE_PLATFORMS: readonly CameraGuidePlatformSpec[] = [
  {
    id: "chrome-desktop",
    label: "Chrome (Máy tính)",
    steps: [
      "Nhấn vào biểu tượng cài đặt trang (thanh trượt hoặc ổ khóa) ở bên trái thanh địa chỉ Chrome.",
      "Tìm mục Camera và Micro, gạt công tắc sang Cho phép (Allow) hoặc chọn Đặt lại quyền.",
      "Đóng bảng cài đặt và bấm Thử lại ở dưới (hoặc tải lại trang).",
    ],
  },
  {
    id: "chrome-android",
    label: "Chrome (Android)",
    steps: [
      "Nhấn vào biểu tượng cài đặt trang bên trái thanh địa chỉ (hoặc mở menu ⋮ → Cài đặt → Cài đặt trang web).",
      "Chọn mục Quyền, sau đó chuyển Camera và Micro từ Bị chặn sang Cho phép.",
      "Nếu vẫn không bật được, mở Cài đặt Android → Ứng dụng → Chrome → Quyền và cấp quyền Camera, Micro.",
    ],
  },
  {
    id: "safari-ios",
    label: "Safari (iPhone / iPad)",
    steps: [
      "Nhấn vào biểu tượng aA hoặc biểu tượng cài đặt trang trên thanh địa chỉ Safari, chọn Cài đặt trang web.",
      "Đổi cả Camera và Micro từ Từ chối sang Cho phép (Allow), sau đó nhấn Xong.",
      "Nếu Safari vẫn không hỏi quyền, mở Cài đặt iOS → Ứng dụng → Safari → Camera & Micro và chọn Hỏi hoặc Cho phép.",
    ],
  },
  {
    id: "safari-macos",
    label: "Safari (macOS)",
    steps: [
      "Trên thanh menu góc trên bên trái, chọn Safari → Cài đặt cho trang web này… (hoặc Cài đặt → Trang web).",
      "Tại dòng Camera và Micro, đổi trạng thái của trang Phô tô bút thành Cho phép.",
      "Mở Cài đặt hệ thống macOS → Quyền riêng tư & Bảo mật → Camera và Micro để kiểm tra Safari đã được cấp quyền.",
    ],
  },
];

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
  retryLabel = "Thử lại",
  secondaryAction,
  platform,
  className,
  ...props
}: CameraPermissionGuideProps) {
  const detected = usePlatform();
  const current = platform ?? detected;
  const first = CAMERA_GUIDE_PLATFORMS.find(({ id }) => id === current)!;
  return (
    <div
      data-slot="camera-permission-guide"
      data-error-reason={errorReason}
      className={cn("flex flex-col gap-4", className)}
      {...props}
    >
      <p role="note" className="text-sm leading-relaxed">
        {CAMERA_ERROR_COPY[errorReason].tip}
      </p>
      {errorReason === "denied" ? (
        <>
          <PlatformSteps platform={first} />
          <details className="text-sm">
            <summary className="flex min-h-11 cursor-pointer items-center font-medium text-primary">
              Máy hoặc trình duyệt khác
            </summary>
            <div className="flex flex-col gap-4 pt-2">
              {CAMERA_GUIDE_PLATFORMS.filter((one) => one !== first).map((one) => (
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
              {isRetrying ? "Đang mở…" : retryLabel}
            </Button>
          ) : null}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}

export { CameraPermissionGuide };
