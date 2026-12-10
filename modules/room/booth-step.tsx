"use client";

import * as React from "react";
import {
  ArrowRight,
  Camera,
  CameraOff,
  CheckCircle2,
  Circle,
  Crown,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  SwitchCamera,
  Undo2,
  Unlock,
  UserMinus,
  Users,
} from "lucide-react";
import type { RemoteMediaTrack, RoomParticipant } from "@/core/contracts";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  cn,
  type CameraPermissionErrorReason,
} from "@/core/ui";
import { CameraPermissionDialog } from "./camera-permission-dialog";
import { StripPreview } from "./strip-preview";
import {
  BOOTH_EFFECTS,
  MAX_ROOM_PARTICIPANTS,
  canEnterResultStep,
  canHostStartCapture,
  canKickTargetParticipant,
  computeBoothCameraGrid,
  isEffectSelectable,
  type ActiveCountdownState,
  type BoothEffectId,
  type CameraFacingMode,
  type CapturedShot,
  type RoomFramePreset,
  type RoomMode,
  type RoomPermissions,
} from "./types";

function getCameraGridColsClass(cols: number): string {
  switch (cols) {
    case 4:
      return "grid-cols-4";
    case 3:
      return "grid-cols-3";
    case 2:
      return "grid-cols-2";
    default:
      return "grid-cols-1";
  }
}

function getCameraGridRowsClass(rows: number): string {
  return rows >= 2 ? "grid-rows-2" : "grid-rows-1";
}

export interface RemoteVideoAttachment {
  readonly element: HTMLVideoElement;
  readonly trackId: string;
  readonly mediaTrack: MediaStreamTrack;
  readonly remoteTrack: RemoteMediaTrack;
}

/**
 * Reconcile a LiveKit remote track with a `<video>` element without detaching/re-attaching
 * when snapshot refreshes create a new wrapper object for the same `(trackId, mediaTrack)`.
 */
export function syncRemoteVideoAttachment(
  current: RemoteVideoAttachment | null,
  element: HTMLVideoElement | null,
  track: RemoteMediaTrack | null,
): RemoteVideoAttachment | null {
  if (!element || !track) {
    if (current) {
      try {
        current.remoteTrack.detach(current.element);
      } catch {
        // Ignore detach errors when LiveKit has already disposed the remote track.
      }
    }
    return null;
  }

  if (
    current &&
    current.element === element &&
    current.trackId === track.trackId &&
    current.mediaTrack === track.track
  ) {
    if (element.paused && typeof element.play === "function") {
      void element.play().catch(() => {
        // Autoplay promise rejection is safe to ignore on muted inline previews.
      });
    }
    return current;
  }

  if (current) {
    try {
      current.remoteTrack.detach(current.element);
    } catch {
      // Ignore detach errors when LiveKit has already disposed the remote track.
    }
  }

  track.attach(element);
  if (typeof element.play === "function") {
    void element.play().catch(() => {
      // Autoplay promise rejection is safe to ignore on muted inline previews.
    });
  }

  return {
    element,
    trackId: track.trackId,
    mediaTrack: track.track,
    remoteTrack: track,
  };
}

function RemoteParticipantVideo({
  identity,
  track,
  effectId,
  onRegisterVideo,
}: {
  identity: string;
  track: RemoteMediaTrack;
  effectId: BoothEffectId;
  onRegisterVideo?: (identity: string, element: HTMLVideoElement | null) => void;
}) {
  const localRef = React.useRef<HTMLVideoElement | null>(null);
  const attachedRef = React.useRef<RemoteVideoAttachment | null>(null);
  const latestTrackRef = React.useRef(track);

  React.useEffect(() => {
    latestTrackRef.current = track;
  }, [track]);

  const { trackId, track: mediaTrack } = track;

  React.useEffect(() => {
    attachedRef.current = syncRemoteVideoAttachment(
      attachedRef.current,
      localRef.current,
      latestTrackRef.current,
    );
  }, [trackId, mediaTrack]);

  React.useEffect(() => {
    return () => {
      attachedRef.current = syncRemoteVideoAttachment(attachedRef.current, null, null);
    };
  }, []);

  const setRef = React.useCallback(
    (element: HTMLVideoElement | null) => {
      localRef.current = element;
      onRegisterVideo?.(identity, element);
    },
    [identity, onRegisterVideo],
  );

  return (
    <video
      ref={setRef}
      autoPlay
      muted
      playsInline
      data-slot="booth-remote-video"
      data-identity={identity}
      className={cn(
        "h-full w-full object-cover transition-all",
        effectId === "bw" && "grayscale contrast-110",
      )}
    />
  );
}

