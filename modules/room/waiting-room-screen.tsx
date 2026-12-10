"use client";

import * as React from "react";
import {
  Camera,
  CameraOff,
  Clock,
  Loader2,
  LogOut,
  Mic,
  MicOff,
  Monitor,
  SwitchCamera,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  cn,
  type CameraPermissionErrorReason,
} from "@/core/ui";
import { CameraPermissionDialog } from "./camera-permission-dialog";
import type { CameraFacingMode } from "./types";

export interface WaitingRoomScreenProps {
  roomCode: string;
  currentIdentity: string;
  hostIdentity: string | null;
  onLeaveRoom: () => void;
  isLeaving?: boolean;
  cameraActive?: boolean;
  cameraLoading?: boolean;
  isVirtualCamera?: boolean;
  cameraFacingMode?: CameraFacingMode;
  cameraErrorReason?: CameraPermissionErrorReason | null;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  onToggleCamera?: () => void;
  onSwitchCamera?: () => void;
  onStartVirtualCamera?: () => void;
  onRetryCamera?: () => void;
  onDismissCameraError?: () => void;
  micEnabled?: boolean;
  onToggleMic?: () => void;
}

/**
 * Teams/Zoom-style waiting room shown to members after joining via `/api/rooms/join`
 * until the host clicks Accept. Lets the member test local camera preview, toggle
 * camera/mic, and switch front/rear camera (`user` | `environment`) while waiting.
 */
