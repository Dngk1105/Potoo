"use client";

import * as React from "react";
import {
  ArrowRight,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Circle,
  Crown,
  FolderOpen,
  Mic,
  MicOff,
  Monitor,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FolderTabs,
  FolderTabsContent,
  FolderTabsList,
  FolderTabsTrigger,
  cn,
  type CameraPermissionErrorReason,
} from "@/core/ui";
import { CameraPermissionDialog } from "./camera-permission-dialog";
import { FrameLayoutThumbnail } from "./strip-preview";
import {
  ROOM_FRAME_PRESETS,
  type FrameLayoutKind,
  type RoomFramePreset,
  type RoomMode,
  type RoomPermissions,
} from "./types";

export interface LobbyFrameStepProps {
  mode: RoomMode;
  selectedFrameId: FrameLayoutKind;
  onSelectFrame: (frameId: FrameLayoutKind) => void;
  permissions: RoomPermissions;
  cameraActive: boolean;
  cameraLoading: boolean;
  isVirtualCamera?: boolean;
  cameraErrorReason: CameraPermissionErrorReason | null;
  onToggleCamera: () => void;
  onStartVirtualCamera?: () => void;
  onRetryCamera: () => void;
  micEnabled: boolean;
  onToggleMic: () => void;
  isReady: boolean;
  onToggleReady: () => void;
  readyCount: number;
  participantCount: number;
  onProceedToCapture: () => void;
  onDismissCameraError?: () => void;
}

function FrameCardGrid({
  presets,
  selectedFrameId,
  canSelectFrame,
  onSelectFrame,
}: {
  presets: readonly RoomFramePreset[];
  selectedFrameId: FrameLayoutKind;
  canSelectFrame: boolean;
  onSelectFrame: (frameId: FrameLayoutKind) => void;
}) {
  return (
    <div
      data-slot="lobby-frame-grid"
      data-readonly={canSelectFrame ? "false" : "true"}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {presets.map((preset) => {
        const selected = preset.id === selectedFrameId;
        return (
          <button
            key={preset.id}
            type="button"
            disabled={!canSelectFrame}
            aria-disabled={!canSelectFrame}
            aria-pressed={selected}
            data-slot="lobby-frame-option"
            data-frame-id={preset.id}
            data-selected={selected ? "true" : "false"}
            onClick={() => {
              if (!canSelectFrame) return;
              onSelectFrame(preset.id);
            }}
            className={cn(
              "group relative flex min-h-11 w-full cursor-pointer flex-col justify-between gap-3 rounded-lg border p-4 text-left outline-none transition-colors",
              "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              "disabled:cursor-not-allowed disabled:opacity-75",
              selected
                ? "border-2 border-primary bg-card text-card-foreground"
                : "border-border bg-background text-foreground hover:border-foreground/40 hover:bg-secondary/40",
            )}
          >
            <div className="flex w-full items-start justify-between gap-2">
              <div>
                <p className="font-display text-base font-bold text-foreground">{preset.label}</p>
                <p className="text-xs text-muted-foreground">{preset.aspectHint}</p>
              </div>
              {selected ? (
                <span
                  aria-hidden="true"
                  className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
                >
                  <Check className="size-3.5" />
                </span>
              ) : (
                <Badge variant="outline">{preset.manifest.slots.length} slot</Badge>
              )}
            </div>

            <div className="flex flex-1 items-center justify-center py-2">
              <FrameLayoutThumbnail preset={preset} selected={selected} />
            </div>

            <p className="text-xs leading-relaxed text-muted-foreground">{preset.description}</p>
          </button>
        );
      })}
    </div>
  );
}

