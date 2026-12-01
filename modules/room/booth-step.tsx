"use client";

import * as React from "react";
import {
  ArrowRight,
  Camera,
  CameraOff,
  CheckCircle2,
  Circle,
  Crown,
  Frame,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Unlock,
  UserMinus,
  Users,
} from "lucide-react";
import type { RoomParticipant } from "@/core/contracts";
import {
  Badge,
  Button,
  CameraPermissionGuide,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  cn,
  type CameraPermissionErrorReason,
} from "@/core/ui";
import { StripPreview } from "./strip-preview";
import {
  BOOTH_EFFECTS,
  canEnterResultStep,
  canKickTargetParticipant,
  isEffectSelectable,
  type ActiveCountdownState,
  type BoothEffectId,
  type CapturedShot,
  type RoomFramePreset,
  type RoomMode,
  type RoomPermissions,
} from "./types";

export interface BoothCaptureStepProps {
  mode: RoomMode;
  roomCode: string;
  currentIdentity: string;
  hostIdentity: string | null;
  participants: readonly RoomParticipant[];
  readyByIdentity: Readonly<Record<string, boolean>>;
  localReady: boolean;
  onToggleReady: () => void;
  isRoomLocked: boolean;
  onToggleLockRoom: () => void;
  onKickParticipant: (identity: string) => void;
  permissions: RoomPermissions;
  activeFrame: RoomFramePreset;
  shots: readonly CapturedShot[];
  activeEffectId: BoothEffectId;
  onSelectEffect: (effectId: BoothEffectId) => void;
  countdown: ActiveCountdownState | null;
  flashActive: boolean;
  cameraActive: boolean;
  cameraLoading: boolean;
  cameraErrorReason: CameraPermissionErrorReason | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onToggleCamera: () => void;
  onRetryCamera: () => void;
  onStartAutoCapture: () => void;
  onStartSingleCapture: () => void;
  onContinueToResult: () => void;
  onRetakeAll: () => void;
  onChangeFrame: () => void;
}

