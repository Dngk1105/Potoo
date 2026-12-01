"use client";

import * as React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { createAdapterSelector, type RealtimeAdapters } from "@/core/adapters";
import type {
  MediaSource,
  ParticipantRole,
  RoomEvent,
  RoomParticipant,
  Unsubscribe,
} from "@/core/contracts";
import {
  Badge,
  Button,
  EmptyState,
  StepBar,
  useToast,
  type CameraPermissionErrorReason,
  type StepBarItem,
} from "@/core/ui";
import { BoothCaptureStep } from "./booth-step";
import { LobbyFrameStep } from "./frame-step";
import {
  getMockRoomHostIdentity,
  getMockRoomMetadata,
  kickMockRoomParticipant,
  setMockRoomHostIdentity,
  setMockRoomLocked,
  subscribeMockRoomMetadata,
} from "./mock-room-store";
import { StripResultStep } from "./result-step";
import {
  BOOTH_EFFECTS,
  ROOM_FLOW_STEPS,
  canEnterResultStep,
  formatRoomCode,
  getRoomFramePreset,
  isEffectSelectable,
  resolveCameraErrorReason,
  resolveRoomPermissions,
  type ActiveCountdownState,
  type BoothEffectId,
  type CapturedShot,
  type FrameLayoutKind,
  type RoomFlowStep,
  type RoomMode,
} from "./types";

const COUNTDOWN_DELAY_MS = 3000;
const AUTO_CAPTURE_GAP_MS = 600;
const FLASH_DURATION_MS = 180;

export interface RoomLobbyFlowProps {
  roomId: string;
  mode?: RoomMode;
  initialRole?: ParticipantRole;
  initialIdentity?: string;
  initialStep?: RoomFlowStep;
  initialFrameId?: FrameLayoutKind;
  initialShots?: readonly CapturedShot[];
  initialParticipants?: readonly RoomParticipant[];
  initialReadyByIdentity?: Readonly<Record<string, boolean>>;
  initialCameraErrorReason?: CameraPermissionErrorReason | null;
  realtime?: RealtimeAdapters;
  mediaSource?: MediaSource;
}

function createUniqueId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatShotTime(date = new Date()): string {
  return date.toTimeString().slice(0, 8);
}

function captureVideoFrameDataUrl(
  video: HTMLVideoElement | null,
  effectId: BoothEffectId,
): string | null {
  if (!video || !video.videoWidth || !video.videoHeight || typeof document === "undefined") {
    return null;
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return null;
    if (effectId === "bw") {
      context.filter = "grayscale(100%) contrast(110%)";
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.92);
  } catch {
    return null;
  }
}

function getModeLabel(mode: RoomMode): string {
  if (mode === "solo") return "Chụp 1 mình";
  if (mode === "couple") return "Chụp đôi";
  return "Chụp nhóm";
}

function buildInitialParticipants(
  identity: string,
  role: ParticipantRole,
  mode: RoomMode,
  provided?: readonly RoomParticipant[],
): readonly RoomParticipant[] {
  if (provided && provided.length > 0) {
    return provided;
  }
  if (mode === "solo") {
    return [{ identity, attributes: { role: "host" } }];
  }
  if (role === "member") {
    return [
      { identity: "host-1", attributes: { role: "host" } },
      { identity, attributes: { role: "member" } },
    ];
  }
  return [{ identity, attributes: { role: "host" } }];
}

/**
 * 3-step photobooth lobby and mock booth flow:
 * 01 Chọn khung ảnh -> 02 Chụp ảnh -> 03 Tải về máy.
 * Uses RoomPort, RoomBus, MediaSource, and core/auth can() exclusively.
 */