/** Step 01: Select a frame (host-only, synced to members) and optionally check camera/mic + READY before entering the booth. */
export function LobbyFrameStep({
  mode,
  selectedFrameId,
  onSelectFrame,
  permissions,
  cameraActive,
  cameraLoading,
  isVirtualCamera = false,
  cameraErrorReason,
  onToggleCamera,
  onStartVirtualCamera,
  onRetryCamera,
  micEnabled,
  onToggleMic,
  isReady,
  onToggleReady,
  readyCount,
  participantCount,
  onProceedToCapture,
  onDismissCameraError,
}: LobbyFrameStepProps) {
  return (
    <section
      data-slot="room-step-frame"
      data-camera-error-dialog={cameraErrorReason ? "open" : "closed"}
      className="flex flex-col gap-6"
    >
      <FolderTabs defaultValue="all" surface="folder">
        <FolderTabsList aria-label="Chọn khung ảnh">
          <FolderTabsTrigger value="all" icon={<FolderOpen className="size-4" />}>
            Chọn khung ảnh
          </FolderTabsTrigger>
        </FolderTabsList>

        <FolderTabsContent value="all" className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Bước 01
              </p>
              <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Chọn khung ảnh
              </h1>
              <p className="text-sm text-muted-foreground">
                {permissions.canSelectFrame
                  ? "Chọn 1 trong 4 mẫu frame (4 dọc, 3 dọc, 2×2, 2 lớn) để đồng bộ tới cả room. Có thể sang bước Chụp ảnh ngay cả khi chưa bật camera."
                  : "Khung ảnh được đồng bộ theo lựa chọn của host (chỉ xem). Bạn có thể chuẩn bị mic/camera và sang bước Chụp ảnh bất cứ lúc nào."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!permissions.canSelectFrame ? (
                <Badge variant="outline" data-slot="lobby-member-frame-readonly-badge">
                  <Crown className="size-3.5 text-foreground" aria-hidden="true" />
                  Host đang chọn frame · Chỉ xem
                </Badge>
              ) : (
                <Badge variant="secondary">4 mẫu sẵn sàng</Badge>
              )}
            </div>
          </div>

          <FrameCardGrid
            presets={ROOM_FRAME_PRESETS}
            selectedFrameId={selectedFrameId}
            canSelectFrame={permissions.canSelectFrame}
            onSelectFrame={onSelectFrame}
          />
        </FolderTabsContent>
      </FolderTabs>

      <CameraPermissionDialog
        errorReason={cameraErrorReason}
        isRetrying={cameraLoading}
        onRetry={onRetryCamera}
        onClose={onDismissCameraError ?? (() => {})}
        onUseVirtualCamera={onStartVirtualCamera}
      />

      <Card data-slot="lobby-readiness-card">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg">Kiểm tra thiết bị &amp; trạng thái READY</CardTitle>
              <CardDescription>
                Không bắt buộc bật camera ở bước này — trạng thái bật/tắt camera được giữ nguyên khi
                chuyển sang bước Chụp ảnh.
              </CardDescription>
            </div>
            {mode !== "solo" ? (
              <Badge variant="accent" data-slot="lobby-ready-summary">
                {readyCount}/{Math.max(1, participantCount)} người đã READY
              </Badge>
            ) : null}
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant={cameraActive ? "secondary" : "outline"}
              disabled={cameraLoading}
              data-slot="lobby-camera-toggle"
              onClick={onToggleCamera}
            >
              {cameraActive ? (
                <>
                  <Camera className="size-4" aria-hidden="true" />
                  {isVirtualCamera ? "Camera giả lập đang bật" : "Camera đang bật"}
                </>
              ) : (
                <>
                  <CameraOff className="size-4" aria-hidden="true" />
                  {cameraLoading ? "Đang mở camera…" : "Bật camera"}
                </>
              )}
            </Button>

            {onStartVirtualCamera && !cameraActive ? (
              <Button
                type="button"
                variant="outline"
                disabled={cameraLoading}
                data-slot="lobby-virtual-camera-button"
                onClick={onStartVirtualCamera}
              >
                <Monitor className="size-4" aria-hidden="true" />
                Camera giả lập (Test)
              </Button>
            ) : null}

            <Button
              type="button"
              variant={micEnabled ? "secondary" : "outline"}
              data-slot="lobby-mic-toggle"
              onClick={onToggleMic}
            >
              {micEnabled ? (
                <>
                  <Mic className="size-4" aria-hidden="true" />
                  Micro bật
                </>
              ) : (
                <>
                  <MicOff className="size-4" aria-hidden="true" />
                  Micro tắt
                </>
              )}
            </Button>

            <Button
              type="button"
              variant={isReady ? "default" : "outline"}
              aria-pressed={isReady}
              data-slot="lobby-ready-button"
              onClick={onToggleReady}
            >
              {isReady ? (
                <>
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  Đã READY
                </>
              ) : (
                <>
                  <Circle className="size-4" aria-hidden="true" />
                  Báo READY
                </>
              )}
            </Button>
          </div>

          <Button
            type="button"
            variant="default"
            size="lg"
            data-slot="lobby-proceed-capture"
            onClick={onProceedToCapture}
            className="w-full sm:w-auto"
          >
            <span>Chụp ảnh</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </CardContent>
      </Card>
    </section>
  );
}
