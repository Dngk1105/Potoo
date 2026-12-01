"use client";

import * as React from "react";
import {
  AlertTriangle,
  CameraOff,
  LoaderCircle,
  Monitor,
  RefreshCw,
  ShieldAlert,
  Smartphone,
} from "lucide-react";
import { Badge } from "./badge";
import { Button } from "./button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";
import { cn } from "./utils";

export type CameraPermissionErrorReason = "denied" | "not-found" | "in-use" | "unknown";

export type CameraGuidePlatform =
  "chrome-desktop" | "chrome-android" | "safari-ios" | "safari-macos";

export interface CameraErrorCopy {
  badge: string;
  title: string;
  description: string;
  tip: string;
}

export const CAMERA_ERROR_COPY: Record<CameraPermissionErrorReason, CameraErrorCopy> = {
  denied: {
    badge: "Quyền bị chặn",
    title: "Trình duyệt đang chặn quyền camera và micro",
    description:
      "Phô tô bút cần quyền truy cập camera và micro để hiển thị video trong lobby và chụp shot cùng bạn bè trong booth.",
    tip: "Mở cài đặt quyền của trang web theo hướng dẫn bên dưới, chuyển Camera và Micro sang Cho phép rồi bấm thử lại.",
  },
  "not-found": {
    badge: "Không thấy thiết bị",
    title: "Không tìm thấy camera hoặc micro",
    description:
      "Trình duyệt chưa phát hiện webcam hoặc micro đang kết nối trên thiết bị này để vào booth.",
    tip: "Kiểm tra lại dây cắm webcam, bật camera tích hợp trong cài đặt hệ điều hành, sau đó bấm thử lại.",
  },
  "in-use": {
    badge: "Thiết bị đang bận",
    title: "Camera hoặc micro đang được ứng dụng khác dùng",
    description:
      "Một ứng dụng gọi video hoặc tab trình duyệt khác đang giữ quyền điều khiển camera nên Phô tô bút chưa thể mở luồng hình.",
    tip: "Đóng Zoom, Google Meet, OBS hoặc tab đang bật camera khác rồi bấm thử lại quyền camera.",
  },
  unknown: {
    badge: "Chưa mở được camera",
    title: "Không thể khởi động camera và micro",
    description:
      "Trình duyệt gặp sự cố khi mở thiết bị media. Hãy kiểm tra quyền truy cập và kết nối HTTPS an toàn của trang.",
    tip: "Nếu bạn đang mở từ trình duyệt tích hợp trong ứng dụng nhắn tin, hãy mở liên kết bằng Chrome hoặc Safari.",
  },
};

export interface CameraGuidePlatformSpec {
  id: CameraGuidePlatform;
  label: string;
  shortLabel: string;
  device: "desktop" | "mobile";
  steps: readonly string[];
  note: string;
}

