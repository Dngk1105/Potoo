"use client";

import * as React from "react";
import {
  ArrowLeft,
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
  MAX_ROOM_PARTICIPANTS,
  ROOM_FRAME_PRESETS,
  getRoomFramePreset,
  getRoundCountForFrame,
  isFrameAllowedForParticipantCount,
  type FrameLayoutKind,
  type RoomFramePreset,
  type RoomMode,
  type RoomPermissions,
} from "./types";

export interface LobbyFrameStepProps {
  mode?: RoomMode;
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
  maxSessions?: number | null;
  completedSessions?: number;
  onBackToLobby?: () => void;
  onProceedToCapture: () => void;
  onDismissCameraError?: () => void;
}

function FrameCardGrid({
  presets,
  selectedFrameId,
  canSelectFrame,
  participantCount,
  onSelectFrame,
}: {
  presets: readonly RoomFramePreset[];
  selectedFrameId: FrameLayoutKind;
  canSelectFrame: boolean;
  participantCount: number;
  onSelectFrame: (frameId: FrameLayoutKind) => void;
}) {
  const effectiveCount = Math.max(1, Math.min(MAX_ROOM_PARTICIPANTS, participantCount));

  return (
    <div
      data-slot="lobby-frame-grid"
      data-readonly={canSelectFrame ? "false" : "true"}
      data-participant-count={effectiveCount}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
    >
      {presets.map((preset) => {
        const slotCount = preset.manifest.slots.length;
        const allowed = isFrameAllowedForParticipantCount(slotCount, effectiveCount);
        const selected = preset.id === selectedFrameId;
        const disabled = !canSelectFrame || !allowed;

        return (
          <button
            key={preset.id}
            type="button"
            disabled={disabled}
            aria-disabled={disabled}
            aria-pressed={selected}
            data-slot="lobby-frame-option"
            data-frame-id={preset.id}
            data-slot-count={slotCount}
            data-allowed={allowed ? "true" : "false"}
            data-selected={selected ? "true" : "false"}
            onClick={() => {
              if (disabled) return;
              onSelectFrame(preset.id);
            }}
            className={cn(
              "group relative flex min-h-11 w-full cursor-pointer flex-col justify-between gap-3 rounded-lg border p-4 text-left outline-none transition-colors",
              "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              "disabled:cursor-not-allowed disabled:opacity-50",
              selected && allowed
                ? "border-2 border-primary bg-card text-card-foreground"
                : "border-border bg-background text-foreground hover:border-foreground/40 hover:bg-secondary/40",
            )}
          >
            <div className="flex w-full items-start justify-between gap-2">
              <div>
                <p className="font-display text-base font-bold text-foreground">{preset.label}</p>
                <p className="text-xs text-muted-foreground">{preset.aspectHint}</p>
              </div>
              {selected && allowed ? (
                <span
                  aria-hidden="true"
                  className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
                >
                  <Check className="size-3.5" />
                </span>
              ) : (
                <Badge variant={allowed ? "outline" : "secondary"}>{slotCount} slot</Badge>
              )}
            </div>

            <div className="flex flex-1 items-center justify-center py-2">
              <FrameLayoutThumbnail preset={preset} selected={selected && allowed} />
            </div>

            {allowed ? (
              <p className="text-xs leading-relaxed text-muted-foreground">{preset.description}</p>
            ) : (
              <p
                data-slot="frame-disallowed-reason"
                className="rounded-md bg-secondary px-2 py-1 text-xs font-medium text-muted-foreground"
              >
                {slotCount} không chia hết cho {effectiveCount} người
              </p>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Step 02: Host chooses one of the 5 fixed frames (2, 3, 4, 6, 8 slots) filtered by `slot % x === 0`
 * for `x` admitted lobby participants (`x > 1`). Fixed round count equals the frame's slot count.
 */
export function LobbyFrameStep({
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
  maxSessions = null,
  completedSessions = 0,
  onBackToLobby,
  onProceedToCapture,
  onDismissCameraError,
}: LobbyFrameStepProps) {
  const effectiveCount = Math.max(1, Math.min(MAX_ROOM_PARTICIPANTS, participantCount));
  const selectedPreset = getRoomFramePreset(selectedFrameId);
  const fixedRoundCount = getRoundCountForFrame(selectedPreset);
  const allowedCount = ROOM_FRAME_PRESETS.filter((preset) =>
    isFrameAllowedForParticipantCount(preset.manifest.slots.length, effectiveCount),
  ).length;

  return (
    <section
      data-slot="room-step-frame"
      data-camera-error-dialog={cameraErrorReason ? "open" : "closed"}
      className="flex flex-col gap-6"
    >
      <FolderTabs defaultValue="all" surface="folder">
        <FolderTabsList aria-label="Chọn khung ảnh">
          <FolderTabsTrigger value="all" icon={<FolderOpen className="size-4" />}>
            Chọn khung ảnh ({allowedCount}/5 mẫu hợp lệ)
          </FolderTabsTrigger>
        </FolderTabsList>

        <FolderTabsContent value="all" className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Bước 02 · Phiên #{completedSessions + 1}
                {maxSessions !== null ? `/${maxSessions}` : ""}
              </p>
              <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Chọn khung ảnh
              </h1>
              <p className="text-sm text-muted-foreground">
                {effectiveCount === 1
                  ? "Phòng hiện có 1 người: chọn được cả 5 mẫu frame (2, 3, 4, 6, 8 slot)."
                  : `Phòng hiện có ${effectiveCount} người trong lobby: chỉ chọn được frame có số slot chia hết cho ${effectiveCount} (slot % ${effectiveCount} === 0).`}{" "}
                Số lượt chụp cố định bằng đúng số slot ({fixedRoundCount} round).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default" data-slot="frame-fixed-rounds-badge">
                {fixedRoundCount} round (= {fixedRoundCount} slot)
              </Badge>
              {!permissions.canSelectFrame ? (
                <Badge variant="outline" data-slot="lobby-member-frame-readonly-badge">
                  <Crown className="size-3.5 text-foreground" aria-hidden="true" />
                  Host đang chọn frame · Chỉ xem
                </Badge>
              ) : null}
            </div>
          </div>

          <FrameCardGrid
            presets={ROOM_FRAME_PRESETS}
            selectedFrameId={selectedFrameId}
            canSelectFrame={permissions.canSelectFrame}
            participantCount={effectiveCount}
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
              <CardTitle className="text-lg">Trạng thái thiết bị &amp; READY</CardTitle>
              <CardDescription>
                Trạng thái camera được giữ nguyên khi chuyển sang bước Chụp ảnh.
              </CardDescription>
            </div>
            <Badge variant="accent" data-slot="lobby-ready-summary">
              {readyCount}/{effectiveCount} người đã READY
            </Badge>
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

          <div className="flex flex-wrap items-center gap-2">
            {onBackToLobby && permissions.canManageRoom ? (
              <Button
                type="button"
                variant="outline"
                size="lg"
                data-slot="frame-back-to-lobby"
                onClick={onBackToLobby}
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                <span>Quay lại Lobby</span>
              </Button>
            ) : null}

            {permissions.canManageRoom ? (
              <Button
                type="button"
                variant="default"
                size="lg"
                data-slot="lobby-proceed-capture"
                onClick={onProceedToCapture}
                className="w-full sm:w-auto"
              >
                <span>Chụp ảnh ({fixedRoundCount} round)</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            ) : (
              <Badge variant="outline" data-slot="frame-member-wait-capture-badge">
                Chờ host bắt đầu chụp
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