export function RoomLobbyFlow({
  roomId,
  mode = "group",
  initialRole = "host",
  initialIdentity,
  initialStep = "frame",
  initialFrameId = "vertical-4",
  initialShots = [],
  initialParticipants,
  initialReadyByIdentity,
  initialCameraErrorReason = null,
  realtime: injectedRealtime,
  mediaSource: injectedMediaSource,
}: RoomLobbyFlowProps) {
  const { toast } = useToast();

  const roomCode = formatRoomCode(roomId);
  const effectiveRole: ParticipantRole = mode === "solo" ? "host" : initialRole;
  const currentIdentity = React.useMemo(() => {
    const trimmed = initialIdentity?.trim();
    if (trimmed) return trimmed;
    return effectiveRole === "host" ? "host-1" : "member-2";
  }, [effectiveRole, initialIdentity]);

  const initialHostId = React.useMemo(() => {
    if (effectiveRole === "host") return currentIdentity;
    const hostFromProps = initialParticipants?.find((item) => item.attributes.role === "host");
    return hostFromProps?.identity ?? "host-1";
  }, [currentIdentity, effectiveRole, initialParticipants]);

  // Flow & capture state.
  const [step, setStep] = React.useState<RoomFlowStep>(initialStep);
  const [selectedFrameId, setSelectedFrameId] = React.useState<FrameLayoutKind>(initialFrameId);
  const [activeEffectId, setActiveEffectId] = React.useState<BoothEffectId>("original");
  const [shots, setShots] = React.useState<readonly CapturedShot[]>(initialShots);
  const [roundCounter, setRoundCounter] = React.useState<number>(initialShots.length + 1);
  const [countdown, setCountdown] = React.useState<ActiveCountdownState | null>(null);
  const [flashActive, setFlashActive] = React.useState(false);
  const [isDownloading, setIsDownloading] = React.useState(false);

  // Room & participant state driven by RoomPort / RoomBus.
  const [participants, setParticipants] = React.useState<readonly RoomParticipant[]>(() =>
    buildInitialParticipants(currentIdentity, effectiveRole, mode, initialParticipants),
  );
  const [hostIdentity, setHostIdentity] = React.useState<string | null>(initialHostId);
  const [isRoomLocked, setIsRoomLocked] = React.useState(false);
  const [isKickedSelf, setIsKickedSelf] = React.useState(false);
  const [readyByIdentity, setReadyByIdentity] = React.useState<Record<string, boolean>>(() => ({
    [currentIdentity]: false,
    ...(initialReadyByIdentity ?? {}),
  }));
  const [localReady, setLocalReady] = React.useState<boolean>(() =>
    Boolean(initialReadyByIdentity?.[currentIdentity]),
  );

  // Media state driven exclusively by MediaSource (no navigator.mediaDevices).
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const realtimeRef = React.useRef<RealtimeAdapters | null>(null);
  const mediaSourceRef = React.useRef<MediaSource | null>(null);
  const autoTimerRef = React.useRef<number | null>(null);
  const flashTimerRef = React.useRef<number | null>(null);

  const [cameraActive, setCameraActive] = React.useState(false);
  const [cameraLoading, setCameraLoading] = React.useState(false);
  const [cameraErrorReason, setCameraErrorReason] =
    React.useState<CameraPermissionErrorReason | null>(initialCameraErrorReason);
  const [micEnabled, setMicEnabled] = React.useState(true);

  const activeFrame = React.useMemo(() => getRoomFramePreset(selectedFrameId), [selectedFrameId]);

  const permissions = React.useMemo(
    () =>
      resolveRoomPermissions({
        userId: currentIdentity,
        hostId: hostIdentity,
      }),
    [currentIdentity, hostIdentity],
  );

  const activeRole: ParticipantRole = permissions.canManageRoom ? "host" : "member";
  const readyCount = React.useMemo(
    () =>
      participants.filter((participant) => Boolean(readyByIdentity[participant.identity])).length,
    [participants, readyByIdentity],
  );

  const clearScheduledTimers = React.useCallback(() => {
    if (autoTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (flashTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
  }, []);

  const stopCamera = React.useCallback(() => {
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCountdown = React.useCallback(
    (
      payload: { sessionId: string; requestId: string; round: number; delayMs: number },
      autoRemainingRounds = 0,
    ) => {
      const safeDelay = Math.max(500, payload.delayMs);
      setRoundCounter((current) => Math.max(current, payload.round));
      setCountdown({
        ...payload,
        delayMs: safeDelay,
        endsAt: Date.now() + safeDelay,
        remainingMs: safeDelay,
        autoRemainingRounds,
      });
    },
    [],
  );

  // Connect to RoomPort, RoomBus, and MediaSource through createAdapterSelector.
  React.useEffect(() => {
    let active = true;

    if (effectiveRole === "host") {
      setMockRoomHostIdentity(roomCode, currentIdentity);
    } else if (!getMockRoomHostIdentity(roomCode)) {
      setMockRoomHostIdentity(roomCode, initialHostId);
    }

    const selector = createAdapterSelector(
      { realtime: "mock", media: "mock" },
      {
        mockRealtime: {
          identity: currentIdentity,
          getHostIdentity: getMockRoomHostIdentity,
          onRoomStateChanged: subscribeMockRoomMetadata,
        },
      },
    );

    const adapters = injectedRealtime ?? selector.getRealtime();
    const media = injectedMediaSource ?? selector.getMediaSource();
    realtimeRef.current = adapters;
    mediaSourceRef.current = media;

    const syncSnapshot = () => {
      if (!active) return;
      const meta = getMockRoomMetadata(roomCode);
      const kickedSet = new Set(meta.kickedIdentities);
      const liveParticipants = adapters.room
        .participants()
        .filter((participant) => !kickedSet.has(participant.identity));

      setHostIdentity(meta.hostIdentity ?? initialHostId);
      setIsRoomLocked(meta.isLocked);
      if (kickedSet.has(currentIdentity)) {
        setIsKickedSelf(true);
        void adapters.room.leave();
        return;
      }
      if (liveParticipants.length > 0) {
        setParticipants(liveParticipants);
      }
    };

    const unsubscribers: Unsubscribe[] = [
      adapters.room.onParticipantsChanged(syncSnapshot),
      subscribeMockRoomMetadata(roomCode, syncSnapshot),
      adapters.bus.on("READY", (payload, sender) => {
        if (!active) return;
        setReadyByIdentity((previous) => ({ ...previous, [sender.identity]: payload.ready }));
      }),
      adapters.bus.on("START_SHOT", (payload, sender) => {
        if (!active) return;
        setStep("capture");
        startCountdown(payload, 0);
        toast({
          title: `Host ${sender.identity} bắt đầu round ${payload.round}`,
          description: `Đếm ngược ${Math.round(payload.delayMs / 1000)} giây.`,
          variant: "accent",
        });
      }),
      adapters.bus.on("SHOT_UPLOADED", (payload, sender) => {
        if (!active) return;
        toast({
          title: `${sender.identity} đã hoàn tất shot #${payload.round}`,
        });
      }),
      adapters.bus.on("ROOM_CHANGED", () => {
        syncSnapshot();
      }),
    ];

    void adapters.room
      .join({ roomId: roomCode })
      .then(() => {
        syncSnapshot();
      })
      .catch(() => {
        // Keep initial snapshot if mock BroadcastChannel is unavailable in a constrained runtime.
      });

    return () => {
      active = false;
      clearScheduledTimers();
      stopCamera();
      for (const unsubscribe of unsubscribers) {
        unsubscribe();
      }
      realtimeRef.current = null;
      mediaSourceRef.current = null;
      void adapters.room.leave().catch(() => {
        // Ignore teardown leave errors.
      });
    };
  }, [
    clearScheduledTimers,
    currentIdentity,
    effectiveRole,
    initialHostId,
    injectedMediaSource,
    injectedRealtime,
    roomCode,
    startCountdown,
    stopCamera,
    toast,
  ]);

  // Keep video element srcObject synchronized across step transitions and camera toggles.
  React.useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    element.srcObject = cameraActive ? streamRef.current : null;
  }, [cameraActive, step]);

  // Derive effective effect so Merge automatically falls back when room has fewer than 2 participants.
  const effectiveEffectId = React.useMemo<BoothEffectId>(() => {
    const mergeOption = BOOTH_EFFECTS.find((item) => item.id === "merge");
    if (
      activeEffectId === "merge" &&
      mergeOption &&
      !isEffectSelectable(mergeOption, mode, participants.length)
    ) {
      return "original";
    }
    return activeEffectId;
  }, [activeEffectId, mode, participants.length]);

  const dispatchStartShot = React.useCallback(
    async (round: number, autoRemainingRounds: number) => {
      const adapters = realtimeRef.current;
      if (!permissions.canStartShot) return;

      const payload = {
        sessionId: `session-${roomCode}`,
        requestId: createUniqueId("req"),
        round,
        delayMs: COUNTDOWN_DELAY_MS,
      };
      const event: RoomEvent = { type: "START_SHOT", payload };

      try {
        if (adapters) {
          await adapters.bus.send(event);
        }
        startCountdown(payload, autoRemainingRounds);
      } catch (error) {
        toast({
          title: "Không thể bắt đầu countdown",
          description: error instanceof Error ? error.message : "Chỉ host mới được bắt đầu chụp.",
          variant: "destructive",
        });
      }
    },
    [permissions.canStartShot, roomCode, startCountdown, toast],
  );

  // Drive synchronized countdown ticks and record each captured shot into the strip.
  React.useEffect(() => {
    if (!countdown || typeof window === "undefined") return;

    const timer = window.setInterval(() => {
      const remaining = Math.max(0, countdown.endsAt - Date.now());
      if (remaining > 0) {
        setCountdown((current) =>
          current && current.requestId === countdown.requestId
            ? { ...current, remainingMs: remaining }
            : current,
        );
        return;
      }

      window.clearInterval(timer);
      setCountdown(null);
      setFlashActive(true);
      flashTimerRef.current = window.setTimeout(() => {
        setFlashActive(false);
        flashTimerRef.current = null;
      }, FLASH_DURATION_MS);

      const snapshotUrl = captureVideoFrameDataUrl(videoRef.current, effectiveEffectId);
      const totalSlots = activeFrame.manifest.slots.length;
      const nextRound = countdown.round + 1;
      setRoundCounter(nextRound);

      let nextShotCount = 0;
      setShots((previous) => {
        if (previous.length >= totalSlots) {
          nextShotCount = previous.length;
          return previous;
        }
        const newShot: CapturedShot = {
          id: createUniqueId("shot"),
          round: countdown.round,
          slotIndex: previous.length,
          capturedAt: formatShotTime(),
          effectId: effectiveEffectId,
          dataUrl: snapshotUrl,
          participantCount: participants.length,
        };
        const updated = [...previous, newShot];
        nextShotCount = updated.length;
        return updated;
      });

      const adapters = realtimeRef.current;
      if (adapters) {
        void adapters.bus
          .send({ type: "SHOT_UPLOADED", payload: { round: countdown.round } })
          .catch(() => {
            // Ignore send failures if room closed right after capture.
          });
      }

      if (
        countdown.autoRemainingRounds > 0 &&
        nextShotCount < totalSlots &&
        permissions.canStartShot
      ) {
        autoTimerRef.current = window.setTimeout(() => {
          autoTimerRef.current = null;
          void dispatchStartShot(nextRound, countdown.autoRemainingRounds - 1);
        }, AUTO_CAPTURE_GAP_MS);
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [
    activeFrame.manifest.slots.length,
    countdown,
    dispatchStartShot,
    effectiveEffectId,
    participants.length,
    permissions.canStartShot,
  ]);

  const requestCamera = React.useCallback(async (): Promise<boolean> => {
    const media = mediaSourceRef.current;
    if (!media) {
      setCameraErrorReason("unknown");
      return false;
    }

    setCameraLoading(true);
    setCameraErrorReason(null);
    try {
      // Request video-only stream through MediaSource (mock adapter supports video only).
      const stream = await media.getStream({
        video: { width: 640, height: 360, frameRate: 24 },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);

      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack && realtimeRef.current) {
        await realtimeRef.current.room.publishTrack(videoTrack).catch(() => {
          // Publish is optional before join completes.
        });
      }
      return true;
    } catch (error) {
      stopCamera();
      const reason = resolveCameraErrorReason(error);
      setCameraErrorReason(reason);
      toast({
        title: "Chưa mở được camera",
        description: "Xem hướng dẫn cấp quyền camera bên dưới và bấm thử lại.",
        variant: "destructive",
      });
      return false;
    } finally {
      setCameraLoading(false);
    }
  }, [stopCamera, toast]);

  const handleToggleCamera = React.useCallback(() => {
    if (cameraActive) {
      stopCamera();
      return;
    }
    void requestCamera();
  }, [cameraActive, requestCamera, stopCamera]);

  const handleToggleReady = React.useCallback(async () => {
    const nextReady = !localReady;
    setLocalReady(nextReady);
    setReadyByIdentity((previous) => ({ ...previous, [currentIdentity]: nextReady }));

    const adapters = realtimeRef.current;
    if (!adapters) return;

    try {
      await adapters.bus.send({ type: "READY", payload: { ready: nextReady } });
      toast({
        title: nextReady ? "Bạn đã báo READY" : "Đã hủy trạng thái READY",
        description:
          mode === "solo"
            ? undefined
            : `Đồng bộ trạng thái tới các thành viên trong room ${roomCode}.`,
        variant: nextReady ? "accent" : "default",
      });
    } catch {
      // Local optimistic state stays visible in offline mock fallback.
    }
  }, [currentIdentity, localReady, mode, roomCode, toast]);

  const handleProceedToCapture = React.useCallback(async () => {
    if (!cameraActive) {
      const started = await requestCamera();
      if (!started) {
        return;
      }
    }

    if (!localReady) {
      await handleToggleReady();
    }

    setStep("capture");
  }, [cameraActive, handleToggleReady, localReady, requestCamera]);

  const handleSelectFrame = React.useCallback(
    (frameId: FrameLayoutKind) => {
      if (step === "frame" && !permissions.canSelectFrame) {
        return;
      }
      const nextPreset = getRoomFramePreset(frameId);
      setSelectedFrameId(frameId);
      setShots((previous) => previous.slice(0, nextPreset.manifest.slots.length));
    },
    [permissions.canSelectFrame, step],
  );

  const handleToggleLockRoom = React.useCallback(async () => {
    if (!permissions.canLockRoom) return;
    const nextLocked = !isRoomLocked;
    setMockRoomLocked(roomCode, nextLocked);
    setIsRoomLocked(nextLocked);

    try {
      await realtimeRef.current?.bus.send({ type: "ROOM_CHANGED" });
    } catch {
      // Mock store already updated state locally.
    }

    toast({
      title: nextLocked ? "Đã khóa phòng" : "Đã mở khóa phòng",
      description: nextLocked
        ? "Người mới sẽ không thể vào room cho tới khi mở khóa."
        : "Bạn bè có mã phòng đã có thể tham gia.",
      variant: "accent",
    });
  }, [isRoomLocked, permissions.canLockRoom, roomCode, toast]);

  const handleKickParticipant = React.useCallback(
    async (targetIdentity: string) => {
      if (!permissions.canKickParticipant || targetIdentity === currentIdentity) return;

      kickMockRoomParticipant(roomCode, targetIdentity);
      setParticipants((previous) =>
        previous.filter((participant) => participant.identity !== targetIdentity),
      );
      try {
        await realtimeRef.current?.bus.send({ type: "ROOM_CHANGED" });
      } catch {
        // Mock store already removed target identity.
      }
      toast({
        title: `Đã mời ${targetIdentity} rời phòng`,
        variant: "destructive",
      });
    },
    [currentIdentity, permissions.canKickParticipant, roomCode, toast],
  );

  const handleStartAutoCapture = React.useCallback(() => {
    const remainingSlots = Math.max(0, activeFrame.manifest.slots.length - shots.length);
    if (remainingSlots <= 0) return;
    void dispatchStartShot(roundCounter, remainingSlots - 1);
  }, [activeFrame.manifest.slots.length, dispatchStartShot, roundCounter, shots.length]);

  const handleStartSingleCapture = React.useCallback(() => {
    const remainingSlots = Math.max(0, activeFrame.manifest.slots.length - shots.length);
    if (remainingSlots <= 0) return;
    void dispatchStartShot(roundCounter, 0);
  }, [activeFrame.manifest.slots.length, dispatchStartShot, roundCounter, shots.length]);

  const handleRetakeAll = React.useCallback(() => {
    clearScheduledTimers();
    setCountdown(null);
    setShots([]);
    setRoundCounter(1);
    setStep("capture");
  }, [clearScheduledTimers]);

  const handleStepSelect = React.useCallback(
    (targetStep: StepBarItem) => {
      if (targetStep.id === "frame") {
        setStep("frame");
        return;
      }
      if (targetStep.id === "capture") {
        setStep("capture");
        return;
      }
      if (targetStep.id === "download") {
        if (canEnterResultStep(shots.length, activeFrame.manifest.slots.length)) {
          setStep("download");
        } else {
          toast({
            title: "Chưa đủ shot cho frame hiện tại",
            description: `Cần chụp đủ ${activeFrame.manifest.slots.length} shot trước khi sang bước Tải về máy.`,
          });
        }
      }
    },
    [activeFrame.manifest.slots.length, shots.length, toast],
  );

  const handleDownloadStrip = React.useCallback(async () => {
    setIsDownloading(true);
    try {
      if (typeof document !== "undefined") {
        const { manifest } = activeFrame;
        const canvas = document.createElement("canvas");
        canvas.width = manifest.width;
        canvas.height = manifest.height;
        const context = canvas.getContext("2d");

        if (context) {
          const styles = window.getComputedStyle(document.documentElement);
          const cardColor = styles.getPropertyValue("--card").trim() || "Canvas";
          const borderColor = styles.getPropertyValue("--border").trim() || "CanvasText";
          const fgColor = styles.getPropertyValue("--foreground").trim() || "CanvasText";
          const mutedColor = styles.getPropertyValue("--muted").trim() || "Canvas";

          context.fillStyle = cardColor;
          context.fillRect(0, 0, canvas.width, canvas.height);

          for (let index = 0; index < manifest.slots.length; index += 1) {
            const slot = manifest.slots[index];
            const shot = shots[index];

            context.fillStyle = mutedColor;
            context.fillRect(slot.x, slot.y, slot.width, slot.height);

            if (shot?.dataUrl) {
              const image = new Image();
              await new Promise<void>((resolve) => {
                image.onload = () => resolve();
                image.onerror = () => resolve();
                image.src = shot.dataUrl ?? "";
              });
              if (image.naturalWidth > 0) {
                context.save();
                if ((shot.effectId ?? effectiveEffectId) === "bw") {
                  context.filter = "grayscale(100%) contrast(110%)";
                }
                context.drawImage(image, slot.x, slot.y, slot.width, slot.height);
                context.restore();
              }
            } else {
              context.fillStyle = fgColor;
              context.font = "600 32px sans-serif";
              context.textAlign = "center";
              context.fillText(
                `Shot #${index + 1}`,
                slot.x + slot.width / 2,
                slot.y + slot.height / 2,
              );
            }

            context.strokeStyle = borderColor;
            context.lineWidth = 4;
            context.strokeRect(slot.x, slot.y, slot.width, slot.height);
          }

          context.fillStyle = fgColor;
          context.font = "600 36px sans-serif";
          context.textAlign = "center";
          context.fillText("Phô tô bút", canvas.width / 2, canvas.height - 48);

          const link = document.createElement("a");
          link.href = canvas.toDataURL("image/png");
          link.download = `potoo-strip-${roomCode}.png`;
          link.click();
        }
      }

      toast({
        title: "Đã tải strip về máy",
        description: `Mẫu ${activeFrame.label} (${activeFrame.manifest.slots.length} shot).`,
        variant: "accent",
      });
    } catch {
      toast({
        title: "Không thể xuất ảnh strip",
        description: "Vui lòng thử lại trên trình duyệt hỗ trợ canvas.",
        variant: "destructive",
      });
    } finally {
      setIsDownloading(false);
    }
  }, [activeFrame, effectiveEffectId, roomCode, shots, toast]);

  const handleShareStrip = React.useCallback(async () => {
    const shareUrl =
      typeof window !== "undefined" ? window.location.href : `/room/${roomCode}/lobby`;

    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: `Strip Phô tô bút · Phòng ${roomCode}`,
          text: "Xem thành phẩm strip vừa chụp trên Phô tô bút!",
          url: shareUrl,
        });
        toast({
          title: "Đã mở hộp thoại chia sẻ",
          variant: "accent",
        });
        return;
      }

      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      toast({
        title: "Đã sao chép liên kết chia sẻ",
        description: `Đường dẫn phòng ${roomCode} đã nằm trong clipboard.`,
        variant: "accent",
      });
    } catch {
      toast({
        title: "Đã hủy chia sẻ",
      });
    }
  }, [roomCode, toast]);

  if (isKickedSelf) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12">
        <EmptyState
          headingAs="h1"
          tone="destructive"
          icon={<ShieldAlert className="size-6" aria-hidden="true" />}
          badge={<Badge variant="destructive">Đã rời room</Badge>}
          title="Host đã mời bạn ra khỏi phòng"
          description={`Phiên mock của phòng ${roomCode} đã kết thúc đối với ${currentIdentity}.`}
          action={
            <Button asChild variant="pill">
              <Link href="/">Quay về trang chủ</Link>
            </Button>
          }
        />
      </main>
    );
  }

  return (
    <main
      data-slot="room-lobby-flow"
      data-step={step}
      data-mode={mode}
      data-role={activeRole}
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-5 sm:px-6 sm:py-7"
    >
      <StepBar
        steps={ROOM_FLOW_STEPS}
        currentStep={step}
        onStepSelect={handleStepSelect}
        backHref="/"
        backLabel="Trang chủ"
        roomCode={mode === "solo" ? null : roomCode}
        onCopyRoomCode={(code) => {
          toast({
            title: "Đã copy mã phòng",
            description: `Gửi mã ${code} cho bạn bè để cùng vào phòng.`,
            variant: "accent",
          });
        }}
        rightSlot={
          <Badge variant="outline" data-slot="room-mode-role-badge">
            {getModeLabel(mode)} · {activeRole}
          </Badge>
        }
      />

      {step === "frame" ? (
        <LobbyFrameStep
          mode={mode}
          selectedFrameId={selectedFrameId}
          onSelectFrame={handleSelectFrame}
          permissions={permissions}
          cameraActive={cameraActive}
          cameraLoading={cameraLoading}
          cameraErrorReason={cameraErrorReason}
          onToggleCamera={handleToggleCamera}
          onRetryCamera={() => {
            void requestCamera();
          }}
          micEnabled={micEnabled}
          onToggleMic={() => setMicEnabled((prev) => !prev)}
          isReady={localReady}
          onToggleReady={() => {
            void handleToggleReady();
          }}
          readyCount={readyCount}
          participantCount={participants.length}
          onProceedToCapture={() => {
            void handleProceedToCapture();
          }}
          onDismissCameraError={() => setCameraErrorReason(null)}
        />
      ) : null}

      {step === "capture" ? (
        <BoothCaptureStep
          mode={mode}
          roomCode={roomCode}
          currentIdentity={currentIdentity}
          hostIdentity={hostIdentity}
          participants={participants}
          readyByIdentity={readyByIdentity}
          localReady={localReady}
          onToggleReady={() => {
            void handleToggleReady();
          }}
          isRoomLocked={isRoomLocked}
          onToggleLockRoom={() => {
            void handleToggleLockRoom();
          }}
          onKickParticipant={(identity) => {
            void handleKickParticipant(identity);
          }}
          permissions={permissions}
          activeFrame={activeFrame}
          shots={shots}
          activeEffectId={effectiveEffectId}
          onSelectEffect={setActiveEffectId}
          countdown={countdown}
          flashActive={flashActive}
          cameraActive={cameraActive}
          cameraLoading={cameraLoading}
          cameraErrorReason={cameraErrorReason}
          videoRef={videoRef}
          onToggleCamera={handleToggleCamera}
          onRetryCamera={() => {
            void requestCamera();
          }}
          onStartAutoCapture={handleStartAutoCapture}
          onStartSingleCapture={handleStartSingleCapture}
          onContinueToResult={() => setStep("download")}
          onRetakeAll={handleRetakeAll}
          onChangeFrame={() => setStep("frame")}
        />
      ) : null}

      {step === "download" ? (
        <StripResultStep
          mode={mode}
          roomCode={roomCode}
          activeFrame={activeFrame}
          shots={shots}
          activeEffectId={effectiveEffectId}
          onSelectFrame={handleSelectFrame}
          onDownload={() => {
            void handleDownloadStrip();
          }}
          onShare={() => {
            void handleShareStrip();
          }}
          onRetake={handleRetakeAll}
          isDownloading={isDownloading}
        />
      ) : null}
    </main>
  );
}