export function WaitingRoomScreen({
  roomCode,
  currentIdentity,
  hostIdentity,
  onLeaveRoom,
  isLeaving = false,
  cameraActive = false,
  cameraLoading = false,
  isVirtualCamera = false,
  cameraFacingMode = "user",
  cameraErrorReason = null,
  videoRef,
  onToggleCamera,
  onSwitchCamera,
  onStartVirtualCamera,
  onRetryCamera,
  onDismissCameraError,
  micEnabled = true,
  onToggleMic,
}: WaitingRoomScreenProps) {
  const facingLabel = cameraFacingMode === "environment" ? "Cam sau" : "Cam trước";

  return (
    <section
      data-slot="room-waiting-screen"
      data-facing-mode={cameraFacingMode}
      data-camera-error-dialog={cameraErrorReason ? "open" : "closed"}
      className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 items-center gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:py-10"
    >
      {/* Left column: Teams/Zoom local video preview + media controls */}
      <Card data-slot="waiting-media-card" className="lg:col-span-7">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg">Kiểm tra thiết bị trước khi vào Lobby</CardTitle>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" data-slot="waiting-facing-mode-badge">
                {facingLabel}
              </Badge>
              {cameraActive && isVirtualCamera ? (
                <Badge variant="secondary" data-slot="waiting-virtual-camera-badge">
                  Test cam
                </Badge>
              ) : null}
            </div>
          </div>
          <CardDescription>
            Hình ảnh chỉ hiển thị xem trước trên máy bạn cho tới khi host duyệt bạn vào Lobby.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div
            data-slot="waiting-video-viewport"
            className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-muted"
          >
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              data-slot="waiting-local-video"
              className={cn(
                "h-full w-full object-cover",
                cameraFacingMode === "user" && !isVirtualCamera && "-scale-x-100",
                !cameraActive && "hidden",
              )}
            />

            {!cameraActive ? (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-muted-foreground">
                <CameraOff className="size-8 opacity-60" aria-hidden="true" />
                <p className="font-display text-sm font-semibold text-foreground">
                  Camera đang tắt
                </p>
                <p className="max-w-xs text-xs">
                  Bấm <strong>Bật camera</strong> để kiểm tra góc quay và ánh sáng ngay trong Phòng
                  chờ.
                </p>
              </div>
            ) : null}
          </div>

          {/* Media control bar: Camera toggle, Mic toggle, Switch front/rear camera */}
          <div
            data-slot="waiting-media-controls"
            className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start"
          >
            <Button
              type="button"
              variant={cameraActive ? "secondary" : "default"}
              disabled={cameraLoading || !onToggleCamera}
              data-slot="waiting-camera-toggle"
              onClick={onToggleCamera}
            >
              {cameraActive ? (
                <>
                  <Camera className="size-4" aria-hidden="true" />
                  <span>{isVirtualCamera ? "Tắt cam giả lập" : "Tắt camera"}</span>
                </>
              ) : (
                <>
                  <CameraOff className="size-4" aria-hidden="true" />
                  <span>{cameraLoading ? "Đang mở camera…" : "Bật camera"}</span>
                </>
              )}
            </Button>

            <Button
              type="button"
              variant={micEnabled ? "secondary" : "outline"}
              aria-pressed={micEnabled}
              disabled={!onToggleMic}
              data-slot="waiting-mic-toggle"
              onClick={onToggleMic}
            >
              {micEnabled ? (
                <>
                  <Mic className="size-4" aria-hidden="true" />
                  <span>Micro bật</span>
                </>
              ) : (
                <>
                  <MicOff className="size-4" aria-hidden="true" />
                  <span>Micro tắt</span>
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={cameraLoading || !onSwitchCamera}
              data-slot="waiting-switch-camera"
              aria-label={
                cameraFacingMode === "user" ? "Đổi sang camera sau" : "Đổi sang camera trước"
              }
              onClick={onSwitchCamera}
            >
              <SwitchCamera className="size-4" aria-hidden="true" />
              <span>{cameraFacingMode === "user" ? "Đổi cam sau" : "Đổi cam trước"}</span>
            </Button>

            {onStartVirtualCamera && !cameraActive ? (
              <Button
                type="button"
                variant="ghost"
                disabled={cameraLoading}
                data-slot="waiting-virtual-camera-button"
                onClick={onStartVirtualCamera}
              >
                <Monitor className="size-4" aria-hidden="true" />
                <span>Camera giả lập (Test)</span>
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Right column: Approval status & Leave action */}
      <Card data-slot="waiting-status-card" className="lg:col-span-5">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" data-slot="waiting-room-status-badge">
              <Clock className="size-3.5" aria-hidden="true" />
              Phòng chờ
            </Badge>
            <Badge variant="outline" data-slot="waiting-room-code">
              Mã phòng: {roomCode}
            </Badge>
          </div>
          <CardTitle className="font-display text-2xl font-bold tracking-tight">
            Đang chờ host duyệt vào phòng
          </CardTitle>
          <CardDescription className="leading-relaxed">
            Yêu cầu của bạn (<strong>{currentIdentity}</strong>) đã gửi tới{" "}
            <strong>{hostIdentity ?? "host"}</strong>. Hệ thống sẽ tự chuyển bạn vào Lobby ngay khi
            host bấm <strong>Accept</strong>.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="flex items-center gap-2.5 rounded-lg border border-border bg-secondary/60 px-3.5 py-3 text-sm text-foreground">
            <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
            <span>Đang đợi phản hồi từ host…</span>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Trạng thái camera, micro và hướng camera (trước/sau) bạn chọn ở đây sẽ được giữ nguyên
            khi bước vào Lobby.
          </p>
        </CardContent>

        <CardFooter className="border-t border-border pt-4">
          <Button
            type="button"
            variant="destructive"
            disabled={isLeaving}
            data-slot="waiting-leave-room-button"
            onClick={onLeaveRoom}
            className="w-full"
          >
            {isLeaving ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="size-4" aria-hidden="true" />
            )}
            <span>{isLeaving ? "Đang rời phòng…" : "Rời phòng"}</span>
          </Button>
        </CardFooter>
      </Card>

      <CameraPermissionDialog
        errorReason={cameraErrorReason}
        isRetrying={cameraLoading}
        onRetry={onRetryCamera ?? (() => {})}
        onClose={onDismissCameraError ?? (() => {})}
        onUseVirtualCamera={onStartVirtualCamera}
      />
    </section>
  );
}
