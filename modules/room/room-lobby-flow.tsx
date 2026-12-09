"use client";

import * as React from "react";
import Link from "next/link";
import { RefreshCw, ShieldAlert } from "lucide-react";
import {
  createAdapterSelector,
  createRealAdapterFactories,
  createSupabaseBrowserAuthClient,
  type RealtimeAdapters,
} from "@/core/adapters";
import type { AdapterConfig } from "@/core/config";
import type {
  MediaSource,
  ParticipantRole,
  RemoteMediaTrack,
  RoomEvent,
  RoomParticipant,
  Unsubscribe,
} from "@/core/contracts";
import {
  Badge,
  Button,
  EmptyState,
  StepBar,
  useRoomNavigationLock,
  useToast,
  type CameraPermissionErrorReason,
  type StepBarItem,
} from "@/core/ui";
import { createPersonalStripDraft, deletePersonalStripDraft } from "@/modules/gallery";
import { BoothCaptureStep } from "./booth-step";
import { LobbyFrameStep } from "./frame-step";
import { LobbyStep } from "./lobby-step";
import {
  getMockRoomHostIdentity,
  getMockRoomMetadata,
  kickMockRoomParticipant,
  setMockRoomCamEnabled,
  setMockRoomHostIdentity,
  setMockRoomLocked,
  setMockRoomMetadata,
  setMockRoomMode,
  setMockRoomReady,
  subscribeMockRoomMetadata,
} from "./mock-room-store";
import { StripResultStep, type SessionStripDecision } from "./result-step";
import {
  endRoomAction,
  endSessionAction,
  formatRoomPinDisplay,
  kickParticipantAction,
  leaveRoomAction,
  selectShotSessionAction,
  toggleRoomLockAction,
  updateRoomSettingsAction,
} from "./room-api";
import {
  BOOTH_EFFECTS,
  MAX_ROOM_PARTICIPANTS,
  ROOM_FLOW_STEPS,
  appendCapturedShot,
  applyFrameChangeToShots,
  applyRemoteShotSync,
  canAdmitMoreParticipants,
  canEnterResultStep,
  canHostStartCapture,
  canStartNextSession,
  computeBoothCameraGrid,
  detectNewlyJoinedParticipantIds,
  formatRoomCode,
  getRoomFramePreset,
  isEffectSelectable,
  isFrameAllowedForParticipantCount,
  isParticipantAdmitted,
  mergeMonotonicRoomSyncSettings,
  mergeRoomSettingsForPatch,
  parseRoomSyncSettings,
  partitionRoomParticipants,
  resetReadyMapForParticipants,
  resolveCameraErrorReason,
  resolveRoomPermissions,
  resolveStepAfterRemoteShotSync,
  resolveValidFrameForParticipantCount,
  retakeAllCapturedShots,
  sanitizeRoomSettingsRecord,
  undoLastCapturedShot,
  type ActiveCountdownState,
  type BoothCameraGridLayout,
  type BoothEffectId,
  type CapturedShot,
  type CapturedShotTile,
  type FrameLayoutKind,
  type RoomFlowStep,
  type RoomMode,
  type RoomSyncSettings,
  type ShotHistoryState,
} from "./types";
import { canUseVirtualTestCamera, createVirtualCameraStream } from "./virtual-camera";
import { WaitingRoomScreen } from "./waiting-room-screen";

const COUNTDOWN_DELAY_MS = 3000;
const AUTO_CAPTURE_GAP_MS = 600;
const FLASH_DURATION_MS = 180;
const COMPOSITE_SHOT_WIDTH = 960;
const COMPOSITE_SHOT_HEIGHT = 540;

const DEFAULT_ADAPTER_CONFIG: AdapterConfig = { realtime: "real", media: "real" };

export type RoomStatusValue = "open" | "locked" | "editing" | "ended";

export interface RoomLobbyFlowProps {
  roomId: string;
  roomPin?: string | null;
  mode?: RoomMode;
  currentUserId?: string;
  initialRole?: ParticipantRole;
  initialHostId?: string | null;
  initialIsLocked?: boolean;
  initialIsKicked?: boolean;
  initialRoomStatus?: RoomStatusValue;
  initialSessionId?: string | null;
  initialIdentity?: string;
  initialStep?: RoomFlowStep;
  initialFrameId?: FrameLayoutKind;
  initialRoomSettings?: RoomSyncSettings;
  initialRawRoomSettings?: Readonly<Record<string, unknown>>;
  initialShots?: readonly CapturedShot[];
  initialCanUndoLastShot?: boolean;
  initialParticipants?: readonly RoomParticipant[];
  initialReadyByIdentity?: Readonly<Record<string, boolean>>;
  initialCameraErrorReason?: CameraPermissionErrorReason | null;
  adapterConfig?: AdapterConfig;
  realtime?: RealtimeAdapters;
  mediaSource?: MediaSource;
  onNavigate?: (href: string) => void;
}

type ConnectionErrorState = {
  readonly status: number | null;
  readonly title: string;
  readonly message: string;
};

function createUniqueUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const hex = `${Date.now().toString(16).padStart(12, "0")}`;
  return `00000000-0000-4000-8000-${hex.slice(-12)}`;
}

function formatShotTime(date = new Date()): string {
  return date.toTimeString().slice(0, 8);
}

function parseHttpStatusFromError(error: unknown): number | null {
  if (error && typeof error === "object" && "status" in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number" && Number.isInteger(status)) {
      return status;
    }
  }
  if (error instanceof Error) {
    const match = error.message.match(/\((\d{3})\)/);
    if (match?.[1]) {
      return Number(match[1]);
    }
  }
  return null;
}

function describeConnectionError(error: unknown): ConnectionErrorState {
  const status = parseHttpStatusFromError(error);
  switch (status) {
    case 400:
      return {
        status,
        title: "Mã room không hợp lệ (400)",
        message: "Route phòng chụp phải sử dụng UUID hợp lệ của room.",
      };
    case 401:
      return {
        status,
        title: "Chưa xác thực người dùng (401)",
        message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để vào room.",
      };
    case 403:
      return {
        status,
        title: "Không có quyền truy cập room (403)",
        message: "Bạn chưa tham gia room này hoặc đã bị host mời rời phòng.",
      };
    case 404:
      return {
        status,
        title: "Không tìm thấy room (404)",
        message: "Room không tồn tại hoặc đã bị xóa.",
      };
    case 409:
      return {
        status,
        title: "Room hiện không thể kết nối (409)",
        message: "Room đang khóa, đang chỉnh ảnh hoặc đã kết thúc.",
      };
    case 503:
      return {
        status,
        title: "Dịch vụ realtime chưa sẵn sàng (503)",
        message: "Không thể kết nối LiveKit hoặc cơ sở dữ liệu. Kiểm tra cấu hình và thử lại.",
      };
    default:
      return {
        status,
        title: status ? `Lỗi kết nối room (${status})` : "Không kết nối được phòng realtime",
        message:
          error instanceof Error && error.message
            ? error.message
            : "Kiểm tra kết nối mạng, LiveKit server và thử lại.",
      };
  }
}

function drawCoverSource(
  context: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  if (!sourceWidth || !sourceHeight || !dw || !dh) return;

  const sourceRatio = sourceWidth / sourceHeight;
  const targetRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = sourceWidth;
  let sh = sourceHeight;

  if (sourceRatio > targetRatio) {
    sw = sourceHeight * targetRatio;
    sx = (sourceWidth - sw) / 2;
  } else if (sourceRatio < targetRatio) {
    sh = sourceWidth / targetRatio;
    sy = (sourceHeight - sh) / 2;
  }

  context.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
}

/**
 * Composite the active-camera grid into a single JPEG shot.
 * Only active-camera participants (host + camera-on members) occupy grid tiles.
 * Visual filters (e.g. B&W) are applied once at render/export time to avoid double contrast.
 */
function captureBoothGridDataUrl(
  gridLayout: BoothCameraGridLayout,
  tileVideos: ReadonlyMap<string, HTMLVideoElement>,
  camEnabledByIdentity: Readonly<Record<string, boolean>>,
): string | null {
  if (typeof document === "undefined" || gridLayout.tiles.length === 0) {
    return null;
  }

  const hasAnyLiveVideo = gridLayout.tiles.some((tile) => {
    const video = tileVideos.get(tile.participant.identity);
    const camOn = Boolean(camEnabledByIdentity[tile.participant.identity]);
    return Boolean(camOn && video && video.videoWidth > 0 && video.videoHeight > 0);
  });
  if (!hasAnyLiveVideo) {
    return null;
  }

  try {
    const canvas = document.createElement("canvas");
    canvas.width = COMPOSITE_SHOT_WIDTH;
    canvas.height = COMPOSITE_SHOT_HEIGHT;
    const context = canvas.getContext("2d");
    if (!context) return null;

    const styles = window.getComputedStyle(document.documentElement);
    const mutedColor = styles.getPropertyValue("--muted").trim() || "Canvas";

    context.fillStyle = mutedColor;
    context.fillRect(0, 0, canvas.width, canvas.height);

    for (const tile of gridLayout.tiles) {
      const dx = (tile.colStart / gridLayout.cols) * canvas.width;
      const dy = (tile.rowStart / gridLayout.rows) * canvas.height;
      const dw = (tile.colSpan / gridLayout.cols) * canvas.width;
      const dh = (tile.rowSpan / gridLayout.rows) * canvas.height;
      const identity = tile.participant.identity;
      const video = tileVideos.get(identity);
      const camOn = Boolean(camEnabledByIdentity[identity]);

      context.save();
      if (camOn && video && video.videoWidth > 0 && video.videoHeight > 0) {
        drawCoverSource(context, video, video.videoWidth, video.videoHeight, dx, dy, dw, dh);
      } else {
        context.fillStyle = mutedColor;
        context.fillRect(dx, dy, dw, dh);
      }
      context.restore();
    }

    return canvas.toDataURL("image/jpeg", 0.92);
  } catch {
    return null;
  }
}

function buildInitialParticipants(
  identity: string,
  role: ParticipantRole,
  hostIdentity: string | null,
  provided?: readonly RoomParticipant[],
): readonly RoomParticipant[] {
  if (provided && provided.length > 0) {
    return provided.slice(0, MAX_ROOM_PARTICIPANTS);
  }
  if (!hostIdentity || hostIdentity === identity || role === "host") {
    return [{ identity, attributes: { role: "host" } }];
  }
  return [
    { identity: hostIdentity, attributes: { role: "host" } },
    { identity, attributes: { role: "member" } },
  ];
}

function createRoomBrowserSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createSupabaseBrowserAuthClient(url, key);
}

/**
 * Index live remote video tracks by participant identity while preserving existing wrapper references
 * whenever `trackId` and `track` are unchanged so `<video>` elements never flicker or re-attach.
 */
export function mergeStableRemoteVideoTracks(
  previous: Readonly<Record<string, RemoteMediaTrack>>,
  tracks: readonly RemoteMediaTrack[],
  excludeIdentity?: string,
): Record<string, RemoteMediaTrack> {
  const next: Record<string, RemoteMediaTrack> = {};
  for (const remoteTrack of tracks) {
    if (excludeIdentity && remoteTrack.participantIdentity === excludeIdentity) {
      continue;
    }
    if (remoteTrack.track.kind !== "video" || remoteTrack.track.readyState === "ended") {
      continue;
    }
    const existing = previous[remoteTrack.participantIdentity];
    if (
      existing &&
      existing.trackId === remoteTrack.trackId &&
      existing.track === remoteTrack.track
    ) {
      next[remoteTrack.participantIdentity] = existing;
    } else {
      next[remoteTrack.participantIdentity] = remoteTrack;
    }
  }

  const prevKeys = Object.keys(previous);
  const nextKeys = Object.keys(next);
  if (prevKeys.length === nextKeys.length && nextKeys.every((key) => previous[key] === next[key])) {
    return previous as Record<string, RemoteMediaTrack>;
  }
  return next;
}