export const CAMERA_GUIDE_PLATFORMS: readonly CameraGuidePlatformSpec[] = [
  {
    id: "chrome-desktop",
    label: "Chrome (Máy tính)",
    shortLabel: "Chrome · PC",
    device: "desktop",
    steps: [
      "Nhấn vào biểu tượng cài đặt trang (thanh trượt hoặc ổ khóa) ở bên trái thanh địa chỉ Chrome.",
      "Tìm mục Camera và Micro, gạt công tắc sang Cho phép (Allow) hoặc chọn Đặt lại quyền.",
      "Đóng bảng cài đặt và bấm nút Thử lại quyền camera bên dưới (hoặc tải lại trang).",
    ],
    note: "Nếu đang dùng Windows hoặc macOS, bảo đảm quyền Camera cho Chrome cũng được bật trong cài đặt hệ thống.",
  },
  {
    id: "chrome-android",
    label: "Chrome (Android)",
    shortLabel: "Chrome · Android",
    device: "mobile",
    steps: [
      "Nhấn vào biểu tượng cài đặt trang bên trái thanh địa chỉ (hoặc mở menu ⋮ → Cài đặt → Cài đặt trang web).",
      "Chọn mục Quyền, sau đó chuyển Camera và Micro từ Bị chặn sang Cho phép.",
      "Nếu vẫn không bật được, mở Cài đặt Android → Ứng dụng → Chrome → Quyền và cấp quyền Camera, Micro.",
    ],
    note: "Tránh mở link trực tiếp trong trình duyệt nhúng của Facebook/Zalo; hãy chọn Mở bằng Chrome.",
  },
  {
    id: "safari-ios",
    label: "Safari (iPhone / iPad)",
    shortLabel: "Safari · iOS",
    device: "mobile",
    steps: [
      "Nhấn vào biểu tượng aA hoặc biểu tượng cài đặt trang trên thanh địa chỉ Safari, chọn Cài đặt trang web.",
      "Đổi cả Camera và Micro từ Từ chối sang Cho phép (Allow), sau đó nhấn Xong.",
      "Nếu Safari vẫn không hỏi quyền, mở Cài đặt iOS → Ứng dụng → Safari → Camera & Micro và chọn Hỏi hoặc Cho phép.",
    ],
    note: "Trên iOS, chỉ kết nối HTTPS mới cho phép trình duyệt mở camera và micro.",
  },
  {
    id: "safari-macos",
    label: "Safari (macOS)",
    shortLabel: "Safari · macOS",
    device: "desktop",
    steps: [
      "Trên thanh menu góc trên bên trái, chọn Safari → Cài đặt cho trang web này… (hoặc Cài đặt → Trang web).",
      "Tại dòng Camera và Micro, đổi trạng thái của trang Phô tô bút thành Cho phép.",
      "Mở Cài đặt hệ thống macOS → Quyền riêng tư & Bảo mật → Camera và Micro để kiểm tra Safari đã được cấp quyền.",
    ],
    note: "Sau khi đổi quyền trong Cài đặt hệ thống macOS, bạn có thể cần tải lại trang Safari để áp dụng.",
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
  onRetry?: () => void | Promise<void>;
  isRetrying?: boolean;
  retryLabel?: string;
  secondaryAction?: React.ReactNode;
  defaultPlatform?: CameraGuidePlatform;
  title?: string;
  description?: string;
}

function ErrorReasonIcon({ reason }: { reason: CameraPermissionErrorReason }) {
  switch (reason) {
    case "denied":
      return <ShieldAlert className="size-5" aria-hidden="true" />;
    case "not-found":
      return <CameraOff className="size-5" aria-hidden="true" />;
    case "in-use":
    case "unknown":
    default:
      return <AlertTriangle className="size-5" aria-hidden="true" />;
  }
}

function CameraPermissionGuide({
  errorReason = "denied",
  onRetry,
  isRetrying = false,
  retryLabel = "Thử lại quyền camera",
  secondaryAction,
  defaultPlatform = "chrome-desktop",
  title,
  description,
  className,
  ...props
}: CameraPermissionGuideProps) {
  const [internalRetrying, setInternalRetrying] = React.useState(false);
  const copy = CAMERA_ERROR_COPY[errorReason];
  const busy = isRetrying || internalRetrying;

  const handleRetry = React.useCallback(async () => {
    if (!onRetry || busy) {
      return;
    }
    setInternalRetrying(true);
    try {
      await onRetry();
    } finally {
      setInternalRetrying(false);
    }
  }, [busy, onRetry]);

  return (
    <Card
      data-slot="camera-permission-guide"
      data-error-reason={errorReason}
      variant="elevated"
      className={cn("w-full border-border", className)}
      {...props}
    >
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-start gap-3">
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex size-11 shrink-0 items-center justify-center rounded-xl border",
              errorReason === "denied"
                ? "border-destructive/30 bg-destructive/10 text-destructive"
                : "border-border bg-secondary text-secondary-foreground",
            )}
          >
            <ErrorReasonIcon reason={errorReason} />
          </span>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={errorReason === "denied" ? "destructive" : "secondary"}>
                {copy.badge}
              </Badge>
              <Badge variant="outline">Camera &amp; Micro</Badge>
            </div>
            <CardTitle className="text-lg sm:text-xl">{title ?? copy.title}</CardTitle>
            <CardDescription className="leading-relaxed">
              {description ?? copy.description}
            </CardDescription>
          </div>
        </div>

        <div
          role="note"
          className="rounded-lg border border-border bg-muted/60 px-3.5 py-2.5 text-xs leading-relaxed text-foreground sm:text-sm"
        >
          {copy.tip}
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Hướng dẫn mở khóa theo trình duyệt
        </p>

        <Tabs defaultValue={defaultPlatform} className="w-full">
          <TabsList className="grid w-full grid-cols-2 sm:flex sm:w-fit sm:flex-wrap">
            {CAMERA_GUIDE_PLATFORMS.map((platform) => (
              <TabsTrigger
                key={platform.id}
                value={platform.id}
                data-slot={`camera-guide-tab-${platform.id}`}
                className="w-full justify-center text-xs sm:w-auto sm:text-sm"
              >
                {platform.device === "mobile" ? (
                  <Smartphone className="size-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Monitor className="size-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{platform.shortLabel}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          {CAMERA_GUIDE_PLATFORMS.map((platform) => (
            <TabsContent key={platform.id} value={platform.id}>
              <div
                data-slot={`camera-guide-panel-${platform.id}`}
                className="space-y-3 rounded-xl border border-border bg-muted/40 p-4"
              >
                <p className="font-display text-sm font-semibold text-foreground">
                  {platform.label}
                </p>

                <ol className="space-y-2.5 text-sm leading-relaxed text-foreground">
                  {platform.steps.map((step, index) => (
                    <li key={step} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary font-display text-xs font-semibold text-secondary-foreground"
                      >
                        {index + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>

                <p className="border-t border-border pt-2.5 text-xs leading-relaxed text-muted-foreground">
                  {platform.note}
                </p>
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>

      {onRetry || secondaryAction ? (
        <CardFooter className="flex flex-wrap items-center gap-2.5">
          {onRetry ? (
            <Button
              data-slot="camera-permission-retry"
              variant="pill"
              disabled={busy}
              onClick={() => {
                void handleRetry();
              }}
              className="w-full sm:w-auto"
            >
              {busy ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="size-4" aria-hidden="true" />
              )}
              <span>{busy ? "Đang kiểm tra quyền…" : retryLabel}</span>
            </Button>
          ) : null}

          {secondaryAction}
        </CardFooter>
      ) : null}
    </Card>
  );
}

export { CameraPermissionGuide };