export interface BoothMembersDialogBodyProps {
  currentIdentity: string;
  hostIdentity: string | null;
  participants: readonly RoomParticipant[];
  readyByIdentity: Readonly<Record<string, boolean>>;
  isTileCameraOn: (identity: string) => boolean;
  localReady: boolean;
  onToggleReady: () => void;
  isRoomLocked: boolean;
  onToggleLockRoom: () => void;
  onKickParticipant: (identity: string) => void;
  permissions: RoomPermissions;
}

/** Booth participant roster (READY/Cam badges, Ready toggle, Host Lock/Kick) rendered inside Booth members Dialog. */
export function BoothMembersDialogBody({
  currentIdentity,
  hostIdentity,
  participants,
  readyByIdentity,
  isTileCameraOn,
  localReady,
  onToggleReady,
  isRoomLocked,
  onToggleLockRoom,
  onKickParticipant,
  permissions,
}: BoothMembersDialogBodyProps) {
  const visibleParticipants = participants.slice(0, MAX_ROOM_PARTICIPANTS);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-muted-foreground">
          Hiển thị tối đa {MAX_ROOM_PARTICIPANTS} thành viên trong room.
        </span>
        <Badge variant={isRoomLocked ? "destructive" : "outline"}>
          {isRoomLocked ? "Đã khóa" : "Đang mở"}
        </Badge>
      </div>

      <ul
        className="max-h-72 space-y-2 overflow-y-auto pr-1"
        data-slot="booth-participants-list"
        data-participant-count={visibleParticipants.length}
      >
        {visibleParticipants.map((participant) => {
          const isSelf = participant.identity === currentIdentity;
          const isHost =
            hostIdentity !== null
              ? participant.identity === hostIdentity
              : participant.attributes.role === "host";
          const isParticipantReady = Boolean(readyByIdentity[participant.identity]);
          const tileCamOn = isTileCameraOn(participant.identity);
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
                <div className="flex flex-wrap items-center gap-1.5">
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
                  <Badge
                    variant="outline"
                    data-slot="booth-participant-camera-badge"
                    data-camera-state={tileCamOn ? "on" : "off"}
                  >
                    {tileCamOn ? (
                      <>
                        <Camera className="size-3" aria-hidden="true" />
                        Bật cam
                      </>
                    ) : (
                      <>
                        <CameraOff className="size-3" aria-hidden="true" />
                        Tắt cam
                      </>
                    )}
                  </Badge>
                </div>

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
    </div>
  );
}

export interface BoothEffectsDialogBodyProps {
  mode: RoomMode;
  participantCount: number;
  canManageRoom: boolean;
  activeEffectId: BoothEffectId;
  onSelectEffect: (effectId: BoothEffectId) => void;
}

/** Booth live effect selector (`original` / `bw` / `merge`) rendered inside Booth effects Dialog. */
export function BoothEffectsDialogBody({
  mode,
  participantCount,
  canManageRoom,
  activeEffectId,
  onSelectEffect,
}: BoothEffectsDialogBodyProps) {
  return (
    <div
      data-slot="booth-effect-bar"
      className="space-y-3 rounded-lg border border-border bg-secondary p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Hiệu ứng đang chọn
        </span>
        <span className="text-xs text-muted-foreground">
          {BOOTH_EFFECTS.find((item) => item.id === activeEffectId)?.description}
        </span>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Chọn hiệu ứng chụp">
        {BOOTH_EFFECTS.map((effect) => {
          const selected = effect.id === activeEffectId;
          const selectable = isEffectSelectable(effect, mode, participantCount, canManageRoom);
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
              onClick={() => {
                if (!selectable) return;
                onSelectEffect(effect.id);
              }}
            >
              {effect.id === "merge" ? <Sparkles className="size-3.5" aria-hidden="true" /> : null}
              <span>{effect.label}</span>
            </Button>
          );
        })}
      </div>

      {!canManageRoom ? (
        <p className="text-xs text-muted-foreground">
          Chỉ <strong>host</strong> mới đổi được hiệu ứng cho toàn phòng.
        </p>
      ) : null}
    </div>
  );
}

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
  canUndoLastShot?: boolean;
  activeEffectId: BoothEffectId;
  onSelectEffect: (effectId: BoothEffectId) => void;
  countdown: ActiveCountdownState | null;
  flashActive: boolean;
  cameraActive: boolean;
  cameraLoading: boolean;
  cameraFacingMode?: CameraFacingMode;
  cameraErrorReason: CameraPermissionErrorReason | null;
  camEnabledByIdentity?: Readonly<Record<string, boolean>>;
  cameraActiveByIdentity?: Readonly<Record<string, boolean>>;
  remoteTracksByIdentity?: Readonly<Record<string, RemoteMediaTrack>>;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onRegisterTileVideo?: (identity: string, element: HTMLVideoElement | null) => void;
  onToggleCamera: () => void;
  onSwitchCamera?: () => void;
  onRetryCamera: () => void;
  onDismissCameraError?: () => void;
  onStartAutoCapture: () => void;
  onStartSingleCapture: () => void;
  onContinueToResult: () => void;
  onRetakeAll: () => void;
  onUndoLastShot?: () => void;
  /** Legacy optional prop kept for backward compatibility (one-way flow hides frame switch during capture). */
  onChangeFrame?: () => void;
  pendingParticipants?: readonly RoomParticipant[];
  onAcceptPending?: (identity: string) => void;
  onRejectPending?: (identity: string) => void;
}