/** Step 02: Mock booth capture with participant list, countdown video stage, effects, and realtime strip preview. */
export function BoothCaptureStep({
  mode,
  roomCode,
  currentIdentity,
  hostIdentity,
  participants,
  readyByIdentity,
  localReady,
  onToggleReady,
  isRoomLocked,
  onToggleLockRoom,
  onKickParticipant,
  permissions,
  activeFrame,
  shots,
  activeEffectId,
  onSelectEffect,
  countdown,
  flashActive,
  cameraActive,
  cameraLoading,
  cameraErrorReason,
  videoRef,
  onToggleCamera,
  onRetryCamera,
  onStartAutoCapture,
  onStartSingleCapture,
  onContinueToResult,
  onRetakeAll,
  onChangeFrame,
}: BoothCaptureStepProps) {
  const showParticipantsColumn = mode !== "solo";
  const totalSlots = activeFrame.manifest.slots.length;
  const allSlotsFilled = canEnterResultStep(shots.length, totalSlots);
  const countdownSeconds = countdown ? Math.max(1, Math.ceil(countdown.remainingMs / 1000)) : null;
  const isCountingDown = countdown !== null;
  const nextSlotIndex = allSlotsFilled ? null : shots.length;

  return (
    <section
      data-slot="room-step-capture"
      className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
    >
      {showParticipantsColumn ? (
        <aside data-slot="booth-participants-column" className="flex flex-col gap-4 lg:col-span-3">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="size-4 text-foreground" aria-hidden="true" />
                  <span>Người chụp ({participants.length})</span>
                </CardTitle>
                <Badge variant={isRoomLocked ? "destructive" : "outline"}>
                  {isRoomLocked ? "Đã khóa" : "Đang mở"}
                </Badge>
              </div>
              <CardDescription>
                Danh sách từ <code className="font-mono">RoomPort.participants()</code>.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3">
              <ul className="space-y-2" data-slot="booth-participants-list">
                {participants.map((participant) => {
                  const isSelf = participant.identity === currentIdentity;
                  const isHost = participant.attributes.role === "host";
                  const isParticipantReady = Boolean(readyByIdentity[participant.identity]);
                  const canKickThis = canKickTargetParticipant({
                    userId: currentIdentity,
                    hostId: hostIdentity,
                    target: participant,
                  });

                  return (
                    <li
                      key={participant.identity}
                      data-slot="booth-participant-row"
                      data-identity={participant.identity}
                      className="flex flex-col gap-2 rounded-lg border border-border bg-muted/45 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-foreground">
                            {participant.identity}
                          </span>
                          {isSelf ? <Badge variant="outline">Bạn</Badge> : null}
                        </div>
                        <Badge variant={isHost ? "default" : "secondary"}>
                          {isHost ? (
                            <>
                              <Crown className="size-3" aria-hidden="true" />
                              host
                            </>
                          ) : (
                            "member"
                          )}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge
                          variant={isParticipantReady ? "accent" : "outline"}
                          data-slot="booth-participant-ready-badge"
                          data-ready={isParticipantReady ? "true" : "false"}
                        >
                          {isParticipantReady ? (
                            <>
                              <CheckCircle2 className="size-3" aria-hidden="true" />
                              READY
                            </>
                          ) : (
                            <>
                              <Circle className="size-3" aria-hidden="true" />
                              Chờ
                            </>
                          )}
                        </Badge>

                        {canKickThis ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            data-slot="room-kick-button"
                            data-target-identity={participant.identity}
                            aria-label={`Kick ${participant.identity}`}
                            onClick={() => onKickParticipant(participant.identity)}
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          >
                            <UserMinus className="size-3.5" aria-hidden="true" />
                            Kick
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="flex flex-col gap-2 border-t border-border pt-3">
                <Button
                  type="button"
                  size="sm"
                  variant={localReady ? "default" : "outline"}
                  aria-pressed={localReady}
                  data-slot="booth-ready-button"
                  onClick={onToggleReady}
                  className="w-full"
                >
                  {localReady ? (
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

                {permissions.canLockRoom ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={isRoomLocked ? "secondary" : "outline"}
                    data-slot="room-lock-button"
                    aria-pressed={isRoomLocked}
                    onClick={onToggleLockRoom}
                    className="w-full"
                  >
                    {isRoomLocked ? (
                      <>
                        <Unlock className="size-4" aria-hidden="true" />
                        Mở khóa phòng
                      </>
                    ) : (
                      <>
                        <Lock className="size-4" aria-hidden="true" />
                        Khóa phòng
                      </>
                    )}
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </aside>
      ) : null}

      <div
        data-slot="booth-stage-column"
        className={cn(
          "flex flex-col gap-4",
          showParticipantsColumn ? "lg:col-span-6" : "lg:col-span-8",
        )}
      >
        {cameraErrorReason ? (
          <CameraPermissionGuide
            errorReason={cameraErrorReason}
            onRetry={onRetryCamera}
            isRetrying={cameraLoading}
          />
        ) : null}

        <Card variant="photoFrame" className="overflow-hidden">
          <CardHeader className="px-3 pt-3 pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CardTitle className="text-base sm:text-lg">Màn chụp booth</CardTitle>
                <Badge variant="outline">
                  {shots.length}/{totalSlots} shot
                </Badge>
              </div>
              <Button
                type="button"
                size="sm"
                variant={cameraActive ? "secondary" : "outline"}
                disabled={cameraLoading}
                data-slot="booth-camera-toggle"
                onClick={onToggleCamera}
              >
                {cameraActive ? (
                  <>
                    <CameraOff className="size-4" aria-hidden="true" />
                    Tắt camera
                  </>
                ) : (
                  <>
                    <Camera className="size-4" aria-hidden="true" />
                    {cameraLoading ? "Đang mở…" : "Bật camera"}
                  </>
                )}
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 px-3 pb-3">
            <div
              data-slot="booth-video-viewport"
              className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg border border-border bg-muted"
            >
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className={cn(
                  "h-full w-full object-cover transition-all",
                  activeEffectId === "bw" && "grayscale contrast-110",
                  !cameraActive && "hidden",
                )}
              />

              {!cameraActive ? (
                <div className="flex flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
                  <Camera className="size-8 opacity-60" aria-hidden="true" />
                  <p className="font-display text-base font-semibold text-foreground">
                    Khung xem trước từ MediaSource
                  </p>
                  <p className="max-w-sm text-xs leading-relaxed">
                    Bấm <strong>Bật camera</strong> để phát luồng video mock hoặc chụp trực tiếp với
                    khung xem trước.
                  </p>
                </div>
              ) : null}

              {activeEffectId === "merge" ? (
                <div
                  data-slot="booth-merge-indicator"
                  className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-border bg-card/90 px-3 py-1 text-xs font-medium text-foreground shadow-xs"
                >
                  <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
                  <span>Chế độ Merge ({participants.length} người)</span>
                </div>
              ) : null}

              {countdownSeconds !== null ? (
                <div
                  role="status"
                  aria-live="assertive"
                  data-slot="booth-countdown-overlay"
                  className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-foreground/65 text-background backdrop-blur-xs"
                >
                  <span className="text-xs font-semibold tracking-widest uppercase">
                    Round {countdown?.round} · Chuẩn bị
                  </span>
                  <span
                    data-slot="booth-countdown-value"
                    className="font-display text-7xl font-bold tabular-nums sm:text-8xl"
                  >
                    {countdownSeconds}
                  </span>
                </div>
              ) : null}

              {flashActive ? (
                <div
                  aria-hidden="true"
                  data-slot="booth-capture-flash"
                  className="pointer-events-none absolute inset-0 bg-primary-foreground/80 transition-opacity"
                />
              ) : null}
            </div>

            <div className="flex flex-col gap-3">
              {allSlotsFilled ? (
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <Button
                    type="button"
                    variant="default"
                    size="lg"
                    data-slot="booth-continue-result"
                    onClick={onContinueToResult}
                    className="w-full sm:flex-1"
                  >
                    <span>Tiếp tục chọn ảnh</span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    data-slot="booth-retake-button"
                    onClick={onRetakeAll}
                    className="w-full sm:w-auto"
                  >
                    <RotateCcw className="size-4" aria-hidden="true" />
                    Chụp lại
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <Button
                      type="button"
                      variant="default"
                      size="lg"
                      disabled={isCountingDown || !permissions.canStartShot}
                      data-slot="booth-auto-capture"
                      onClick={onStartAutoCapture}
                    >
                      <Play className="size-4" aria-hidden="true" />
                      <span>{isCountingDown ? "Đang đếm ngược…" : "Chụp tự động"}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="lg"
                      disabled={isCountingDown || !permissions.canStartShot}
                      data-slot="booth-single-capture"
                      onClick={onStartSingleCapture}
                    >
                      <Camera className="size-4" aria-hidden="true" />
                      <span>Chụp 1 lượt</span>
                    </Button>
                  </div>

                  {!permissions.canStartShot ? (
                    <p
                      data-slot="booth-member-wait-hint"
                      className="rounded-md border border-border bg-secondary px-3 py-2 text-xs text-muted-foreground"
                    >
                      Chỉ <strong>host</strong> bắt đầu countdown (
                      <code className="font-mono">START_SHOT</code>). Khi host bấm chụp, máy của bạn
                      sẽ tự đồng bộ đếm ngược 3, 2, 1.
                    </p>
                  ) : null}
                </div>
              )}

              <div
                data-slot="booth-effect-bar"
                className="space-y-2 rounded-lg border border-border bg-secondary p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Hiệu ứng
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {BOOTH_EFFECTS.find((item) => item.id === activeEffectId)?.description}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2" role="group" aria-label="Chọn hiệu ứng chụp">
                  {BOOTH_EFFECTS.map((effect) => {
                    const selected = effect.id === activeEffectId;
                    const selectable = isEffectSelectable(effect, mode, participants.length);
                    return (
                      <Button
                        key={effect.id}
                        type="button"
                        size="sm"
                        variant={selected ? "default" : "outline"}
                        disabled={!selectable}
                        aria-pressed={selected}
                        data-slot="booth-effect-option"
                        data-effect-id={effect.id}
                        onClick={() => onSelectEffect(effect.id)}
                      >
                        {effect.id === "merge" ? (
                          <Sparkles className="size-3.5" aria-hidden="true" />
                        ) : null}
                        <span>{effect.label}</span>
                      </Button>
                    );
                  })}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <aside
        data-slot="booth-strip-column"
        className={cn(
          "flex flex-col items-center gap-3",
          showParticipantsColumn ? "lg:col-span-3" : "lg:col-span-4",
        )}
      >
        <div className="flex w-full max-w-xs items-center justify-between gap-2">
          <div>
            <p className="font-display text-sm font-semibold text-foreground">Preview strip</p>
            <p className="text-xs text-muted-foreground">Cập nhật theo từng shot</p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isCountingDown}
            data-slot="booth-change-frame"
            onClick={onChangeFrame}
          >
            <Frame className="size-3.5" aria-hidden="true" />
            Đổi Frame
          </Button>
        </div>

        <StripPreview
          preset={activeFrame}
          shots={shots}
          effectId={activeEffectId}
          roomCode={mode === "solo" ? null : roomCode}
          activeSlotIndex={nextSlotIndex}
          size="compact"
        />

        {shots.length > 0 && !allSlotsFilled ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isCountingDown}
            onClick={onRetakeAll}
            className="w-full max-w-xs"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Xóa shot và chụp lại từ đầu
          </Button>
        ) : null}
      </aside>
    </section>
  );
}
