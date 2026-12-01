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
  Grid2x2,
  LayoutList,
  Mic,
  MicOff,
} from "lucide-react";
import {
  Badge,
  Button,
  CameraPermissionGuide,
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
  cameraErrorReason: CameraPermissionErrorReason | null;
  onToggleCamera: () => void;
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
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {presets.map((preset) => {
        const selected = preset.id === selectedFrameId;
        return (
          <button
            key={preset.id}
            type="button"
            disabled={!canSelectFrame}
            aria-pressed={selected}
            data-slot="lobby-frame-option"
            data-frame-id={preset.id}
            data-selected={selected ? "true" : "false"}
            onClick={() => onSelectFrame(preset.id)}
            className={cn(
              "group relative flex min-h-11 w-full cursor-pointer flex-col justify-between gap-3 rounded-lg border p-4 text-left outline-none transition-colors",
              "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              "disabled:cursor-not-allowed disabled:opacity-80",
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

/** Step 01: Select a frame and check camera/mic + READY state before entering the booth. */
export function LobbyFrameStep({
  mode,
  selectedFrameId,
  onSelectFrame,
  permissions,
  cameraActive,
  cameraLoading,
  cameraErrorReason,
  onToggleCamera,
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
  const verticalPresets = ROOM_FRAME_PRESETS.filter((preset) => preset.category === "vertical");
  const gridPresets = ROOM_FRAME_PRESETS.filter((preset) => preset.category === "grid");

  return (
    <section data-slot="room-step-frame" className="flex flex-col gap-6">
      <FolderTabs defaultValue="all" surface="folder">
        <FolderTabsList aria-label="Bộ lọc mẫu frame">
          <FolderTabsTrigger value="all" icon={<FolderOpen className="size-4" />}>
            Chọn khung ảnh
          </FolderTabsTrigger>
          <FolderTabsTrigger value="vertical" icon={<LayoutList className="size-4" />}>
            Dọc (3–4 slot)
          </FolderTabsTrigger>
          <FolderTabsTrigger value="grid" icon={<Grid2x2 className="size-4" />}>
            Lưới &amp; 2 lớn
          </FolderTabsTrigger>
        </FolderTabsList>

        <FolderTabsContent value="all" className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Bước 01
              </p>
              <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Chọn khung ảnh cho buổi chụp
              </h1>
              <p className="text-sm text-muted-foreground">
                Chọn 1 trong 4 mẫu frame (4 dọc, 3 dọc, 2×2, 2 lớn), kiểm tra camera/micro và bấm{" "}
                <strong>READY</strong> trước khi vào booth.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!permissions.canSelectFrame ? (
                <Badge variant="outline">
                  <Crown className="size-3.5 text-foreground" aria-hidden="true" />
                  Host đang chọn frame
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

        <FolderTabsContent value="vertical" className="space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-foreground">
              Mẫu frame dọc (4 dọc, 3 dọc)
            </h2>
            <p className="text-sm text-muted-foreground">
              Kiểu strip in dọc gọn gàng, 3 hoặc 4 slot.
            </p>
          </div>
          <FrameCardGrid
            presets={verticalPresets}
            selectedFrameId={selectedFrameId}
            canSelectFrame={permissions.canSelectFrame}
            onSelectFrame={onSelectFrame}
          />
        </FolderTabsContent>

        <FolderTabsContent value="grid" className="space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-foreground">
              Mẫu frame lưới &amp; khổ lớn (2×2, 2 lớn)
            </h2>
            <p className="text-sm text-muted-foreground">
              Không gian rộng cho ảnh chụp đôi hoặc chụp nhóm nhiều người.
            </p>
          </div>
          <FrameCardGrid
            presets={gridPresets}
            selectedFrameId={selectedFrameId}
            canSelectFrame={permissions.canSelectFrame}
            onSelectFrame={onSelectFrame}
          />
        </FolderTabsContent>
      </FolderTabs>

      {cameraErrorReason ? (
        <CameraPermissionGuide
          errorReason={cameraErrorReason}
          onRetry={onRetryCamera}
          isRetrying={cameraLoading}
          secondaryAction={
            onDismissCameraError ? (
              <Button variant="outline" onClick={onDismissCameraError}>
                Đóng hướng dẫn
              </Button>
            ) : undefined
          }
        />
      ) : null}

      <Card data-slot="lobby-readiness-card">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg">Kiểm tra thiết bị &amp; trạng thái READY</CardTitle>
              <CardDescription>
                Camera kết nối qua <code className="font-mono">MediaSource</code> và đồng bộ{" "}
                <code className="font-mono">READY</code> qua{" "}
                <code className="font-mono">RoomBus</code>.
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
                  Camera đang bật
                </>
              ) : (
                <>
                  <CameraOff className="size-4" aria-hidden="true" />
                  {cameraLoading ? "Đang mở camera…" : "Bật camera"}
                </>
              )}
            </Button>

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