/**
 * 4-step photobooth lobby and booth flow:
 * Waiting Room (members) -> 01 Lobby -> 02 Chọn khung ảnh (2/3/4/6/8) -> 03 Chụp ảnh -> 04 Kết quả phiên.
 * Connects to real RoomPort, RoomBus, MediaSource, and Gói 4 Route Handlers by default.
 */
export function RoomLobbyFlow({
  roomId,
  roomPin = null,
  mode = "group",
  currentUserId,
  initialRole = "member",
  initialHostId,
  initialIsLocked = false,
  initialIsKicked = false,
  initialRoomStatus = "open",
  initialSessionId = null,
  initialIdentity,
  initialStep = "lobby",
  initialFrameId = "slots-4",
  initialRoomSettings,
  initialRawRoomSettings,
  initialShots = [],
  initialCanUndoLastShot = false,
  initialParticipants,
  initialReadyByIdentity,
  initialCameraErrorReason = null,
  adapterConfig = DEFAULT_ADAPTER_CONFIG,
  realtime: injectedRealtime,
  mediaSource: injectedMediaSource,
  onNavigate,
}: RoomLobbyFlowProps) {
  const { toast } = useToast();
  const { setLockConfig, resetLockConfig } = useRoomNavigationLock();

  const normalizedRoomId = formatRoomCode(roomId);
  const displayRoomCode = roomPin?.trim()
    ? formatRoomPinDisplay(roomPin)
    : normalizedRoomId.slice(0, 8);
  const useRealBackend = !injectedRealtime && adapterConfig.realtime === "real";
  const isMockRealtime = !injectedRealtime && adapterConfig.realtime === "mock";

  const currentIdentity = React.useMemo(() => {
    const uid = currentUserId?.trim();
    if (uid) return uid;
    const trimmed = initialIdentity?.trim();
    if (trimmed) return trimmed;
    return initialRole === "host" ? "host-1" : "member-2";
  }, [currentUserId, initialIdentity, initialRole]);

  const resolvedInitialHostId = React.useMemo(() => {
    if (initialHostId !== undefined) return initialHostId;
    if (initialRole === "host") return currentIdentity;
    const hostFromProps = initialParticipants?.find((item) => item.attributes.role === "host");
    return hostFromProps?.identity ?? null;
  }, [currentIdentity, initialHostId, initialParticipants, initialRole]);

  // Flow & capture state.
  const [step, setStep] = React.useState<RoomFlowStep>(
    () => initialRoomSettings?.flowStep ?? initialStep,
  );
  const [roomMode, setRoomMode] = React.useState<RoomMode>(
    () => initialRoomSettings?.roomMode ?? mode,
  );
  const [admittedIdentities, setAdmittedIdentities] = React.useState<readonly string[]>(() => {
    const seeded = initialRoomSettings?.admittedIdentities;
    if (seeded !== undefined) {
      return seeded;
    }
    return resolvedInitialHostId ? [resolvedInitialHostId] : [];
  });
  const [maxSessions, setMaxSessions] = React.useState<number | null>(() =>
    initialRoomSettings?.maxSessions !== undefined ? initialRoomSettings.maxSessions : null,
  );
  const [completedSessions, setCompletedSessions] = React.useState<number>(
    () => initialRoomSettings?.completedSessions ?? 0,
  );
  const [stripDecision, setStripDecision] = React.useState<SessionStripDecision>("pending");
  const [savedDraftId, setSavedDraftId] = React.useState<string | null>(null);
  const [isLeavingRoom, setIsLeavingRoom] = React.useState(false);
  const [selectedFrameId, setSelectedFrameId] = React.useState<FrameLayoutKind>(initialFrameId);
  const [activeEffectId, setActiveEffectId] = React.useState<BoothEffectId>(
    initialRoomSettings?.effectId ?? "original",
  );
  const [shotHistory, setShotHistory] = React.useState<ShotHistoryState>(() => ({
    shots: initialShots,
    canUndoLastShot: initialCanUndoLastShot,
  }));
  const [roundCounter, setRoundCounter] = React.useState<number>(initialShots.length + 1);
  const [countdown, setCountdown] = React.useState<ActiveCountdownState | null>(null);
  const [flashActive, setFlashActive] = React.useState(false);
  const [reconnectNonce, setReconnectNonce] = React.useState(0);

  const shots = shotHistory.shots;
  const canUndoLastShot = shotHistory.canUndoLastShot;

  // Room & participant state driven by server DB + RoomPort / RoomBus.
  const [participants, setParticipants] = React.useState<readonly RoomParticipant[]>(() =>
    buildInitialParticipants(
      currentIdentity,
      initialRole,
      resolvedInitialHostId,
      initialParticipants,
    ),
  );
  const [hostIdentity, setHostIdentity] = React.useState<string | null>(resolvedInitialHostId);
  const [isRoomLocked, setIsRoomLocked] = React.useState(
    initialIsLocked || initialRoomStatus === "locked",
  );
  const [isRoomEnded, setIsRoomEnded] = React.useState(initialRoomStatus === "ended");
  const [isKickedSelf, setIsKickedSelf] = React.useState(initialIsKicked);
  const [connectionError, setConnectionError] = React.useState<ConnectionErrorState | null>(null);
  const [readyByIdentity, setReadyByIdentity] = React.useState<Record<string, boolean>>(() => ({
    [currentIdentity]: false,
    ...(initialReadyByIdentity ?? {}),
  }));
  const [localReady, setLocalReady] = React.useState<boolean>(() =>
    Boolean(initialReadyByIdentity?.[currentIdentity]),
  );
  const [remoteTracksByIdentity, setRemoteTracksByIdentity] = React.useState<
    Record<string, RemoteMediaTrack>
  >({});
  const [syncedCamEnabledByIdentity, setSyncedCamEnabledByIdentity] = React.useState<
    Record<string, boolean>
  >(() =>
    !useRealBackend ? { ...getMockRoomMetadata(normalizedRoomId).camEnabledByIdentity } : {},
  );

  // Media & realtime refs.
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const tileVideoElementsRef = React.useRef<Map<string, HTMLVideoElement>>(new Map());
  const streamRef = React.useRef<MediaStream | null>(null);
  const virtualCameraStopRef = React.useRef<(() => void) | null>(null);
  const publishedTrackIdRef = React.useRef<string | null>(null);
  const publishInFlightTrackIdRef = React.useRef<string | null>(null);
  const roomJoinedRef = React.useRef<boolean>(false);
  const realtimeRef = React.useRef<RealtimeAdapters | null>(null);
  const mediaSourceRef = React.useRef<MediaSource | null>(null);
  const autoTimerRef = React.useRef<number | null>(null);
  const flashTimerRef = React.useRef<number | null>(null);
  const activeSessionIdRef = React.useRef<string | null>(initialSessionId);
  const selectedShotSessionIdRef = React.useRef<string | null>(null);
  const forceNewSessionRef = React.useRef<boolean>(false);
  const pendingAutoRoundsRef = React.useRef<Map<string, number>>(new Map());
  const startedRequestIdsRef = React.useRef<Set<string>>(new Set());
  const sessionCountedRef = React.useRef<boolean>(false);
  const syncedSettingsRef = React.useRef<RoomSyncSettings>({
    ...initialRoomSettings,
    roomMode: initialRoomSettings?.roomMode ?? mode,
    flowStep: initialRoomSettings?.flowStep ?? initialStep,
    admittedIdentities:
      initialRoomSettings?.admittedIdentities ??
      (resolvedInitialHostId ? [resolvedInitialHostId] : []),
    maxSessions: initialRoomSettings?.maxSessions ?? null,
    completedSessions: initialRoomSettings?.completedSessions ?? 0,
    framePresetId: initialFrameId,
    effectId: initialRoomSettings?.effectId ?? "original",
    readyResetNonce: initialRoomSettings?.readyResetNonce ?? 0,
  });
  const rawRoomSettingsRef = React.useRef<Record<string, unknown>>(
    sanitizeRoomSettingsRecord(initialRawRoomSettings),
  );
  const readyResetNonceRef = React.useRef<number>(initialRoomSettings?.readyResetNonce ?? 0);
  const shotSyncRevisionRef = React.useRef<number>(initialRoomSettings?.shotSync?.revision ?? 0);
  const settingsPersistQueueRef = React.useRef<Promise<void>>(Promise.resolve());
  const pendingHostPersistCountRef = React.useRef<number>(0);
  const participantsRef = React.useRef<readonly RoomParticipant[]>(participants);
  const knownParticipantIdsRef = React.useRef<Set<string>>(
    new Set(participants.map((participant) => participant.identity)),
  );
  const localReadyRef = React.useRef<boolean>(localReady);
  const selectedFrameIdRef = React.useRef<FrameLayoutKind>(selectedFrameId);
  const shotHistoryRef = React.useRef<ShotHistoryState>(shotHistory);
  const countdownRef = React.useRef<ActiveCountdownState | null>(countdown);

  const permissions = React.useMemo(
    () =>
      resolveRoomPermissions({
        userId: currentIdentity,
        hostId: hostIdentity,
      }),
    [currentIdentity, hostIdentity],
  );

  const activeRole: ParticipantRole = permissions.canManageRoom ? "host" : "member";

  const { admitted: admittedParticipants, pending: pendingParticipants } = React.useMemo(
    () => partitionRoomParticipants(participants, hostIdentity, admittedIdentities),
    [admittedIdentities, hostIdentity, participants],
  );

  const isSelfAdmitted = React.useMemo(
    () =>
      permissions.canManageRoom ||
      isParticipantAdmitted(currentIdentity, hostIdentity, admittedIdentities),
    [admittedIdentities, currentIdentity, hostIdentity, permissions.canManageRoom],
  );
  const isSelfAdmittedRef = React.useRef<boolean>(isSelfAdmitted);

  React.useEffect(() => {
    isSelfAdmittedRef.current = isSelfAdmitted;
  }, [isSelfAdmitted]);

  React.useEffect(() => {
    participantsRef.current = admittedParticipants;
  }, [admittedParticipants]);

  React.useEffect(() => {
    localReadyRef.current = localReady;
  }, [localReady]);

  React.useEffect(() => {
    selectedFrameIdRef.current = selectedFrameId;
  }, [selectedFrameId]);

  React.useEffect(() => {
    shotHistoryRef.current = shotHistory;
  }, [shotHistory]);

  React.useEffect(() => {
    countdownRef.current = countdown;
  }, [countdown]);

  const [cameraActive, setCameraActive] = React.useState(false);
  const [isVirtualCamera, setIsVirtualCamera] = React.useState(false);
  const [cameraStreamVersion, setCameraStreamVersion] = React.useState(0);
  const [cameraLoading, setCameraLoading] = React.useState(false);
  const [cameraErrorReason, setCameraErrorReason] =
    React.useState<CameraPermissionErrorReason | null>(initialCameraErrorReason);
  const [micEnabled, setMicEnabled] = React.useState(true);
  const cameraActiveRef = React.useRef(cameraActive);
  const allowVirtualCamera = canUseVirtualTestCamera();

  React.useEffect(() => {
    cameraActiveRef.current = cameraActive;
  }, [cameraActive]);

  const activeFrame = React.useMemo(
    () => resolveValidFrameForParticipantCount(selectedFrameId, admittedParticipants.length),
    [admittedParticipants.length, selectedFrameId],
  );

  // Never show solo mode for a joined member or a multi-participant room.
  const effectiveMode: RoomMode = React.useMemo(() => {
    if (admittedParticipants.length <= 1 && activeRole === "host" && roomMode === "solo") {
      return "solo";
    }
    return "group";
  }, [activeRole, admittedParticipants.length, roomMode]);

  const readyCount = React.useMemo(
    () =>
      admittedParticipants.filter((participant) => Boolean(readyByIdentity[participant.identity]))
        .length,
    [admittedParticipants, readyByIdentity],
  );

  const camEnabledByIdentity = React.useMemo<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    for (const participant of admittedParticipants) {
      const id = participant.identity;
      if (id === currentIdentity) {
        map[id] = cameraActive;
      } else {
        map[id] =
          Boolean(remoteTracksByIdentity[id]) ||
          (!useRealBackend && Boolean(syncedCamEnabledByIdentity[id]));
      }
    }
    return map;
  }, [
    admittedParticipants,
    cameraActive,
    currentIdentity,
    remoteTracksByIdentity,
    syncedCamEnabledByIdentity,
    useRealBackend,
  ]);

  const handleRegisterTileVideo = React.useCallback(
    (identity: string, element: HTMLVideoElement | null) => {
      if (element) {
        tileVideoElementsRef.current.set(identity, element);
        if (
          identity === currentIdentity &&
          cameraActiveRef.current &&
          streamRef.current &&
          element.srcObject !== streamRef.current
        ) {
          element.srcObject = streamRef.current;
          if (typeof element.play === "function") {
            void element.play().catch(() => {});
          }
        }
      } else {
        tileVideoElementsRef.current.delete(identity);
      }
    },
    [currentIdentity],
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
    pendingAutoRoundsRef.current.clear();
  }, []);

  const publishLiveLocalVideoTrack = React.useCallback(
    async (
      adapters: RealtimeAdapters,
      track: MediaStreamTrack,
      options?: { force?: boolean; notifyOnError?: boolean },
    ): Promise<void> => {
      if (track.readyState !== "live") return;
      if (publishInFlightTrackIdRef.current === track.id) {
        return;
      }
      if (!options?.force && publishedTrackIdRef.current === track.id) {
        return;
      }
      publishInFlightTrackIdRef.current = track.id;
      try {
        await adapters.room.publishTrack(track);
        const stillLive = streamRef.current
          ?.getVideoTracks()
          .some((item) => item === track && item.readyState === "live");
        if (stillLive && cameraActiveRef.current) {
          publishedTrackIdRef.current = track.id;
        }
      } catch (error) {
        if (publishedTrackIdRef.current === track.id) {
          publishedTrackIdRef.current = null;
        }
        if (
          options?.notifyOnError &&
          useRealBackend &&
          roomJoinedRef.current &&
          cameraActiveRef.current
        ) {
          toast({
            title: "Chưa phát được video lên LiveKit",
            description:
              error instanceof Error
                ? error.message
                : "Kiểm tra kết nối LiveKit và quyền phát camera.",
            variant: "destructive",
          });
        }
      } finally {
        if (publishInFlightTrackIdRef.current === track.id) {
          publishInFlightTrackIdRef.current = null;
        }
      }
    },
    [toast, useRealBackend],
  );

  const ensureActiveCameraPublished = React.useCallback(
    (adapters: RealtimeAdapters, options?: { force?: boolean }) => {
      if (!cameraActiveRef.current) return;
      const liveVideoTrack = streamRef.current
        ?.getVideoTracks()
        .find((track) => track.readyState === "live");
      if (!liveVideoTrack) return;
      void publishLiveLocalVideoTrack(adapters, liveVideoTrack, options);
    },
    [publishLiveLocalVideoTrack],
  );

  const stopLocalMediaResources = React.useCallback(() => {
    const stopVirtual = virtualCameraStopRef.current;
    virtualCameraStopRef.current = null;
    stopVirtual?.();

    const stream = streamRef.current;
    streamRef.current = null;
    publishedTrackIdRef.current = null;
    publishInFlightTrackIdRef.current = null;
    if (stream) {
      for (const track of stream.getTracks()) {
        if (track.readyState !== "ended") {
          track.stop();
        }
      }
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopCamera = React.useCallback(() => {
    const previousVideoTrack = streamRef.current?.getVideoTracks()[0] ?? null;
    stopLocalMediaResources();
    cameraActiveRef.current = false;
    setCameraActive(false);
    setIsVirtualCamera(false);
    setSyncedCamEnabledByIdentity((previous) => ({ ...previous, [currentIdentity]: false }));
    if (useRealBackend) {
      const adapters = realtimeRef.current;
      if (adapters) {
        if (previousVideoTrack && roomJoinedRef.current) {
          // Guarantee LiveKit unpublishes the stopped video track even if track.stop() could not be intercepted.
          void adapters.room.publishTrack(previousVideoTrack).catch(() => {});
        }
        setRemoteTracksByIdentity((previous) =>
          mergeStableRemoteVideoTracks(previous, adapters.room.remoteTracks(), currentIdentity),
        );
      } else {
        setRemoteTracksByIdentity({});
      }
      return;
    }
    setMockRoomCamEnabled(normalizedRoomId, currentIdentity, false);
    void realtimeRef.current?.bus.send({ type: "ROOM_CHANGED" }).catch(() => {});
  }, [currentIdentity, normalizedRoomId, stopLocalMediaResources, useRealBackend]);

  const startCountdown = React.useCallback(
    (
      payload: { sessionId: string; requestId: string; round: number; delayMs: number },
      autoRemainingRounds = 0,
    ) => {
      if (startedRequestIdsRef.current.has(payload.requestId)) {
        return;
      }
      startedRequestIdsRef.current.add(payload.requestId);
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

  const applySyncedRoomSettings = React.useCallback(
    (incoming: RoomSyncSettings) => {
      // Skip applying stale remote snapshots while this host has a local PATCH in flight.
      if (pendingHostPersistCountRef.current > 0) {
        return;
      }

      syncedSettingsRef.current = mergeMonotonicRoomSyncSettings(
        syncedSettingsRef.current,
        incoming,
      );

      if (incoming.roomMode) {
        setRoomMode(incoming.roomMode);
      }

      if (incoming.admittedIdentities !== undefined) {
        setAdmittedIdentities(incoming.admittedIdentities);
      }

      if ("maxSessions" in incoming && incoming.maxSessions !== undefined) {
        setMaxSessions(incoming.maxSessions);
      }

      if (typeof incoming.completedSessions === "number") {
        setCompletedSessions((current) => Math.max(current, incoming.completedSessions ?? 0));
      }

      if (incoming.flowStep) {
        if (incoming.flowStep !== "result") {
          sessionCountedRef.current = false;
          setStripDecision("pending");
          setSavedDraftId(null);
        }
        setStep(incoming.flowStep);
      }

      if (incoming.framePresetId) {
        const nextFrameId = incoming.framePresetId;
        if (selectedFrameIdRef.current !== nextFrameId) {
          const nextPreset = getRoomFramePreset(nextFrameId);
          selectedFrameIdRef.current = nextFrameId;
          setSelectedFrameId(nextFrameId);
          setShotHistory((prev) => {
            const updated = applyFrameChangeToShots(prev, nextPreset.manifest.slots.length);
            shotHistoryRef.current = updated;
            return updated;
          });
        }
      }

      if (incoming.effectId) {
        setActiveEffectId(incoming.effectId);
      }

      if (
        typeof incoming.readyResetNonce === "number" &&
        incoming.readyResetNonce > readyResetNonceRef.current
      ) {
        readyResetNonceRef.current = incoming.readyResetNonce;
        localReadyRef.current = false;
        setLocalReady(false);
        setReadyByIdentity((previous) =>
          resetReadyMapForParticipants(participantsRef.current, currentIdentity, previous),
        );
        const adapters = realtimeRef.current;
        if (adapters) {
          void adapters.bus.send({ type: "READY", payload: { ready: false } }).catch(() => {
            // Best-effort READY reset broadcast.
          });
        }
      }

      if (incoming.shotSync && incoming.shotSync.revision > shotSyncRevisionRef.current) {
        shotSyncRevisionRef.current = incoming.shotSync.revision;
        const syncAction = incoming.shotSync;
        const activeSlotCount = getRoomFramePreset(selectedFrameIdRef.current).manifest.slots
          .length;
        setShotHistory((previous) => {
          const updated = applyRemoteShotSync(previous, syncAction);
          shotHistoryRef.current = updated;
          return updated;
        });
        setStep((currentStep) =>
          resolveStepAfterRemoteShotSync(currentStep, syncAction, activeSlotCount),
        );
        if (syncAction.kind === "retake-all") {
          clearScheduledTimers();
          setCountdown(null);
          setRoundCounter(1);
          sessionCountedRef.current = false;
          setStripDecision("pending");
          setSavedDraftId(null);
        }
      }
    },
    [clearScheduledTimers, currentIdentity],
  );

  const persistAndBroadcastHostSettings = React.useCallback(
    async (patch: Partial<RoomSyncSettings>) => {
      const merged: RoomSyncSettings = {
        ...syncedSettingsRef.current,
        ...patch,
      };
      syncedSettingsRef.current = merged;

      if (typeof merged.readyResetNonce === "number") {
        readyResetNonceRef.current = Math.max(readyResetNonceRef.current, merged.readyResetNonce);
      }
      if (merged.shotSync) {
        shotSyncRevisionRef.current = Math.max(
          shotSyncRevisionRef.current,
          merged.shotSync.revision,
        );
      }

      if (useRealBackend) {
        // Serialize PATCH writes so rapid host actions never overwrite DB out of order.
        pendingHostPersistCountRef.current += 1;
        const persistTask = settingsPersistQueueRef.current
          .then(async () => {
            const latest = syncedSettingsRef.current;
            let baseRawSettings = rawRoomSettingsRef.current;
            // Read the latest DB rooms.settings right before patching so keys written by other modules are preserved.
            const supabase = createRoomBrowserSupabaseClient();
            if (supabase) {
              const { data: freshRoom, error: freshError } = await supabase
                .from("rooms")
                .select("settings")
                .eq("id", normalizedRoomId)
                .maybeSingle();
              if (!freshError && freshRoom) {
                baseRawSettings = sanitizeRoomSettingsRecord(freshRoom.settings);
                rawRoomSettingsRef.current = baseRawSettings;
              }
            }
            // Preserve unrelated keys written by other modules because k405_patch_room replaces rooms.settings.
            const settingsPayload = mergeRoomSettingsForPatch(baseRawSettings, latest);
            const result = await updateRoomSettingsAction(normalizedRoomId, settingsPayload);
            if (result.ok) {
              rawRoomSettingsRef.current = sanitizeRoomSettingsRecord(result.data.settings);
            } else {
              toast({
                title: `Chưa đồng bộ được cấu hình room (${result.status})`,
                description: result.message,
                variant: "destructive",
              });
            }
            try {
              await realtimeRef.current?.bus.send({ type: "ROOM_CHANGED" });
            } catch {
              // DB state already updated; peers sync on next room event.
            }
          })
          .finally(() => {
            pendingHostPersistCountRef.current = Math.max(
              0,
              pendingHostPersistCountRef.current - 1,
            );
          });
        settingsPersistQueueRef.current = persistTask.catch(() => {});
        await persistTask;
        return;
      }

      setMockRoomMetadata(normalizedRoomId, {
        ...(merged.roomMode ? { roomMode: merged.roomMode } : {}),
        ...(merged.flowStep ? { flowStep: merged.flowStep } : {}),
        ...(merged.admittedIdentities !== undefined
          ? { admittedIdentities: merged.admittedIdentities }
          : {}),
        ...("maxSessions" in merged && merged.maxSessions !== undefined
          ? { maxSessions: merged.maxSessions }
          : {}),
        ...(merged.completedSessions !== undefined
          ? { completedSessions: merged.completedSessions }
          : {}),
        ...(merged.framePresetId ? { selectedFrameId: merged.framePresetId } : {}),
        ...(merged.effectId ? { activeEffectId: merged.effectId } : {}),
        ...(merged.readyResetNonce !== undefined
          ? { readyResetNonce: merged.readyResetNonce, readyByIdentity: {} }
          : {}),
        ...(merged.shotSync !== undefined ? { shotSync: merged.shotSync } : {}),
      });

      try {
        await realtimeRef.current?.bus.send({ type: "ROOM_CHANGED" });
      } catch {
        // Mock store already updated state locally.
      }
    },
    [normalizedRoomId, toast, useRealBackend],
  );

  const refreshRealRoomState = React.useCallback(async (): Promise<boolean> => {
    const supabase = createRoomBrowserSupabaseClient();
    if (!supabase) return true;

    const [roomRes, memberRes] = await Promise.all([
      supabase
        .from("rooms")
        .select("host_id,status,settings")
        .eq("id", normalizedRoomId)
        .maybeSingle(),
      supabase
        .from("room_members")
        .select("kicked_at")
        .eq("room_id", normalizedRoomId)
        .eq("user_id", currentIdentity)
        .maybeSingle(),
    ]);

    if (roomRes.error || memberRes.error) {
      return true;
    }

    if (memberRes.data?.kicked_at) {
      setIsKickedSelf(true);
      return false;
    }

    if (!roomRes.data) {
      return false;
    }

    setHostIdentity(roomRes.data.host_id ?? null);
    setIsRoomLocked(roomRes.data.status === "locked");
    setIsRoomEnded(roomRes.data.status === "ended");
    const rawSettings = sanitizeRoomSettingsRecord(roomRes.data.settings);
    rawRoomSettingsRef.current = rawSettings;
    applySyncedRoomSettings(parseRoomSyncSettings(rawSettings));
    return roomRes.data.status !== "ended";
  }, [applySyncedRoomSettings, currentIdentity, normalizedRoomId]);

  // Connect to RoomPort, RoomBus, and MediaSource through createAdapterSelector.
  React.useEffect(() => {
    if (isKickedSelf || isRoomEnded) {
      return;
    }

    let active = true;

    if (isMockRealtime) {
      if (initialRole === "host") {
        setMockRoomHostIdentity(normalizedRoomId, currentIdentity);
        setMockRoomMode(normalizedRoomId, mode);
      } else if (!getMockRoomHostIdentity(normalizedRoomId) && resolvedInitialHostId) {
        setMockRoomHostIdentity(normalizedRoomId, resolvedInitialHostId);
      }
    }

    const realFactories = createRealAdapterFactories();
    const selector = createAdapterSelector(adapterConfig, {
      ...realFactories,
      ...(isMockRealtime
        ? {
            mockRealtime: {
              identity: currentIdentity,
              getHostIdentity: getMockRoomHostIdentity,
              onRoomStateChanged: subscribeMockRoomMetadata,
            },
          }
        : {}),
    });

    const adapters = injectedRealtime ?? selector.getRealtime();
    const media = injectedMediaSource ?? selector.getMediaSource();
    realtimeRef.current = adapters;
    mediaSourceRef.current = media;

    const syncRemoteTracks = () => {
      if (!active) return;
      setRemoteTracksByIdentity((previous) =>
        mergeStableRemoteVideoTracks(previous, adapters.room.remoteTracks(), currentIdentity),
      );
      if (roomJoinedRef.current) {
        ensureActiveCameraPublished(adapters);
      }
    };

    const handleNewParticipantsReadySync = (nextParticipants: readonly RoomParticipant[]) => {
      const newlyJoined = detectNewlyJoinedParticipantIds(
        knownParticipantIdsRef.current,
        nextParticipants,
        currentIdentity,
      );
      knownParticipantIdsRef.current = new Set(
        nextParticipants.map((participant) => participant.identity),
      );
      if (newlyJoined.length > 0 && localReadyRef.current) {
        void adapters.bus.send({ type: "READY", payload: { ready: true } }).catch(() => {});
      }
    };

    const syncMockSnapshot = () => {
      if (!active) return;
      const meta = getMockRoomMetadata(normalizedRoomId);
      const kickedSet = new Set(meta.kickedIdentities);
      const liveParticipants = adapters.room
        .participants()
        .filter((participant) => !kickedSet.has(participant.identity));

      setHostIdentity(meta.hostIdentity ?? resolvedInitialHostId);
      setIsRoomLocked(meta.isLocked);
      setSyncedCamEnabledByIdentity({ ...meta.camEnabledByIdentity });
      if (Object.keys(meta.readyByIdentity).length > 0) {
        setReadyByIdentity((previous) => ({
          ...previous,
          ...meta.readyByIdentity,
          [currentIdentity]: localReadyRef.current,
        }));
      }
      applySyncedRoomSettings({
        ...(meta.roomMode ? { roomMode: meta.roomMode } : {}),
        ...(meta.flowStep ? { flowStep: meta.flowStep } : {}),
        admittedIdentities: meta.admittedIdentities,
        maxSessions: meta.maxSessions,
        completedSessions: meta.completedSessions,
        ...(meta.selectedFrameId ? { framePresetId: meta.selectedFrameId } : {}),
        effectId: meta.activeEffectId,
        readyResetNonce: meta.readyResetNonce,
        ...(meta.shotSync ? { shotSync: meta.shotSync } : {}),
      });

      if (kickedSet.has(currentIdentity)) {
        setIsKickedSelf(true);
        void adapters.room.leave();
        return;
      }
      if (liveParticipants.length > 0) {
        setParticipants(liveParticipants);
        handleNewParticipantsReadySync(liveParticipants);
      }
      syncRemoteTracks();
    };

    const syncRealParticipants = () => {
      if (!active) return;
      const liveParticipants = adapters.room.participants();
      if (liveParticipants.length === 0) {
        const wasJoined = roomJoinedRef.current;
        roomJoinedRef.current = false;
        publishedTrackIdRef.current = null;
        if (wasJoined) {
          void refreshRealRoomState();
        }
      } else {
        roomJoinedRef.current = true;
        setParticipants(liveParticipants);
        const liveHost = liveParticipants.find((item) => item.attributes.role === "host");
        if (liveHost) {
          setHostIdentity(liveHost.identity);
        }
        handleNewParticipantsReadySync(liveParticipants);
        if (isSelfAdmittedRef.current) {
          ensureActiveCameraPublished(adapters);
        }
      }
      syncRemoteTracks();
    };

    const syncSnapshot = useRealBackend ? syncRealParticipants : syncMockSnapshot;

    const unsubscribers: Unsubscribe[] = [
      adapters.room.onParticipantsChanged(syncSnapshot),
      adapters.room.onRemoteTracksChanged(syncRemoteTracks),
      ...(!useRealBackend ? [subscribeMockRoomMetadata(normalizedRoomId, syncMockSnapshot)] : []),
      adapters.bus.on("READY", (payload, sender) => {
        if (!active) return;
        setReadyByIdentity((previous) => ({ ...previous, [sender.identity]: payload.ready }));
      }),
      adapters.bus.on("START_SHOT", (payload, sender) => {
        if (!active) return;
        const queuedAutoRounds = pendingAutoRoundsRef.current.get(payload.requestId) ?? 0;
        pendingAutoRoundsRef.current.delete(payload.requestId);
        setStep("capture");
        startCountdown(payload, queuedAutoRounds);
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
        if (!active) return;
        if (!useRealBackend) {
          syncMockSnapshot();
          return;
        }
        void refreshRealRoomState().then((stillInRoom) => {
          if (!active) return;
          if (!stillInRoom) {
            void adapters.room.leave().catch(() => {});
          } else {
            syncRealParticipants();
          }
        });
      }),
    ];

    void adapters.room
      .join({ roomId: normalizedRoomId })
      .then(() => {
        if (!active) return;
        roomJoinedRef.current = true;
        publishedTrackIdRef.current = null;
        setConnectionError(null);
        syncSnapshot();
        // Publish local video track only if admitted and camera is already active.
        if (isSelfAdmittedRef.current) {
          ensureActiveCameraPublished(adapters, { force: true });
        }
        if (useRealBackend) {
          void refreshRealRoomState().then((stillInRoom) => {
            if (active && stillInRoom && initialRole === "host") {
              const currentAdmitted = syncedSettingsRef.current.admittedIdentities ?? [];
              if (
                !currentAdmitted.includes(currentIdentity) ||
                !syncedSettingsRef.current.roomMode
              ) {
                void persistAndBroadcastHostSettings({
                  roomMode: mode,
                  admittedIdentities: currentAdmitted.includes(currentIdentity)
                    ? currentAdmitted
                    : [...currentAdmitted, currentIdentity],
                });
              }
            }
          });
        }
      })
      .catch((error) => {
        if (!active) return;
        if (!useRealBackend) {
          return;
        }
        const described = describeConnectionError(error);
        if (described.status === 403) {
          void refreshRealRoomState();
        }
        setConnectionError(described);
        toast({
          title: described.title,
          description: described.message,
          variant: "destructive",
        });
      });

    return () => {
      active = false;
      roomJoinedRef.current = false;
      clearScheduledTimers();
      realtimeRef.current = null;
      mediaSourceRef.current = null;
      stopCamera();
      setRemoteTracksByIdentity({});
      for (const unsubscribe of unsubscribers) {
        unsubscribe();
      }
      void adapters.room.leave().catch(() => {
        // Ignore teardown leave errors.
      });
    };
  }, [
    adapterConfig,
    applySyncedRoomSettings,
    clearScheduledTimers,
    currentIdentity,
    ensureActiveCameraPublished,
    initialRole,
    injectedMediaSource,
    injectedRealtime,
    isKickedSelf,
    isMockRealtime,
    isRoomEnded,
    mode,
    normalizedRoomId,
    persistAndBroadcastHostSettings,
    reconnectNonce,
    refreshRealRoomState,
    resolvedInitialHostId,
    startCountdown,
    stopCamera,
    toast,
    useRealBackend,
  ]);

  // Remove ended remote media tracks promptly if a remote peer stops their camera.
  React.useEffect(() => {
    const entries = Object.entries(remoteTracksByIdentity);
    if (entries.length === 0) return;

    const cleanups: Array<() => void> = [];
    for (const [identity, remoteTrack] of entries) {
      const mediaTrack = remoteTrack.track;
      const onEnded = () => {
        setRemoteTracksByIdentity((previous) => {
          if (previous[identity]?.trackId !== remoteTrack.trackId) {
            return previous;
          }
          const next = { ...previous };
          delete next[identity];
          return next;
        });
      };
      if (typeof mediaTrack.addEventListener === "function") {
        mediaTrack.addEventListener("ended", onEnded);
        cleanups.push(() => mediaTrack.removeEventListener("ended", onEnded));
      }
    }

    return () => {
      for (const cleanup of cleanups) {
        cleanup();
      }
    };
  }, [remoteTracksByIdentity]);

  // Keep local video element srcObject synchronized across step transitions and camera toggles.
  React.useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    const desiredStream = cameraActive ? streamRef.current : null;
    if (element.srcObject !== desiredStream) {
      element.srcObject = desiredStream;
    }
    if (desiredStream && element.paused && typeof element.play === "function") {
      void element.play().catch(() => {
        // Autoplay promise rejection is safe to ignore on muted inline previews.
      });
    }
  }, [cameraActive, cameraStreamVersion, step, participants.length]);

  // Resilient fallback poll in real mode while a member is waiting for host approval or rejection,
  // in case a LiveKit ROOM_CHANGED data packet arrived before the member finished subscribing.
  React.useEffect(() => {
    if (
      !useRealBackend ||
      isSelfAdmitted ||
      isKickedSelf ||
      isRoomEnded ||
      connectionError !== null ||
      typeof window === "undefined"
    ) {
      return;
    }

    const interval = window.setInterval(() => {
      void refreshRealRoomState();
    }, 4000);

    return () => {
      window.clearInterval(interval);
    };
  }, [
    connectionError,
    isKickedSelf,
    isRoomEnded,
    isSelfAdmitted,
    refreshRealRoomState,
    useRealBackend,
  ]);

  // Derive effective effect so Merge automatically falls back when solo or < 2 admitted participants.
  const effectiveEffectId = React.useMemo<BoothEffectId>(() => {
    const mergeOption = BOOTH_EFFECTS.find((item) => item.id === "merge");
    if (
      activeEffectId === "merge" &&
      mergeOption &&
      !isEffectSelectable(mergeOption, effectiveMode, admittedParticipants.length, true)
    ) {
      return "original";
    }
    return activeEffectId;
  }, [activeEffectId, admittedParticipants.length, effectiveMode]);

  const camEnabledByIdentityRef = React.useRef(camEnabledByIdentity);
  const effectiveEffectIdRef = React.useRef(effectiveEffectId);
  const hostIdentityRef = React.useRef(hostIdentity);
  const activeFrameSlotsRef = React.useRef(activeFrame.manifest.slots.length);
  const canStartShotRef = React.useRef(permissions.canStartShot);

  React.useEffect(() => {
    camEnabledByIdentityRef.current = camEnabledByIdentity;
  }, [camEnabledByIdentity]);

  React.useEffect(() => {
    effectiveEffectIdRef.current = effectiveEffectId;
  }, [effectiveEffectId]);

  React.useEffect(() => {
    hostIdentityRef.current = hostIdentity;
  }, [hostIdentity]);

  React.useEffect(() => {
    activeFrameSlotsRef.current = activeFrame.manifest.slots.length;
  }, [activeFrame.manifest.slots.length]);

  React.useEffect(() => {
    canStartShotRef.current = permissions.canStartShot;
  }, [permissions.canStartShot]);

  const ensureRealShotSession = React.useCallback(async (): Promise<string | null> => {
    let sessionId = activeSessionIdRef.current;
    if (!sessionId) {
      const supabase = createRoomBrowserSupabaseClient();
      if (!supabase) {
        toast({
          title: "Thiếu cấu hình Supabase",
          description: "Cần NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
          variant: "destructive",
        });
        return null;
      }

      const mustCreateFresh = forceNewSessionRef.current;
      let existingId: string | null = null;
      if (!mustCreateFresh) {
        const { data: existing } = await supabase
          .from("sessions")
          .select("id")
          .eq("room_id", normalizedRoomId)
          .is("ended_at", null)
          .not("started_at", "is", null)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        existingId = existing?.id ?? null;
      }

      if (existingId) {
        sessionId = existingId;
      } else {
        const { data: created, error: createError } = await supabase
          .from("sessions")
          .insert({
            room_id: normalizedRoomId,
            started_at: new Date().toISOString(),
          })
          .select("id")
          .single();

        if (createError || !created?.id) {
          toast({
            title: "Không thể khởi tạo session chụp",
            description: createError?.message ?? "Kiểm tra quyền host trên Supabase.",
            variant: "destructive",
          });
          return null;
        }
        sessionId = created.id;
        forceNewSessionRef.current = false;
      }
      activeSessionIdRef.current = sessionId;
    }

    if (sessionId && selectedShotSessionIdRef.current !== sessionId) {
      const selectRes = await selectShotSessionAction(normalizedRoomId, sessionId);
      if (!selectRes.ok) {
        toast({
          title: `Không thể chọn session chụp (${selectRes.status})`,
          description: selectRes.message,
          variant: "destructive",
        });
        return null;
      }
      selectedShotSessionIdRef.current = sessionId;
    }

    return sessionId;
  }, [normalizedRoomId, toast]);

  const dispatchStartShot = React.useCallback(
    async (round: number, autoRemainingRounds: number) => {
      const adapters = realtimeRef.current;
      if (!permissions.canStartShot || !cameraActive || !adapters) return;

      let sessionId = `session-${normalizedRoomId}`;
      if (useRealBackend) {
        const realSessionId = await ensureRealShotSession();
        if (!realSessionId) return;
        sessionId = realSessionId;
      }

      const requestId = createUniqueUuid();
      const payload = {
        sessionId,
        requestId,
        round,
        delayMs: COUNTDOWN_DELAY_MS,
      };
      const event: RoomEvent = { type: "START_SHOT", payload };

      pendingAutoRoundsRef.current.set(requestId, autoRemainingRounds);
      try {
        await adapters.bus.send(event);
        startCountdown(payload, autoRemainingRounds);
      } catch (error) {
        pendingAutoRoundsRef.current.delete(requestId);
        const status = parseHttpStatusFromError(error);
        toast({
          title: status ? `Không thể bắt đầu countdown (${status})` : "Không thể bắt đầu countdown",
          description: error instanceof Error ? error.message : "Chỉ host mới được bắt đầu chụp.",
          variant: "destructive",
        });
      }
    },
    [
      cameraActive,
      ensureRealShotSession,
      normalizedRoomId,
      permissions.canStartShot,
      startCountdown,
      toast,
      useRealBackend,
    ],
  );

  // Drive synchronized countdown ticks once per requestId without recreating the interval every tick.
  const activeCountdownRequestId = countdown?.requestId ?? null;
  React.useEffect(() => {
    if (!activeCountdownRequestId || typeof window === "undefined") return;

    const timer = window.setInterval(() => {
      const activeCountdown = countdownRef.current;
      if (!activeCountdown || activeCountdown.requestId !== activeCountdownRequestId) {
        window.clearInterval(timer);
        return;
      }

      const remaining = Math.max(0, activeCountdown.endsAt - Date.now());
      if (remaining > 0) {
        setCountdown((current) =>
          current && current.requestId === activeCountdownRequestId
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

      const currentParticipants = participantsRef.current;
      const currentCameraMap = camEnabledByIdentityRef.current;
      const currentEffect = effectiveEffectIdRef.current;
      const gridLayout = computeBoothCameraGrid(
        currentParticipants,
        hostIdentityRef.current,
        currentCameraMap,
      );
      const snapshotUrl = captureBoothGridDataUrl(
        gridLayout,
        tileVideoElementsRef.current,
        currentCameraMap,
      );
      const shotTiles: CapturedShotTile[] = gridLayout.tiles.map((tile) => ({
        identity: tile.participant.identity,
        role: tile.isHost ? "host" : "member",
        cameraActive: Boolean(currentCameraMap[tile.participant.identity]),
        colStart: tile.colStart,
        rowStart: tile.rowStart,
        colSpan: tile.colSpan,
        rowSpan: tile.rowSpan,
        isFeaturedHost: tile.isFeaturedHost,
      }));

      const totalSlots = activeFrameSlotsRef.current;
      const nextRound = activeCountdown.round + 1;
      setRoundCounter(nextRound);

      const projectedShotCount = Math.min(shotHistoryRef.current.shots.length + 1, totalSlots);
      setShotHistory((previous) => {
        const newShot: CapturedShot = {
          id: createUniqueUuid(),
          round: activeCountdown.round,
          slotIndex: previous.shots.length,
          capturedAt: formatShotTime(),
          effectId: currentEffect,
          dataUrl: snapshotUrl,
          participantCount: currentParticipants.length,
          gridCols: gridLayout.cols,
          gridRows: gridLayout.rows,
          tiles: shotTiles,
        };
        const updated = appendCapturedShot(previous, newShot, totalSlots);
        shotHistoryRef.current = updated;
        return updated;
      });

      const adapters = realtimeRef.current;
      if (adapters) {
        void adapters.bus
          .send({ type: "SHOT_UPLOADED", payload: { round: activeCountdown.round } })
          .catch(() => {
            // Ignore send failures if room closed right after capture.
          });
      }

      if (
        activeCountdown.autoRemainingRounds > 0 &&
        projectedShotCount < totalSlots &&
        canStartShotRef.current &&
        cameraActiveRef.current
      ) {
        autoTimerRef.current = window.setTimeout(() => {
          autoTimerRef.current = null;
          void dispatchStartShot(nextRound, activeCountdown.autoRemainingRounds - 1);
        }, AUTO_CAPTURE_GAP_MS);
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [activeCountdownRequestId, dispatchStartShot]);

  const requestCamera = React.useCallback(async (): Promise<boolean> => {
    if (!isSelfAdmittedRef.current) {
      return false;
    }
    const media = mediaSourceRef.current;
    if (!media) {
      setCameraErrorReason("unknown");
      return false;
    }

    stopLocalMediaResources();
    setCameraLoading(true);
    setCameraErrorReason(null);
    try {
      const stream = await media.getStream({
        video: { width: 640, height: 360, frameRate: 24 },
      });
      streamRef.current = stream;
      cameraActiveRef.current = true;
      setIsVirtualCamera(false);
      setCameraActive(true);
      setCameraStreamVersion((version) => version + 1);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        if (typeof videoRef.current.play === "function") {
          void videoRef.current.play().catch(() => {});
        }
      }
      setSyncedCamEnabledByIdentity((previous) => ({ ...previous, [currentIdentity]: true }));

      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack && realtimeRef.current && roomJoinedRef.current) {
        await publishLiveLocalVideoTrack(realtimeRef.current, videoTrack, { notifyOnError: true });
      }
      if (!useRealBackend) {
        setMockRoomCamEnabled(normalizedRoomId, currentIdentity, true);
        void realtimeRef.current?.bus.send({ type: "ROOM_CHANGED" }).catch(() => {});
      }
      return true;
    } catch (error) {
      stopCamera();
      const reason = resolveCameraErrorReason(error);
      setCameraErrorReason(reason);
      toast({
        title: "Chưa mở được camera",
        description: "Mở hộp thoại hướng dẫn cấp quyền camera và bấm thử lại.",
        variant: "destructive",
      });
      return false;
    } finally {
      setCameraLoading(false);
    }
  }, [
    currentIdentity,
    normalizedRoomId,
    publishLiveLocalVideoTrack,
    stopCamera,
    stopLocalMediaResources,
    toast,
    useRealBackend,
  ]);

  const startVirtualCamera = React.useCallback(async (): Promise<boolean> => {
    if (!allowVirtualCamera || !isSelfAdmittedRef.current) {
      return false;
    }

    stopLocalMediaResources();
    setCameraLoading(true);
    setCameraErrorReason(null);
    try {
      const virtualCam = createVirtualCameraStream({
        identity: currentIdentity,
        role: activeRole,
      });
      virtualCameraStopRef.current = virtualCam.stop;
      streamRef.current = virtualCam.stream;
      cameraActiveRef.current = true;
      setIsVirtualCamera(true);
      setCameraActive(true);
      setCameraStreamVersion((version) => version + 1);
      if (videoRef.current) {
        videoRef.current.srcObject = virtualCam.stream;
        if (typeof videoRef.current.play === "function") {
          void videoRef.current.play().catch(() => {});
        }
      }
      setSyncedCamEnabledByIdentity((previous) => ({ ...previous, [currentIdentity]: true }));

      const [videoTrack] = virtualCam.stream.getVideoTracks();
      if (videoTrack && realtimeRef.current && roomJoinedRef.current) {
        await publishLiveLocalVideoTrack(realtimeRef.current, videoTrack, {
          force: true,
          notifyOnError: true,
        });
      }
      if (!useRealBackend) {
        setMockRoomCamEnabled(normalizedRoomId, currentIdentity, true);
        void realtimeRef.current?.bus.send({ type: "ROOM_CHANGED" }).catch(() => {});
      }
      toast({
        title: "Đã bật Camera giả lập (Test)",
        description: `Đang phát luồng canvas 15fps cho ${currentIdentity}.`,
        variant: "accent",
      });
      return true;
    } catch (error) {
      stopCamera();
      toast({
        title: "Không thể bật Camera giả lập (Test)",
        description:
          error instanceof Error
            ? error.message
            : "Trình duyệt không hỗ trợ canvas.captureStream().",
        variant: "destructive",
      });
      return false;
    } finally {
      setCameraLoading(false);
    }
  }, [
    activeRole,
    allowVirtualCamera,
    currentIdentity,
    normalizedRoomId,
    publishLiveLocalVideoTrack,
    stopCamera,
    stopLocalMediaResources,
    toast,
    useRealBackend,
  ]);

  const handleToggleCamera = React.useCallback(() => {
    if (cameraActive) {
      stopCamera();
      return;
    }
    void requestCamera();
  }, [cameraActive, requestCamera, stopCamera]);

  const handleStartVirtualCamera = React.useCallback(() => {
    void startVirtualCamera();
  }, [startVirtualCamera]);

  const handleToggleReady = React.useCallback(async () => {
    const previousReady = localReady;
    const nextReady = !previousReady;
    localReadyRef.current = nextReady;
    setLocalReady(nextReady);
    setReadyByIdentity((previous) => ({ ...previous, [currentIdentity]: nextReady }));

    if (!useRealBackend) {
      setMockRoomReady(normalizedRoomId, currentIdentity, nextReady);
    }

    const adapters = realtimeRef.current;
    if (!adapters) return;

    try {
      await adapters.bus.send({ type: "READY", payload: { ready: nextReady } });
      toast({
        title: nextReady ? "Bạn đã báo READY" : "Đã hủy trạng thái READY",
        description:
          effectiveMode === "solo"
            ? undefined
            : `Đồng bộ trạng thái tới các thành viên trong room ${displayRoomCode}.`,
        variant: nextReady ? "accent" : "default",
      });
    } catch (error) {
      if (!isMockRealtime) {
        localReadyRef.current = previousReady;
        setLocalReady(previousReady);
        setReadyByIdentity((previous) => ({ ...previous, [currentIdentity]: previousReady }));
        toast({
          title: "Chưa gửi được trạng thái READY",
          description:
            error instanceof Error ? error.message : "Chưa kết nối tới room realtime LiveKit.",
          variant: "destructive",
        });
      }
    }
  }, [
    currentIdentity,
    displayRoomCode,
    effectiveMode,
    isMockRealtime,
    localReady,
    normalizedRoomId,
    toast,
    useRealBackend,
  ]);

  /** Reset READY to `Chờ` (`ready: false`) and synchronize across RoomBus. */
  const resetReadyOnFrameAction = React.useCallback(
    async (options: {
      broadcastRoomReset: boolean;
      framePresetId?: FrameLayoutKind;
      flowStep?: RoomFlowStep;
    }) => {
      clearScheduledTimers();
      setCountdown(null);
      localReadyRef.current = false;
      setLocalReady(false);
      setReadyByIdentity((previous) =>
        options.broadcastRoomReset
          ? resetReadyMapForParticipants(participantsRef.current, currentIdentity, previous)
          : { ...previous, [currentIdentity]: false },
      );
      if (!useRealBackend && !options.broadcastRoomReset) {
        setMockRoomReady(normalizedRoomId, currentIdentity, false);
      }

      const adapters = realtimeRef.current;
      if (adapters) {
        try {
          await adapters.bus.send({ type: "READY", payload: { ready: false } });
        } catch {
          // Best-effort READY reset; room settings sync also informs peers.
        }
      }

      if (options.broadcastRoomReset && permissions.canManageRoom) {
        const mockNonce = !useRealBackend
          ? getMockRoomMetadata(normalizedRoomId).readyResetNonce
          : 0;
        const nextNonce =
          Math.max(
            readyResetNonceRef.current,
            syncedSettingsRef.current.readyResetNonce ?? 0,
            mockNonce,
          ) + 1;
        await persistAndBroadcastHostSettings({
          ...(options.flowStep ? { flowStep: options.flowStep } : {}),
          ...(options.framePresetId ? { framePresetId: options.framePresetId } : {}),
          readyResetNonce: nextNonce,
        });
      }
    },
    [
      clearScheduledTimers,
      currentIdentity,
      normalizedRoomId,
      permissions.canManageRoom,
      persistAndBroadcastHostSettings,
      useRealBackend,
    ],
  );

  const navigateTo = React.useCallback(
    (href: string) => {
      if (onNavigate) {
        onNavigate(href);
        return;
      }
      if (typeof window !== "undefined") {
        window.location.assign(href);
      }
    },
    [onNavigate],
  );

  // Host admits a waiting-room member into the main lobby (max 4 active participants total).
  const handleAcceptPending = React.useCallback(
    async (targetIdentity: string) => {
      if (!permissions.canManageRoom) return;
      const latestAdmitted = syncedSettingsRef.current.admittedIdentities ?? admittedIdentities;
      const alreadyAdmitted = admittedParticipants.some(
        (participant) => participant.identity === targetIdentity,
      );
      if (!alreadyAdmitted && !canAdmitMoreParticipants(admittedParticipants.length)) {
        toast({
          title: `Phòng đã đủ ${MAX_ROOM_PARTICIPANTS} người`,
          description: "Không thể duyệt thêm thành viên vào lobby.",
          variant: "destructive",
        });
        return;
      }

      // Preserve currently present admitted identities and prune stale departed ones if at cap.
      const presentIds = new Set(participants.map((participant) => participant.identity));
      const baseAdmitted = latestAdmitted.filter((id) => id === hostIdentity || presentIds.has(id));
      const nextAdmitted = Array.from(
        new Set([...(hostIdentity ? [hostIdentity] : []), ...baseAdmitted, targetIdentity]),
      );

      const nextAdmittedCount = Math.min(
        MAX_ROOM_PARTICIPANTS,
        alreadyAdmitted ? admittedParticipants.length : admittedParticipants.length + 1,
      );
      const currentFrameSlots = getRoomFramePreset(selectedFrameIdRef.current).manifest.slots
        .length;
      let framePatch: Partial<RoomSyncSettings> = {};
      if (
        (step === "frame" || (step === "capture" && shots.length === 0)) &&
        !isFrameAllowedForParticipantCount(currentFrameSlots, nextAdmittedCount)
      ) {
        const nextValidFrame = resolveValidFrameForParticipantCount(
          selectedFrameIdRef.current,
          nextAdmittedCount,
        );
        selectedFrameIdRef.current = nextValidFrame.id;
        setSelectedFrameId(nextValidFrame.id);
        framePatch = { framePresetId: nextValidFrame.id };
      }

      setAdmittedIdentities(nextAdmitted);
      await persistAndBroadcastHostSettings({
        admittedIdentities: nextAdmitted,
        ...framePatch,
      });
      toast({
        title: `Đã duyệt ${targetIdentity} vào lobby`,
        variant: "accent",
      });
    },
    [
      admittedIdentities,
      admittedParticipants,
      hostIdentity,
      participants,
      permissions.canManageRoom,
      persistAndBroadcastHostSettings,
      shots.length,
      step,
      toast,
    ],
  );

  const handleChangeMaxSessions = React.useCallback(
    (nextLimit: number | null) => {
      if (!permissions.canManageRoom) return;
      setMaxSessions(nextLimit);
      void persistAndBroadcastHostSettings({ maxSessions: nextLimit });
    },
    [permissions.canManageRoom, persistAndBroadcastHostSettings],
  );

  // Host transitions: Lobby -> Frame -> Capture -> Result (synced to admitted members).
  const handleProceedToFrame = React.useCallback(() => {
    if (!permissions.canManageRoom) return;
    const validFrame = resolveValidFrameForParticipantCount(
      selectedFrameIdRef.current,
      admittedParticipants.length,
    );
    selectedFrameIdRef.current = validFrame.id;
    setSelectedFrameId(validFrame.id);
    setStep("frame");
    void persistAndBroadcastHostSettings({
      flowStep: "frame",
      framePresetId: validFrame.id,
    });
  }, [admittedParticipants.length, permissions.canManageRoom, persistAndBroadcastHostSettings]);

  const handleBackToLobby = React.useCallback(() => {
    if (!permissions.canManageRoom) return;
    clearScheduledTimers();
    setCountdown(null);
    setStep("lobby");
    void persistAndBroadcastHostSettings({ flowStep: "lobby" });
  }, [clearScheduledTimers, permissions.canManageRoom, persistAndBroadcastHostSettings]);

  const handleProceedToCapture = React.useCallback(() => {
    if (!permissions.canManageRoom) return;
    if (shots.length === 0 && !canStartNextSession(completedSessions, maxSessions)) {
      toast({
        title: `Đã đạt giới hạn ${maxSessions} phiên chụp`,
        description: "Nâng giới hạn phiên ở Lobby hoặc bấm Kết thúc để mở Thư viện ảnh.",
        variant: "destructive",
      });
      return;
    }
    clearScheduledTimers();
    setCountdown(null);
    sessionCountedRef.current = false;
    setStripDecision("pending");
    setSavedDraftId(null);
    setStep("capture");
    void persistAndBroadcastHostSettings({
      flowStep: "capture",
      framePresetId: activeFrame.id,
    });
  }, [
    activeFrame.id,
    clearScheduledTimers,
    completedSessions,
    maxSessions,
    permissions.canManageRoom,
    persistAndBroadcastHostSettings,
    shots.length,
    toast,
  ]);

  const handleSelectFrame = React.useCallback(
    (frameId: FrameLayoutKind) => {
      if (!permissions.canSelectFrame) {
        return;
      }
      const nextPreset = getRoomFramePreset(frameId);
      if (
        !isFrameAllowedForParticipantCount(
          nextPreset.manifest.slots.length,
          admittedParticipants.length,
        )
      ) {
        return;
      }
      if (frameId === selectedFrameId) {
        return;
      }
      selectedFrameIdRef.current = frameId;
      setSelectedFrameId(frameId);
      setShotHistory((previous) => {
        const updated = applyFrameChangeToShots(previous, nextPreset.manifest.slots.length);
        shotHistoryRef.current = updated;
        return updated;
      });
      void resetReadyOnFrameAction({ broadcastRoomReset: true, framePresetId: frameId });
    },
    [
      admittedParticipants.length,
      permissions.canSelectFrame,
      resetReadyOnFrameAction,
      selectedFrameId,
    ],
  );

  const handleChangeFrameFromBooth = React.useCallback(() => {
    if (!permissions.canSelectFrame) return;
    const validFrame = resolveValidFrameForParticipantCount(
      selectedFrameIdRef.current,
      admittedParticipants.length,
    );
    selectedFrameIdRef.current = validFrame.id;
    setSelectedFrameId(validFrame.id);
    setStep("frame");
    void resetReadyOnFrameAction({
      broadcastRoomReset: true,
      flowStep: "frame",
      framePresetId: validFrame.id,
    });
  }, [admittedParticipants.length, permissions.canSelectFrame, resetReadyOnFrameAction]);

  const handleSelectEffect = React.useCallback(
    (effectId: BoothEffectId) => {
      const option = BOOTH_EFFECTS.find((item) => item.id === effectId);
      if (!option) return;
      if (
        !isEffectSelectable(
          option,
          effectiveMode,
          admittedParticipants.length,
          permissions.canManageRoom,
        )
      ) {
        return;
      }
      setActiveEffectId(effectId);
      if (permissions.canManageRoom) {
        void persistAndBroadcastHostSettings({ effectId });
      }
    },
    [
      admittedParticipants.length,
      effectiveMode,
      permissions.canManageRoom,
      persistAndBroadcastHostSettings,
    ],
  );

  const handleToggleLockRoom = React.useCallback(async () => {
    if (!permissions.canLockRoom) return;
    const nextLocked = !isRoomLocked;

    if (useRealBackend) {
      const result = await toggleRoomLockAction(normalizedRoomId, nextLocked);
      if (!result.ok) {
        toast({
          title: `Không thể đổi trạng thái khóa phòng (${result.status})`,
          description: result.message,
          variant: "destructive",
        });
        return;
      }
      const serverLocked = result.data.status === "locked";
      if (pendingHostPersistCountRef.current === 0) {
        rawRoomSettingsRef.current = sanitizeRoomSettingsRecord(result.data.settings);
      }
      setIsRoomLocked(serverLocked);
      try {
        await realtimeRef.current?.bus.send({ type: "ROOM_CHANGED" });
      } catch {
        // DB state already updated; peers sync on next room event.
      }
      toast({
        title: serverLocked ? "Đã khóa phòng" : "Đã mở khóa phòng",
        description: serverLocked
          ? "Người mới sẽ không thể vào room cho tới khi mở khóa."
          : "Bạn bè có mã phòng đã có thể tham gia.",
        variant: "accent",
      });
      return;
    }

    setMockRoomLocked(normalizedRoomId, nextLocked);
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
  }, [isRoomLocked, normalizedRoomId, permissions.canLockRoom, toast, useRealBackend]);

  const handleKickParticipant = React.useCallback(
    async (targetIdentity: string) => {
      if (!permissions.canKickParticipant || targetIdentity === currentIdentity) return;

      if (useRealBackend) {
        const result = await kickParticipantAction(normalizedRoomId, targetIdentity);
        if (!result.ok) {
          toast({
            title: `Không thể kick thành viên (${result.status})`,
            description: result.message,
            variant: "destructive",
          });
          return;
        }
        setParticipants((previous) =>
          previous.filter((participant) => participant.identity !== targetIdentity),
        );
        const latestAdmitted = syncedSettingsRef.current.admittedIdentities ?? admittedIdentities;
        if (latestAdmitted.includes(targetIdentity)) {
          const pruned = latestAdmitted.filter((id) => id !== targetIdentity);
          setAdmittedIdentities(pruned);
          void persistAndBroadcastHostSettings({ admittedIdentities: pruned });
        } else {
          try {
            await realtimeRef.current?.bus.send({ type: "ROOM_CHANGED" });
          } catch {
            // Server already kicked participant in DB & LiveKit.
          }
        }
        toast({
          title: `Đã mời ${targetIdentity} rời phòng`,
          variant: "destructive",
        });
        return;
      }

      kickMockRoomParticipant(normalizedRoomId, targetIdentity);
      setParticipants((previous) =>
        previous.filter((participant) => participant.identity !== targetIdentity),
      );
      const latestAdmitted = syncedSettingsRef.current.admittedIdentities ?? admittedIdentities;
      if (latestAdmitted.includes(targetIdentity)) {
        const pruned = latestAdmitted.filter((id) => id !== targetIdentity);
        setAdmittedIdentities(pruned);
        void persistAndBroadcastHostSettings({ admittedIdentities: pruned });
      } else {
        try {
          await realtimeRef.current?.bus.send({ type: "ROOM_CHANGED" });
        } catch {
          // Mock store already removed target identity.
        }
      }
      toast({
        title: `Đã mời ${targetIdentity} rời phòng`,
        variant: "destructive",
      });
    },
    [
      admittedIdentities,
      currentIdentity,
      normalizedRoomId,
      permissions.canKickParticipant,
      persistAndBroadcastHostSettings,
      toast,
      useRealBackend,
    ],
  );

  const handleStartAutoCapture = React.useCallback(() => {
    const totalSlots = activeFrame.manifest.slots.length;
    const allFilled = canEnterResultStep(shots.length, totalSlots);
    if (
      !canHostStartCapture({
        canStartShot: permissions.canStartShot,
        cameraActive,
        isCountingDown: countdown !== null,
        allSlotsFilled: allFilled,
      })
    ) {
      return;
    }
    const remainingSlots = Math.max(0, totalSlots - shots.length);
    if (remainingSlots <= 0) return;
    void dispatchStartShot(roundCounter, remainingSlots - 1);
  }, [
    activeFrame.manifest.slots.length,
    cameraActive,
    countdown,
    dispatchStartShot,
    permissions.canStartShot,
    roundCounter,
    shots.length,
  ]);

  const handleStartSingleCapture = React.useCallback(() => {
    const totalSlots = activeFrame.manifest.slots.length;
    const allFilled = canEnterResultStep(shots.length, totalSlots);
    if (
      !canHostStartCapture({
        canStartShot: permissions.canStartShot,
        cameraActive,
        isCountingDown: countdown !== null,
        allSlotsFilled: allFilled,
      })
    ) {
      return;
    }
    const remainingSlots = Math.max(0, totalSlots - shots.length);
    if (remainingSlots <= 0) return;
    void dispatchStartShot(roundCounter, 0);
  }, [
    activeFrame.manifest.slots.length,
    cameraActive,
    countdown,
    dispatchStartShot,
    permissions.canStartShot,
    roundCounter,
    shots.length,
  ]);

  const computeNextShotSyncRevision = React.useCallback((): number => {
    const mockRevision = !useRealBackend
      ? (getMockRoomMetadata(normalizedRoomId).shotSync?.revision ?? 0)
      : 0;
    const base = Math.max(
      shotSyncRevisionRef.current,
      syncedSettingsRef.current.shotSync?.revision ?? 0,
      mockRevision,
    );
    return base + 1;
  }, [normalizedRoomId, useRealBackend]);

  const handleUndoLastShot = React.useCallback(() => {
    if (!permissions.canManageRoom || !canUndoLastShot || shots.length === 0) return;
    const nextState = undoLastCapturedShot(shotHistory, permissions.canManageRoom);
    if (nextState === shotHistory) return;

    clearScheduledTimers();
    shotHistoryRef.current = nextState;
    setShotHistory(nextState);
    const nextRevision = computeNextShotSyncRevision();
    void persistAndBroadcastHostSettings({
      shotSync: {
        revision: nextRevision,
        kind: "undo-last",
        shotCount: nextState.shots.length,
      },
    });
    toast({
      title: "Đã hoàn tác ảnh vừa chụp",
      description: "Chỉ hoàn tác được đúng 1 shot gần nhất.",
    });
  }, [
    canUndoLastShot,
    clearScheduledTimers,
    computeNextShotSyncRevision,
    permissions.canManageRoom,
    persistAndBroadcastHostSettings,
    shotHistory,
    shots.length,
    toast,
  ]);

  const handleRetakeAll = React.useCallback(() => {
    if (!permissions.canManageRoom) return;
    clearScheduledTimers();
    setCountdown(null);
    setShotHistory((previous) => {
      const updated = retakeAllCapturedShots(previous, permissions.canManageRoom);
      shotHistoryRef.current = updated;
      return updated;
    });
    setRoundCounter(1);
    if (useRealBackend) {
      const previousSessionId = activeSessionIdRef.current;
      activeSessionIdRef.current = null;
      selectedShotSessionIdRef.current = null;
      forceNewSessionRef.current = true;
      if (previousSessionId) {
        // End the previous session so the next round=1 starts on a fresh session without 409 CONFLICT.
        void endSessionAction(previousSessionId);
      }
    }
    setStep("capture");
    const nextRevision = computeNextShotSyncRevision();
    void persistAndBroadcastHostSettings({
      shotSync: {
        revision: nextRevision,
        kind: "retake-all",
        shotCount: 0,
      },
    });
    toast({
      title: "Đã xóa toàn bộ ảnh để chụp lại từ đầu",
    });
  }, [
    clearScheduledTimers,
    computeNextShotSyncRevision,
    permissions.canManageRoom,
    persistAndBroadcastHostSettings,
    toast,
    useRealBackend,
  ]);

  const handleContinueToResult = React.useCallback(() => {
    if (!canEnterResultStep(shots.length, activeFrame.manifest.slots.length)) {
      return;
    }
    const nextCompleted = sessionCountedRef.current ? completedSessions : completedSessions + 1;
    sessionCountedRef.current = true;
    setCompletedSessions(nextCompleted);
    setStripDecision("pending");
    setSavedDraftId(null);
    setStep("result");
    if (permissions.canManageRoom) {
      void persistAndBroadcastHostSettings({
        flowStep: "result",
        completedSessions: nextCompleted,
      });
    }
  }, [
    activeFrame.manifest.slots.length,
    completedSessions,
    permissions.canManageRoom,
    persistAndBroadcastHostSettings,
    shots.length,
  ]);

  const handleSaveSessionDraft = React.useCallback(() => {
    if (stripDecision === "saved" || stripDecision === "discarded") return;
    const sessionNumber = Math.max(1, completedSessions);
    const created = createPersonalStripDraft({
      title: `Phiên #${sessionNumber} · ${activeFrame.label}`,
      roomId: normalizedRoomId,
      roomCode: displayRoomCode,
      framePresetId: activeFrame.id,
      frameLabel: activeFrame.label,
      slotCount: activeFrame.manifest.slots.length,
      shots: shots.map((shot) => ({
        id: shot.id,
        round: shot.round,
        slotIndex: shot.slotIndex,
        capturedAt: shot.capturedAt,
        dataUrl: shot.dataUrl,
        effectId: shot.effectId,
      })),
      ownerId: currentIdentity,
      initialFilter: effectiveEffectId === "bw" ? "bw" : "original",
    });
    setSavedDraftId(created.id);
    setStripDecision("saved");
    toast({
      title: "Đã lưu strip để chỉnh sau",
      description: "Bản nháp đã lưu vào Thư viện ảnh. Bấm Kết thúc để mở Chỉnh ảnh riêng.",
      variant: "accent",
    });
  }, [
    activeFrame.id,
    activeFrame.label,
    activeFrame.manifest.slots.length,
    completedSessions,
    currentIdentity,
    displayRoomCode,
    effectiveEffectId,
    normalizedRoomId,
    shots,
    stripDecision,
    toast,
  ]);

  const handleDiscardSessionStrip = React.useCallback(() => {
    if (savedDraftId) {
      deletePersonalStripDraft(savedDraftId);
      setSavedDraftId(null);
    }
    setStripDecision("discarded");
    toast({
      title: "Đã xóa luôn strip phiên này",
      description: "Strip này sẽ không xuất hiện trong Thư viện ảnh.",
    });
  }, [savedDraftId, toast]);

  const handleStartNextSession = React.useCallback(() => {
    if (!permissions.canManageRoom) return;
    if (!canStartNextSession(completedSessions, maxSessions)) {
      toast({
        title: `Đã đạt giới hạn ${maxSessions} phiên chụp`,
        description: "Bấm Kết thúc để đóng phòng và chuyển sang Thư viện ảnh / Chỉnh ảnh.",
        variant: "destructive",
      });
      return;
    }
    clearScheduledTimers();
    setCountdown(null);
    sessionCountedRef.current = false;
    setStripDecision("pending");
    setSavedDraftId(null);
    setShotHistory(() => {
      const cleared: ShotHistoryState = { shots: [], canUndoLastShot: false };
      shotHistoryRef.current = cleared;
      return cleared;
    });
    setRoundCounter(1);
    if (useRealBackend) {
      const previousSessionId = activeSessionIdRef.current;
      activeSessionIdRef.current = null;
      selectedShotSessionIdRef.current = null;
      forceNewSessionRef.current = true;
      if (previousSessionId) {
        void endSessionAction(previousSessionId);
      }
    }
    setStep("frame");
    const nextRevision = computeNextShotSyncRevision();
    void persistAndBroadcastHostSettings({
      flowStep: "frame",
      shotSync: {
        revision: nextRevision,
        kind: "retake-all",
        shotCount: 0,
      },
    });
    toast({
      title: "Bắt đầu phiên chụp tiếp theo",
      description: "Chọn khung ảnh cho phiên mới.",
      variant: "accent",
    });
  }, [
    clearScheduledTimers,
    completedSessions,
    computeNextShotSyncRevision,
    maxSessions,
    permissions.canManageRoom,
    persistAndBroadcastHostSettings,
    toast,
    useRealBackend,
  ]);

  const handleLeaveRoom = React.useCallback(
    async (destinationHref = "/room", options?: { allowEndRoomOnConflict?: boolean }) => {
      if (isLeavingRoom) return;
      setIsLeavingRoom(true);
      clearScheduledTimers();
      setCountdown(null);
      stopCamera();

      try {
        if (useRealBackend) {
          const leaveResult = await leaveRoomAction(normalizedRoomId);
          if (!leaveResult.ok) {
            if (
              leaveResult.status === 409 &&
              permissions.canManageRoom &&
              options?.allowEndRoomOnConflict
            ) {
              const endResult = await endRoomAction(normalizedRoomId);
              if (endResult.ok) {
                await realtimeRef.current?.bus.send({ type: "ROOM_CHANGED" }).catch(() => {});
              } else {
                toast({
                  title: `Chưa thể kết thúc phòng (${endResult.status})`,
                  description: endResult.message,
                  variant: "destructive",
                });
                setIsLeavingRoom(false);
                return;
              }
            } else if (leaveResult.status === 409) {
              toast({
                title: "Không thể rời phòng lúc này (409)",
                description: leaveResult.message,
                variant: "destructive",
              });
              setIsLeavingRoom(false);
              return;
            }
          }
        }
        await realtimeRef.current?.room.leave().catch(() => {});
        setLockConfig({ locked: false });
        navigateTo(destinationHref);
      } finally {
        setIsLeavingRoom(false);
      }
    },
    [
      clearScheduledTimers,
      isLeavingRoom,
      navigateTo,
      normalizedRoomId,
      permissions.canManageRoom,
      setLockConfig,
      stopCamera,
      toast,
      useRealBackend,
    ],
  );

  // Sync AppShell header navigation lock whenever user is actively inside the room capture flow.
  const isFlowActive = !isKickedSelf && !isRoomEnded && !connectionError;
  React.useEffect(() => {
    if (!isFlowActive) {
      setLockConfig({ locked: false });
      return;
    }
    setLockConfig({
      locked: true,
      roomId: normalizedRoomId,
      roomCode: displayRoomCode,
      onLeaveRoom: () => handleLeaveRoom("/room", { allowEndRoomOnConflict: true }),
      isLeaving: isLeavingRoom,
    });
  }, [
    displayRoomCode,
    handleLeaveRoom,
    isFlowActive,
    isLeavingRoom,
    normalizedRoomId,
    setLockConfig,
  ]);

  React.useEffect(() => {
    return () => {
      resetLockConfig();
    };
  }, [resetLockConfig]);

  const handleStepSelect = React.useCallback(
    (targetStep: StepBarItem) => {
      if (targetStep.id === step) {
        return;
      }
      if (targetStep.id === "lobby") {
        if (!permissions.canManageRoom) return;
        handleBackToLobby();
        return;
      }
      if (targetStep.id === "frame") {
        if (!permissions.canManageRoom) return;
        if (step === "lobby") {
          handleProceedToFrame();
          return;
        }
        handleChangeFrameFromBooth();
        return;
      }
      if (targetStep.id === "capture") {
        if (!permissions.canManageRoom) return;
        handleProceedToCapture();
        return;
      }
      if (targetStep.id === "result") {
        if (canEnterResultStep(shots.length, activeFrame.manifest.slots.length)) {
          handleContinueToResult();
        } else {
          toast({
            title: "Chưa đủ shot cho frame hiện tại",
            description: `Cần chụp đủ ${activeFrame.manifest.slots.length} round trước khi xem kết quả phiên.`,
          });
        }
      }
    },
    [
      activeFrame.manifest.slots.length,
      handleBackToLobby,
      handleChangeFrameFromBooth,
      handleContinueToResult,
      handleProceedToCapture,
      handleProceedToFrame,
      permissions.canManageRoom,
      shots.length,
      step,
      toast,
    ],
  );

  if (isKickedSelf) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12">
        <EmptyState
          headingAs="h1"
          tone="destructive"
          icon={<ShieldAlert className="size-6" aria-hidden="true" />}
          badge={<Badge variant="destructive">Đã rời room (403)</Badge>}
          title="Host đã từ chối hoặc mời bạn ra khỏi phòng"
          description={`Phiên chụp của room ${displayRoomCode} đã kết thúc đối với bạn.`}
          action={
            <Button asChild variant="pill">
              <Link href="/room">Quay về sảnh phòng</Link>
            </Button>
          }
        />
      </main>
    );
  }

  if (isRoomEnded) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12">
        <EmptyState
          headingAs="h1"
          tone="destructive"
          icon={<ShieldAlert className="size-6" aria-hidden="true" />}
          badge={<Badge variant="outline">Room đã kết thúc</Badge>}
          title="Phòng chụp này đã đóng"
          description="Host đã kết thúc room. Mở Thư viện ảnh hoặc Chỉnh ảnh để chỉnh sửa các strip đã lưu."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button asChild variant="default">
                <Link href="/gallery">Mở Thư viện ảnh</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/room">Tạo phòng mới</Link>
              </Button>
            </div>
          }
        />
      </main>
    );
  }

  if (connectionError) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12">
        <EmptyState
          headingAs="h1"
          tone="destructive"
          icon={<ShieldAlert className="size-6" aria-hidden="true" />}
          badge={
            <Badge variant="destructive">
              {connectionError.status ? `Lỗi ${connectionError.status}` : "Lỗi kết nối"}
            </Badge>
          }
          title={connectionError.title}
          description={connectionError.message}
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button
                type="button"
                variant="default"
                onClick={() => {
                  setConnectionError(null);
                  setReconnectNonce((current) => current + 1);
                }}
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                <span>Thử kết nối lại</span>
              </Button>
              <Button asChild variant="outline">
                <Link href="/room">Quay về sảnh phòng</Link>
              </Button>
            </div>
          }
        />
      </main>
    );
  }

  // Teams/Zoom-style Waiting Room for members who have not yet been accepted by host.
  if (!isSelfAdmitted) {
    return (
      <WaitingRoomScreen
        roomCode={displayRoomCode}
        currentIdentity={currentIdentity}
        hostIdentity={hostIdentity}
        isLeaving={isLeavingRoom}
        onLeaveRoom={() => {
          void handleLeaveRoom("/room");
        }}
      />
    );
  }

  return (
    <main
      data-slot="room-lobby-flow"
      data-step={step}
      data-mode={effectiveMode}
      data-role={activeRole}
      data-admitted-count={admittedParticipants.length}
      data-pending-count={pendingParticipants.length}
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-5 sm:px-6 sm:py-7"
    >
      <StepBar
        steps={ROOM_FLOW_STEPS}
        currentStep={step}
        onStepSelect={permissions.canManageRoom ? handleStepSelect : undefined}
        onBack={() => {
          void handleLeaveRoom("/room", { allowEndRoomOnConflict: true });
        }}
        backLabel="Rời phòng"
        roomCode={displayRoomCode}
        onCopyRoomCode={(code) => {
          toast({
            title: "Đã copy mã phòng",
            description: `Gửi mã ${code} cho bạn bè để cùng vào phòng chờ.`,
            variant: "accent",
          });
        }}
        rightSlot={
          <Badge variant="outline" data-slot="room-mode-role-badge">
            {admittedParticipants.length}/{MAX_ROOM_PARTICIPANTS} người · {activeRole}
          </Badge>
        }
      />

      {step === "lobby" ? (
        <LobbyStep
          roomId={normalizedRoomId}
          roomCode={displayRoomCode}
          currentIdentity={currentIdentity}
          hostIdentity={hostIdentity}
          admittedParticipants={admittedParticipants}
          pendingParticipants={pendingParticipants}
          readyByIdentity={readyByIdentity}
          camEnabledByIdentity={camEnabledByIdentity}
          permissions={permissions}
          isRoomLocked={isRoomLocked}
          onToggleLockRoom={() => {
            void handleToggleLockRoom();
          }}
          onAcceptPending={(identity) => {
            void handleAcceptPending(identity);
          }}
          onRejectPending={(identity) => {
            void handleKickParticipant(identity);
          }}
          onKickParticipant={(identity) => {
            void handleKickParticipant(identity);
          }}
          maxSessions={maxSessions}
          completedSessions={completedSessions}
          onChangeMaxSessions={handleChangeMaxSessions}
          cameraActive={cameraActive}
          cameraLoading={cameraLoading}
          isVirtualCamera={isVirtualCamera}
          cameraErrorReason={cameraErrorReason}
          videoRef={videoRef}
          onToggleCamera={handleToggleCamera}
          onStartVirtualCamera={allowVirtualCamera ? handleStartVirtualCamera : undefined}
          onRetryCamera={() => {
            void requestCamera();
          }}
          onDismissCameraError={() => setCameraErrorReason(null)}
          micEnabled={micEnabled}
          onToggleMic={() => setMicEnabled((prev) => !prev)}
          localReady={localReady}
          onToggleReady={() => {
            void handleToggleReady();
          }}
          onProceedToFrame={handleProceedToFrame}
        />
      ) : null}

      {step === "frame" ? (
        <LobbyFrameStep
          mode={effectiveMode}
          selectedFrameId={activeFrame.id}
          onSelectFrame={handleSelectFrame}
          permissions={permissions}
          cameraActive={cameraActive}
          cameraLoading={cameraLoading}
          isVirtualCamera={isVirtualCamera}
          cameraErrorReason={cameraErrorReason}
          onToggleCamera={handleToggleCamera}
          onStartVirtualCamera={allowVirtualCamera ? handleStartVirtualCamera : undefined}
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
          participantCount={admittedParticipants.length}
          maxSessions={maxSessions}
          completedSessions={completedSessions}
          onBackToLobby={handleBackToLobby}
          onProceedToCapture={handleProceedToCapture}
          onDismissCameraError={() => setCameraErrorReason(null)}
        />
      ) : null}

      {step === "capture" ? (
        <BoothCaptureStep
          mode={effectiveMode}
          roomCode={displayRoomCode}
          currentIdentity={currentIdentity}
          hostIdentity={hostIdentity}
          participants={admittedParticipants}
          pendingParticipants={pendingParticipants}
          onAcceptPending={(identity) => {
            void handleAcceptPending(identity);
          }}
          onRejectPending={(identity) => {
            void handleKickParticipant(identity);
          }}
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
          canUndoLastShot={canUndoLastShot}
          activeEffectId={effectiveEffectId}
          onSelectEffect={handleSelectEffect}
          countdown={countdown}
          flashActive={flashActive}
          cameraActive={cameraActive}
          cameraLoading={cameraLoading}
          isVirtualCamera={isVirtualCamera}
          cameraErrorReason={cameraErrorReason}
          camEnabledByIdentity={camEnabledByIdentity}
          remoteTracksByIdentity={remoteTracksByIdentity}
          videoRef={videoRef}
          onRegisterTileVideo={handleRegisterTileVideo}
          onToggleCamera={handleToggleCamera}
          onStartVirtualCamera={allowVirtualCamera ? handleStartVirtualCamera : undefined}
          onRetryCamera={() => {
            void requestCamera();
          }}
          onDismissCameraError={() => setCameraErrorReason(null)}
          onStartAutoCapture={handleStartAutoCapture}
          onStartSingleCapture={handleStartSingleCapture}
          onContinueToResult={handleContinueToResult}
          onRetakeAll={handleRetakeAll}
          onUndoLastShot={handleUndoLastShot}
          onChangeFrame={handleChangeFrameFromBooth}
        />
      ) : null}

      {step === "result" ? (
        <StripResultStep
          mode={effectiveMode}
          roomCode={displayRoomCode}
          activeFrame={activeFrame}
          shots={shots}
          activeEffectId={effectiveEffectId}
          canStartAnotherSession={permissions.canManageRoom}
          completedSessions={Math.max(1, completedSessions)}
          maxSessions={maxSessions}
          stripDecision={stripDecision}
          savedDraftId={savedDraftId}
          isFinishing={isLeavingRoom}
          onSaveDraft={handleSaveSessionDraft}
          onDiscardStrip={handleDiscardSessionStrip}
          onStartNextSession={handleStartNextSession}
          onFinishToGallery={() => {
            void handleLeaveRoom("/gallery", { allowEndRoomOnConflict: true });
          }}
          onFinishToStudio={() => {
            const studioTarget = savedDraftId
              ? `/studio?stripId=${encodeURIComponent(savedDraftId)}`
              : "/studio";
            void handleLeaveRoom(studioTarget, { allowEndRoomOnConflict: true });
          }}
        />
      ) : null}
    </main>
  );
}