/**
 * Step 03 (Booth capture): Focused main viewport with symmetric camera grid (1-4),
 * countdown overlay, capture buttons, realtime strip preview, and Dialog popups for
 * Thành viên (x) and Hiệu ứng on the compact toolbar.
 */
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
  canUndoLastShot = false,
  activeEffectId,
  onSelectEffect,
  countdown,
  flashActive,
  cameraActive,
  cameraLoading,
  cameraFacingMode = "user",
  cameraErrorReason,
  camEnabledByIdentity,
  cameraActiveByIdentity,
  remoteTracksByIdentity = {},
  videoRef,
  onRegisterTileVideo,
  onToggleCamera,
  onSwitchCamera,
  onRetryCamera,
  onDismissCameraError,
  onStartAutoCapture,
  onStartSingleCapture,
  onContinueToResult,
  onRetakeAll,
  onUndoLastShot,
}: BoothCaptureStepProps) {
  const [retakeConfirmOpen, setRetakeConfirmOpen] = React.useState(false);
  const [membersDialogOpen, setMembersDialogOpen] = React.useState(false);
  const [effectsDialogOpen, setEffectsDialogOpen] = React.useState(false);
  const providedCamMap = camEnabledByIdentity ?? cameraActiveByIdentity;

  const visibleParticipants = React.useMemo(
    () => participants.slice(0, MAX_ROOM_PARTICIPANTS),
    [participants],
  );
  const totalSlots = activeFrame.manifest.slots.length;
  const allSlotsFilled = canEnterResultStep(shots.length, totalSlots);
  const countdownSeconds = countdown ? Math.max(1, Math.ceil(countdown.remainingMs / 1000)) : null;
  const isCountingDown = countdown !== null;
  const nextSlotIndex = allSlotsFilled ? null : shots.length;
  const activeEffectOption = BOOTH_EFFECTS.find((item) => item.id === activeEffectId);

  const isTileCameraOn = React.useCallback(
    (identity: string): boolean => {
      if (identity === currentIdentity) {
        return cameraActive;
      }
      if (remoteTracksByIdentity[identity]) {
        return true;
      }
      if (providedCamMap && identity in providedCamMap) {
        return Boolean(providedCamMap[identity]);
      }
      return false;
    },
    [cameraActive, currentIdentity, providedCamMap, remoteTracksByIdentity],
  );

  const resolvedCamEnabledMap = React.useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const participant of visibleParticipants) {
      map[participant.identity] = isTileCameraOn(participant.identity);
    }
    return map;
  }, [isTileCameraOn, visibleParticipants]);

  const cameraGrid = React.useMemo(
    () => computeBoothCameraGrid(visibleParticipants, hostIdentity, resolvedCamEnabledMap),
    [hostIdentity, resolvedCamEnabledMap, visibleParticipants],
  );

  const canTriggerCapture = canHostStartCapture({
    canStartShot: permissions.canStartShot,
    cameraActive,
    isCountingDown,
    allSlotsFilled,
  });

  const setLocalVideoRef = React.useCallback(
    (element: HTMLVideoElement | null) => {
      videoRef.current = element;
      onRegisterTileVideo?.(currentIdentity, element);
    },
    [currentIdentity, onRegisterTileVideo, videoRef],
  );

  return (
    <section
      data-slot="room-step-capture"
      data-camera-error-dialog={cameraErrorReason ? "open" : "closed"}
      className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
    >
      <CameraPermissionDialog
        errorReason={cameraErrorReason}
        isRetrying={cameraLoading}
        onRetry={onRetryCamera}
        onClose={onDismissCameraError ?? (() => {})}
      />

      <div data-slot="booth-stage-column" className="flex flex-col gap-4 lg:col-span-8">
        <Card variant="photoFrame" className="overflow-hidden">
          <CardHeader data-slot="booth-toolbar" className="px-3 pt-3 pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base sm:text-lg">Màn chụp booth</CardTitle>
                <Badge variant="outline" data-slot="booth-round-progress">
                  Round {Math.min(shots.length, totalSlots)}/{totalSlots}
                </Badge>
                {activeEffectOption && activeEffectOption.id !== "original" ? (
                  <Badge variant="secondary" data-slot="booth-active-effect-badge">
                    {activeEffectOption.label}
                  </Badge>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-haspopup="dialog"
                  data-slot="booth-open-members-dialog-button"
                  onClick={() => setMembersDialogOpen(true)}
                >
                  <Users className="size-4" aria-hidden="true" />
                  <span>Thành viên ({visibleParticipants.length})</span>
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-haspopup="dialog"
                  data-slot="booth-open-effects-dialog-button"
                  onClick={() => setEffectsDialogOpen(true)}
                >
                  <Sparkles className="size-4" aria-hidden="true" />
                  <span>Hiệu ứng</span>
                </Button>

                {onSwitchCamera ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={cameraLoading}
                    data-slot="booth-switch-camera"
                    aria-label={
                      cameraFacingMode === "user" ? "Đổi sang camera sau" : "Đổi sang camera trước"
                    }
                    onClick={onSwitchCamera}
                  >
                    <SwitchCamera className="size-4" aria-hidden="true" />
                    <span>{cameraFacingMode === "user" ? "Cam sau" : "Cam trước"}</span>
                  </Button>
                ) : null}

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
            </div>
          </CardHeader>

          <CardContent className="space-y-4 px-3 pb-3">
            <div
              data-slot="booth-video-viewport"
              className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-muted"
            >
              <div
                data-slot="booth-camera-grid"
                data-grid-pattern={cameraGrid.pattern}
                data-grid-cols={cameraGrid.cols}
                data-grid-rows={cameraGrid.rows}
                className={cn(
                  "grid h-full w-full gap-1 bg-border",
                  getCameraGridColsClass(cameraGrid.cols),
                  getCameraGridRowsClass(cameraGrid.rows),
                )}
              >
                {cameraGrid.tiles.map((tile) => {
                  const identity = tile.participant.identity;
                  const isSelf = identity === currentIdentity;
                  const remoteTrack = !isSelf ? remoteTracksByIdentity[identity] : undefined;
                  const tileCamOn = isTileCameraOn(identity);

                  return (
                    <div
                      key={identity}
                      data-slot="booth-camera-tile"
                      data-identity={identity}
                      data-role={tile.isHost ? "host" : "member"}
                      data-featured-host={tile.isFeaturedHost ? "true" : "false"}
                      data-col-span={tile.colSpan}
                      data-row-span={tile.rowSpan}
                      data-camera-state={tileCamOn ? "on" : "off"}
                      className={cn(
                        "relative flex h-full w-full items-center justify-center overflow-hidden bg-muted text-foreground",
                        tile.rowSpan === 2 && "row-span-2",
                      )}
                    >
                      {isSelf ? (
                        <video
                          ref={setLocalVideoRef}
                          autoPlay
                          muted
                          playsInline
                          data-slot="booth-local-video"
                          className={cn(
                            "h-full w-full object-cover transition-all",
                            cameraFacingMode === "user" && "-scale-x-100",
                            activeEffectId === "bw" && "grayscale contrast-110",
                            !cameraActive && "hidden",
                          )}
                        />
                      ) : remoteTrack && tileCamOn ? (
                        <RemoteParticipantVideo
                          identity={identity}
                          track={remoteTrack}
                          effectId={activeEffectId}
                          onRegisterVideo={onRegisterTileVideo}
                        />
                      ) : null}

                      {!tileCamOn ? (
                        <div className="flex flex-col items-center justify-center gap-2 p-4 text-center text-muted-foreground">
                          <Camera className="size-7 opacity-60" aria-hidden="true" />
                          <p className="font-display text-sm font-semibold text-foreground sm:text-base">
                            {isSelf ? "Camera của bạn đang tắt" : `${identity} chưa bật camera`}
                          </p>
                          {isSelf && permissions.canStartShot ? (
                            <p className="max-w-xs text-xs leading-relaxed">
                              Bấm <strong>Bật camera</strong> ở góc trên để bắt đầu chụp.
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      {cameraGrid.tiles.length > 1 ? (
                        <span className="pointer-events-none absolute bottom-1.5 left-1.5 inline-flex max-w-5/6 items-center gap-1 truncate rounded-sm border border-border bg-card/85 px-2 py-0.5 text-xs font-medium text-foreground">
                          {tile.isHost ? (
                            <Crown className="size-3 shrink-0" aria-hidden="true" />
                          ) : null}
                          <span className="truncate">
                            {identity}
                            {isSelf ? " (Bạn)" : ""}
                          </span>
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {activeEffectId === "merge" ? (
                <div
                  data-slot="booth-merge-indicator"
                  className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-border bg-card/90 px-3 py-1 text-xs font-medium text-foreground shadow-xs"
                >
                  <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
                  <span>Chế độ Merge ({visibleParticipants.length} người)</span>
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
                    <span>Xem kết quả phiên</span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                  {permissions.canManageRoom ? (
                    <Button
                      type="button"
                      variant="outline"
                      aria-haspopup="dialog"
                      data-slot="booth-retake-button"
                      onClick={() => setRetakeConfirmOpen(true)}
                      className="w-full sm:w-auto"
                    >
                      <RotateCcw className="size-4" aria-hidden="true" />
                      Chụp lại tất cả
                    </Button>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <Button
                      type="button"
                      variant="default"
                      size="lg"
                      disabled={!canTriggerCapture}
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
                      disabled={!canTriggerCapture}
                      data-slot="booth-single-capture"
                      onClick={onStartSingleCapture}
                    >
                      <Camera className="size-4" aria-hidden="true" />
                      <span>Chụp 1 lượt</span>
                    </Button>
                  </div>

                  {permissions.canStartShot && !cameraActive ? (
                    <p
                      role="status"
                      data-slot="booth-host-camera-required-hint"
                      className="rounded-md border border-border bg-secondary px-3 py-2 text-xs text-foreground"
                    >
                      Hãy <strong>bật camera của host</strong> trước khi bấm chụp. Các member tắt
                      cam sẽ không xuất hiện trên lưới chụp.
                    </p>
                  ) : null}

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
            </div>
          </CardContent>
        </Card>
      </div>

      <aside
        data-slot="booth-strip-column"
        className="flex flex-col items-center gap-3 lg:col-span-4"
      >
        <div className="flex w-full max-w-xs items-center justify-between gap-2">
          <div>
            <p className="font-display text-sm font-semibold text-foreground">Preview strip</p>
            <p className="text-xs text-muted-foreground">Cập nhật theo từng shot</p>
          </div>
          <Badge variant="outline">
            {activeFrame.label} · {totalSlots} round
          </Badge>
        </div>

        <StripPreview
          preset={activeFrame}
          shots={shots}
          effectId={activeEffectId}
          roomCode={mode === "solo" ? null : roomCode}
          activeSlotIndex={nextSlotIndex}
          size="compact"
        />

        {permissions.canManageRoom && shots.length > 0 ? (
          <div className="flex w-full max-w-xs flex-col gap-2">
            {onUndoLastShot ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!canUndoLastShot || isCountingDown}
                data-slot="booth-undo-last-shot"
                onClick={onUndoLastShot}
                className="w-full"
              >
                <Undo2 className="size-3.5" aria-hidden="true" />
                <span>Hoàn tác ảnh vừa chụp</span>
              </Button>
            ) : null}

            {!allSlotsFilled ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-haspopup="dialog"
                disabled={isCountingDown}
                data-slot="booth-retake-all-button"
                onClick={() => setRetakeConfirmOpen(true)}
                className="w-full"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>Chụp lại tất cả</span>
              </Button>
            ) : null}
          </div>
        ) : null}
      </aside>

      {/* Popup Dialog 1: Booth members & Host room lock/kick controls */}
      <Dialog open={membersDialogOpen} onOpenChange={setMembersDialogOpen}>
        <DialogContent
          data-slot="booth-members-dialog"
          className="max-h-screen overflow-y-auto sm:max-w-lg"
        >
          <DialogHeader>
            <DialogTitle>Thành viên ({visibleParticipants.length})</DialogTitle>
            <DialogDescription>
              Theo dõi trạng thái READY, camera của từng người và điều khiển khóa phòng.
            </DialogDescription>
          </DialogHeader>
          <BoothMembersDialogBody
            currentIdentity={currentIdentity}
            hostIdentity={hostIdentity}
            participants={visibleParticipants}
            readyByIdentity={readyByIdentity}
            isTileCameraOn={isTileCameraOn}
            localReady={localReady}
            onToggleReady={onToggleReady}
            isRoomLocked={isRoomLocked}
            onToggleLockRoom={onToggleLockRoom}
            onKickParticipant={onKickParticipant}
            permissions={permissions}
          />
        </DialogContent>
      </Dialog>

      {/* Popup Dialog 2: Booth live effect bar */}
      <Dialog open={effectsDialogOpen} onOpenChange={setEffectsDialogOpen}>
        <DialogContent data-slot="booth-effects-dialog" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hiệu ứng khi chụp</DialogTitle>
            <DialogDescription>
              Chọn chế độ Gốc, Trắng đen hoặc Merge cho khung hình trực tiếp.
            </DialogDescription>
          </DialogHeader>
          <BoothEffectsDialogBody
            mode={mode}
            participantCount={visibleParticipants.length}
            canManageRoom={permissions.canManageRoom}
            activeEffectId={activeEffectId}
            onSelectEffect={onSelectEffect}
          />
        </DialogContent>
      </Dialog>

      {permissions.canManageRoom ? (
        <Dialog open={retakeConfirmOpen} onOpenChange={setRetakeConfirmOpen}>
          <DialogContent data-slot="retake-confirm-dialog">
            <DialogHeader>
              <DialogTitle>Xác nhận chụp lại tất cả?</DialogTitle>
              <DialogDescription>
                Toàn bộ {shots.length} shot đã chụp sẽ bị xóa khỏi strip của cả room. Thao tác này
                không thể hoàn tác.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                data-slot="retake-cancel-button"
                onClick={() => setRetakeConfirmOpen(false)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant="destructive"
                data-slot="retake-confirm-button"
                onClick={() => {
                  setRetakeConfirmOpen(false);
                  onRetakeAll();
                }}
              >
                Xác nhận chụp lại
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </section>
  );
}
