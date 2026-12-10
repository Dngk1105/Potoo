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
} from "@/core/ui";
import { createPersonalStripDraft, deletePersonalStripDraft } from "@/modules/gallery";
import { BoothCaptureStep } from "./booth-step";
import { RoomConfigStep } from "./config-step";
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
  HOST_ROOM_FLOW_STEPS,
  MAX_ROOM_PARTICIPANTS,
  MEMBER_ROOM_FLOW_STEPS,
  appendCapturedShot,
  applyFrameChangeToShots,
  applyRemoteShotSync,
  buildCameraStreamConstraints,
  canAdmitMoreParticipants,
  canEnterResultStep,
  canHostStartCapture,
  canHostStartFromLobby,
  canStartNextSession,
  detectNewlyJoinedParticipantIds,
  formatRoomCode,
  getOppositeCameraFacingMode,
  getRoomFramePreset,
  isEffectSelectable,
  isFacingModeUnsupportedError,
  isFrameAllowedForParticipantCount,
  isParticipantAdmitted,
  mergeMonotonicRoomSyncSettings,
  mergeRoomSettingsForPatch,
  normalizeTargetParticipantCount,
  parseRoomSyncSettings,
  partitionRoomParticipants,
  resetReadyMapForParticipants,
  resolveAuthoritativeFlowStep,
  resolveCameraErrorReason,
  resolveRoomPermissions,
  resolveSlotAssignments,
  resolveStepAfterRemoteShotSync,
  resolveStreamTrackFacingMode,
  resolveValidFrameForParticipantCount,
  retakeAllCapturedShots,
  sanitizeRoomSettingsRecord,
  shouldDeferRemoteResultStep,
  shouldKeepResultOpenAfterRoomEnd,
  undoLastCapturedShot,
  type ActiveCountdownState,
  type BoothEffectId,
  type CameraFacingMode,
  type CapturedShot,
  type FrameLayoutKind,
  type RoomFlowStep,
  type RoomMode,
  type RoomSyncSettings,
  type ShotHistoryState,
} from "./types";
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
 * Capture ONLY the active turn participant's live `<video>` element full-frame into a JPEG shot.
 * Visual filters (e.g. B&W) are applied once at render/export time to avoid double contrast.
 */
export function captureSingleParticipantDataUrl(
  targetIdentity: string | null | undefined,
  tileVideos: ReadonlyMap<string, HTMLVideoElement>,
  camEnabledByIdentity: Readonly<Record<string, boolean>>,
  options?: { readonly mirror?: boolean },
): string | null {
  if (typeof document === "undefined" || !targetIdentity) {
    return null;
  }
  if (!camEnabledByIdentity[targetIdentity]) {
    return null;
  }
  const video = tileVideos.get(targetIdentity);
  if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) {
    return null;
  }

  try {
    const canvas = document.createElement("canvas");
    canvas.width = COMPOSITE_SHOT_WIDTH;
    canvas.height = COMPOSITE_SHOT_HEIGHT;
    const context = canvas.getContext("2d");
    if (!context) return null;

    context.save();
    if (options?.mirror) {
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }
    drawCoverSource(
      context,
      video,
      video.videoWidth,
      video.videoHeight,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    context.restore();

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
  initialStep,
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

  const initialConfigLocked = Boolean(initialRoomSettings?.configLocked);
  const resolvedInitialStep: RoomFlowStep = resolveAuthoritativeFlowStep({
    role: initialRole,
    syncedFlowStep: initialRoomSettings?.flowStep,
    configLocked: initialConfigLocked,
    requestedStep: initialStep,
  });

  const initialTargetCountFromSettings = initialRoomSettings?.targetParticipantCount;
  const resolvedInitialTargetCount =
    initialTargetCountFromSettings !== undefined
      ? normalizeTargetParticipantCount(initialTargetCountFromSettings)
      : mode === "solo"
        ? 1
        : initialParticipants && initialParticipants.length > 0
          ? normalizeTargetParticipantCount(initialParticipants.length)
          : 2;

  // Flow & capture state.
  const [step, setStep] = React.useState<RoomFlowStep>(resolvedInitialStep);
  const [targetParticipantCount, setTargetParticipantCount] = React.useState<number>(
    resolvedInitialTargetCount,
  );
  const [configLocked, setConfigLocked] = React.useState<boolean>(() =>
    Boolean(initialRoomSettings?.configLocked ?? resolvedInitialStep !== "config"),
  );
  const [isConfirmingConfig, setIsConfirmingConfig] = React.useState(false);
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
  const [retainedResultAfterEnd, setRetainedResultAfterEnd] = React.useState(false);
  const [isLeavingRoom, setIsLeavingRoom] = React.useState(false);
  const [hasExitedFlow, setHasExitedFlow] = React.useState(false);
  const [selectedFrameId, setSelectedFrameId] = React.useState<FrameLayoutKind>(
    () => resolveValidFrameForParticipantCount(initialFrameId, resolvedInitialTargetCount).id,
  );
  const [customSlotAssignments, setCustomSlotAssignments] = React.useState<
    readonly (string | null)[] | null
  >(() => initialRoomSettings?.slotAssignments ?? null);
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
  const pendingResultAfterCountdownRef = React.useRef<boolean>(false);
  const completedSessionsRef = React.useRef<number>(completedSessions);
  const persistHostRoomSettingsRef = React.useRef<
    (patch: Partial<RoomSyncSettings>) => Promise<void>
  >(async () => {});
  const syncedSettingsRef = React.useRef<RoomSyncSettings>({
    ...initialRoomSettings,
    roomMode: initialRoomSettings?.roomMode ?? mode,
    flowStep: resolvedInitialStep,
    targetParticipantCount: resolvedInitialTargetCount,
    configLocked: Boolean(initialRoomSettings?.configLocked ?? resolvedInitialStep !== "config"),
    admittedIdentities:
      initialRoomSettings?.admittedIdentities ??
      (resolvedInitialHostId ? [resolvedInitialHostId] : []),
    maxSessions: initialRoomSettings?.maxSessions ?? null,
    completedSessions: initialRoomSettings?.completedSessions ?? 0,
    framePresetId: resolveValidFrameForParticipantCount(initialFrameId, resolvedInitialTargetCount)
      .id,
    ...(initialRoomSettings?.slotAssignments !== undefined
      ? { slotAssignments: initialRoomSettings.slotAssignments }
      : {}),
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
  const stepRef = React.useRef<RoomFlowStep>(step);
  const mountedRef = React.useRef<boolean>(true);
  const cameraRequestIdRef = React.useRef<number>(0);

  const permissions = React.useMemo(
    () =>
      resolveRoomPermissions({
        userId: currentIdentity,
        hostId: hostIdentity,
      }),
    [currentIdentity, hostIdentity],
  );

  const permissionsCanManageRoomRef = React.useRef<boolean>(permissions.canManageRoom);

  const activeRole: ParticipantRole = permissions.canManageRoom ? "host" : "member";

  const { admitted: admittedParticipants, pending: pendingParticipants } = React.useMemo(
    () =>
      partitionRoomParticipants(
        participants,
        hostIdentity,
        admittedIdentities,
        targetParticipantCount,
      ),
    [admittedIdentities, hostIdentity, participants, targetParticipantCount],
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

  React.useEffect(() => {
    stepRef.current = step;
  }, [step]);

  React.useEffect(() => {
    permissionsCanManageRoomRef.current = permissions.canManageRoom;
  }, [permissions.canManageRoom]);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cameraRequestIdRef.current += 1;
    };
  }, []);

  const [cameraActive, setCameraActive] = React.useState(false);
  const [localCameraStream, setLocalCameraStream] = React.useState<MediaStream | null>(null);
  const [cameraFacingMode, setCameraFacingMode] = React.useState<CameraFacingMode>("user");
  const [cameraStreamVersion, setCameraStreamVersion] = React.useState(0);
  const [cameraLoading, setCameraLoading] = React.useState(false);
  const [cameraErrorReason, setCameraErrorReason] =
    React.useState<CameraPermissionErrorReason | null>(initialCameraErrorReason);
  const [micEnabled, setMicEnabled] = React.useState(true);
  const cameraActiveRef = React.useRef(cameraActive);
  const cameraFacingModeRef = React.useRef<CameraFacingMode>(cameraFacingMode);

  React.useEffect(() => {
    completedSessionsRef.current = completedSessions;
  }, [completedSessions]);

  React.useEffect(() => {
    cameraActiveRef.current = cameraActive;
  }, [cameraActive]);

  React.useEffect(() => {
    cameraFacingModeRef.current = cameraFacingMode;
  }, [cameraFacingMode]);

  const activeFrame = React.useMemo(
    () => resolveValidFrameForParticipantCount(selectedFrameId, targetParticipantCount),
    [selectedFrameId, targetParticipantCount],
  );
  const resolvedSlotAssignments = React.useMemo(
    () =>
      resolveSlotAssignments(
        admittedParticipants,
        activeFrame.manifest.slots.length,
        customSlotAssignments,
      ),
    [activeFrame.manifest.slots.length, admittedParticipants, customSlotAssignments],
  );
  const resolvedSlotAssignmentsRef =
    React.useRef<readonly (string | null)[]>(resolvedSlotAssignments);
  const currentIdentityRef = React.useRef<string>(currentIdentity);

  React.useEffect(() => {
    resolvedSlotAssignmentsRef.current = resolvedSlotAssignments;
  }, [resolvedSlotAssignments]);

  React.useEffect(() => {
    currentIdentityRef.current = currentIdentity;
  }, [currentIdentity]);

  // Never show solo mode for a joined member or a multi-participant room.
  const effectiveMode: RoomMode = React.useMemo(() => {
    if (targetParticipantCount === 1 && admittedParticipants.length <= 1 && activeRole === "host") {
      return "solo";
    }
    return "group";
  }, [activeRole, admittedParticipants.length, targetParticipantCount]);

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
      // Waiting-room members keep camera strictly as local preview until admitted by host.
      if (!cameraActiveRef.current || !isSelfAdmittedRef.current) return;
      const liveVideoTrack = streamRef.current
        ?.getVideoTracks()
        .find((track) => track.readyState === "live");
      if (!liveVideoTrack) return;
      void publishLiveLocalVideoTrack(adapters, liveVideoTrack, options);
    },
    [publishLiveLocalVideoTrack],
  );

  const stopLocalMediaResources = React.useCallback(() => {
    cameraRequestIdRef.current += 1;

    const stream = streamRef.current;
    streamRef.current = null;
    setLocalCameraStream(null);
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

      const prevSynced = syncedSettingsRef.current;
      const nextSynced = mergeMonotonicRoomSyncSettings(prevSynced, incoming);
      syncedSettingsRef.current = nextSynced;

      if (nextSynced.targetParticipantCount !== undefined) {
        setTargetParticipantCount(
          normalizeTargetParticipantCount(nextSynced.targetParticipantCount),
        );
      }

      if (nextSynced.configLocked) {
        setConfigLocked(true);
      }

      if (incoming.admittedIdentities !== undefined) {
        setAdmittedIdentities(incoming.admittedIdentities);
      }

      if ("maxSessions" in incoming && incoming.maxSessions !== undefined) {
        setMaxSessions(incoming.maxSessions);
      }

      if (typeof nextSynced.completedSessions === "number") {
        setCompletedSessions((current) => {
          const nextValue = Math.max(current, nextSynced.completedSessions ?? 0);
          completedSessionsRef.current = nextValue;
          return nextValue;
        });
      }

      const hasNewerRetakeAll = Boolean(
        incoming.shotSync &&
        incoming.shotSync.kind === "retake-all" &&
        incoming.shotSync.revision > shotSyncRevisionRef.current,
      );

      if (nextSynced.flowStep) {
        const effectiveNextStep = resolveAuthoritativeFlowStep({
          role: permissionsCanManageRoomRef.current ? "host" : "member",
          syncedFlowStep: nextSynced.flowStep,
          configLocked: Boolean(nextSynced.configLocked),
        });
        if (
          shouldDeferRemoteResultStep({
            currentStep: stepRef.current,
            nextStep: effectiveNextStep,
            isCountdownActive: countdownRef.current !== null,
          })
        ) {
          // Wait for Member's local final-round countdown to append the shot before entering result.
          pendingResultAfterCountdownRef.current = true;
        } else {
          // Never yank a peer out of result back to capture on unrelated ROOM_CHANGED events
          // (e.g., host effect/lock toggle before host enters result); only allow on a newer retake/next-session revision.
          const shouldSkipResultRegression =
            stepRef.current === "result" && effectiveNextStep === "capture" && !hasNewerRetakeAll;
          if (!shouldSkipResultRegression && stepRef.current !== effectiveNextStep) {
            if (effectiveNextStep !== "result") {
              pendingResultAfterCountdownRef.current = false;
              setRetainedResultAfterEnd(false);
              sessionCountedRef.current = false;
              setStripDecision("pending");
              setSavedDraftId(null);
            }
            stepRef.current = effectiveNextStep;
            setStep(effectiveNextStep);
          }
        }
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

      if (incoming.slotAssignments !== undefined) {
        setCustomSlotAssignments(incoming.slotAssignments);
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
        setStep((currentStep) => {
          const next = resolveStepAfterRemoteShotSync(currentStep, syncAction, activeSlotCount);
          stepRef.current = next;
          return next;
        });
        if (syncAction.kind === "retake-all") {
          clearScheduledTimers();
          countdownRef.current = null;
          pendingResultAfterCountdownRef.current = false;
          setRetainedResultAfterEnd(false);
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
        ...(merged.targetParticipantCount !== undefined
          ? { targetParticipantCount: merged.targetParticipantCount }
          : {}),
        ...(merged.configLocked !== undefined ? { configLocked: merged.configLocked } : {}),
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
        ...(merged.slotAssignments !== undefined
          ? { slotAssignments: merged.slotAssignments }
          : {}),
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

  React.useEffect(() => {
    persistHostRoomSettingsRef.current = persistAndBroadcastHostSettings;
  }, [persistAndBroadcastHostSettings]);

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
      if (roomJoinedRef.current && isSelfAdmittedRef.current) {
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
        ...(meta.targetParticipantCount !== null
          ? { targetParticipantCount: meta.targetParticipantCount }
          : {}),
        ...(meta.configLocked ? { configLocked: true } : {}),
        admittedIdentities: meta.admittedIdentities,
        maxSessions: meta.maxSessions,
        completedSessions: meta.completedSessions,
        ...(meta.selectedFrameId ? { framePresetId: meta.selectedFrameId } : {}),
        ...(meta.slotAssignments !== null ? { slotAssignments: meta.slotAssignments } : {}),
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
        stepRef.current = "capture";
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

  // Keep local video element srcObject synchronized across waiting room, lobby, and booth transitions.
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
  }, [cameraActive, cameraStreamVersion, isSelfAdmitted, step, participants.length]);

  // When a waiting-room member is accepted by host, immediately publish their active preview camera to LiveKit.
  React.useEffect(() => {
    if (!isSelfAdmitted || !cameraActiveRef.current) return;
    const adapters = realtimeRef.current;
    if (adapters && roomJoinedRef.current) {
      ensureActiveCameraPublished(adapters, { force: true });
    }
    if (!useRealBackend) {
      setMockRoomCamEnabled(normalizedRoomId, currentIdentity, true);
      void realtimeRef.current?.bus.send({ type: "ROOM_CHANGED" }).catch(() => {});
    }
  }, [
    currentIdentity,
    ensureActiveCameraPublished,
    isSelfAdmitted,
    normalizedRoomId,
    useRealBackend,
  ]);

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
      countdownRef.current = null;
      setCountdown(null);
      setFlashActive(true);
      flashTimerRef.current = window.setTimeout(() => {
        setFlashActive(false);
        flashTimerRef.current = null;
      }, FLASH_DURATION_MS);

      const currentParticipants = participantsRef.current;
      const currentCameraMap = camEnabledByIdentityRef.current;
      const currentEffect = effectiveEffectIdRef.current;
      const totalSlots = activeFrameSlotsRef.current;
      const targetSlotIndex = Math.min(
        shotHistoryRef.current.shots.length,
        Math.max(0, totalSlots - 1),
      );
      const fallbackParticipant =
        currentParticipants[targetSlotIndex % Math.max(1, currentParticipants.length)]?.identity ??
        null;
      const targetIdentity =
        resolvedSlotAssignmentsRef.current[targetSlotIndex] ?? fallbackParticipant;
      const snapshotUrl = captureSingleParticipantDataUrl(
        targetIdentity,
        tileVideoElementsRef.current,
        currentCameraMap,
        {
          mirror:
            targetIdentity !== null &&
            targetIdentity === currentIdentityRef.current &&
            cameraFacingModeRef.current === "user",
        },
      );

      const nextRound = activeCountdown.round + 1;
      setRoundCounter(nextRound);

      const projectedShotCount = Math.min(shotHistoryRef.current.shots.length + 1, totalSlots);
      setShotHistory((previous) => {
        const newShot: CapturedShot = {
          id: createUniqueUuid(),
          round: activeCountdown.round,
          slotIndex: previous.shots.length,
          ownerIdentity: targetIdentity,
          capturedAt: formatShotTime(),
          effectId: currentEffect,
          dataUrl: snapshotUrl,
          participantCount: currentParticipants.length,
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

      const shouldEnterResult =
        projectedShotCount >= totalSlots || pendingResultAfterCountdownRef.current;
      if (shouldEnterResult) {
        pendingResultAfterCountdownRef.current = false;
        if (autoTimerRef.current !== null) {
          window.clearTimeout(autoTimerRef.current);
          autoTimerRef.current = null;
        }
        const nextCompleted = sessionCountedRef.current
          ? completedSessionsRef.current
          : completedSessionsRef.current + 1;
        sessionCountedRef.current = true;
        completedSessionsRef.current = nextCompleted;
        setCompletedSessions(nextCompleted);
        setStripDecision("pending");
        setSavedDraftId(null);
        stepRef.current = "result";
        setStep("result");
        if (permissionsCanManageRoomRef.current) {
          void persistHostRoomSettingsRef.current({
            flowStep: "result",
            completedSessions: nextCompleted,
          });
        }
        return;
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

  const requestCamera = React.useCallback(
    async (options?: {
      facingMode?: CameraFacingMode;
      exactFacingMode?: boolean;
      fallbackOnOverconstrained?: boolean;
    }): Promise<boolean> => {
      const media = mediaSourceRef.current;
      if (!media) {
        setCameraErrorReason("unknown");
        return false;
      }

      const previousFacingMode = cameraFacingModeRef.current;
      const targetFacingMode = options?.facingMode ?? previousFacingMode;
      const wasActive = cameraActiveRef.current;

      stopLocalMediaResources();
      const requestId = ++cameraRequestIdRef.current;
      setCameraLoading(true);
      setCameraErrorReason(null);

      const stopOrphanedStream = (stream: MediaStream) => {
        for (const track of stream.getTracks()) {
          if (track.readyState !== "ended") {
            track.stop();
          }
        }
      };

      const attachAndPublishStream = async (
        stream: MediaStream,
        requestedFacing: CameraFacingMode,
      ) => {
        if (!mountedRef.current || requestId !== cameraRequestIdRef.current) {
          stopOrphanedStream(stream);
          return false;
        }
        const [videoTrack] = stream.getVideoTracks();
        const resolvedFacing = resolveStreamTrackFacingMode(videoTrack, requestedFacing);
        streamRef.current = stream;
        setLocalCameraStream(stream);
        cameraActiveRef.current = true;
        cameraFacingModeRef.current = resolvedFacing;
        setCameraFacingMode(resolvedFacing);
        setCameraActive(true);
        setCameraStreamVersion((version) => version + 1);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          if (typeof videoRef.current.play === "function") {
            void videoRef.current.play().catch(() => {});
          }
        }
        setSyncedCamEnabledByIdentity((previous) => ({ ...previous, [currentIdentity]: true }));

        // Only publish video track into LiveKit once admitted to Lobby (Waiting Room stays local preview).
        if (isSelfAdmittedRef.current) {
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
        }
        return true;
      };

      try {
        const constraints = buildCameraStreamConstraints(targetFacingMode, {
          exact: options?.exactFacingMode,
        });
        const stream = await media.getStream(constraints);
        return await attachAndPublishStream(stream, targetFacingMode);
      } catch (error) {
        if (!mountedRef.current || requestId !== cameraRequestIdRef.current) {
          return false;
        }
        // Safe single-camera fallback when user attempts to switch front/rear camera.
        if (options?.fallbackOnOverconstrained && isFacingModeUnsupportedError(error)) {
          if (wasActive) {
            try {
              const fallbackStream = await media.getStream(
                buildCameraStreamConstraints(previousFacingMode, { fallback: true }),
              );
              const attached = await attachAndPublishStream(fallbackStream, previousFacingMode);
              if (!attached) {
                return false;
              }
            } catch (fallbackError) {
              stopCamera();
              const fallbackReason = resolveCameraErrorReason(fallbackError);
              setCameraErrorReason(fallbackReason);
              toast({
                title: "Chưa mở lại được camera",
                description: "Mở hộp thoại hướng dẫn cấp quyền camera và bấm thử lại.",
                variant: "destructive",
              });
              return false;
            }
          }
          toast({
            title: "Thiết bị chỉ có 1 camera",
            description: "Giữ nguyên camera hiện tại để không gián đoạn hình ảnh.",
          });
          return false;
        }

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
        if (mountedRef.current && requestId === cameraRequestIdRef.current) {
          setCameraLoading(false);
        }
      }
    },
    [
      currentIdentity,
      normalizedRoomId,
      publishLiveLocalVideoTrack,
      stopCamera,
      stopLocalMediaResources,
      toast,
      useRealBackend,
    ],
  );

  const handleToggleCamera = React.useCallback(() => {
    if (cameraActive) {
      stopCamera();
      return;
    }
    void requestCamera();
  }, [cameraActive, requestCamera, stopCamera]);

  const handleSwitchCamera = React.useCallback(() => {
    const nextFacingMode = getOppositeCameraFacingMode(cameraFacingModeRef.current);
    if (!cameraActiveRef.current) {
      cameraFacingModeRef.current = nextFacingMode;
      setCameraFacingMode(nextFacingMode);
      toast({
        title: nextFacingMode === "environment" ? "Đã chọn camera sau" : "Đã chọn camera trước",
        description: "Hướng camera sẽ áp dụng khi bạn bật camera.",
      });
      return;
    }
    void requestCamera({
      facingMode: nextFacingMode,
      exactFacingMode: true,
      fallbackOnOverconstrained: true,
    });
  }, [requestCamera, toast]);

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

  // Host admits a waiting-room member into the main lobby (strictly capped at configured `x` targetParticipantCount).
  const handleAcceptPending = React.useCallback(
    async (targetIdentity: string) => {
      if (!permissions.canManageRoom) return;
      const latestAdmitted = syncedSettingsRef.current.admittedIdentities ?? admittedIdentities;
      const alreadyAdmitted = admittedParticipants.some(
        (participant) => participant.identity === targetIdentity,
      );
      if (
        !alreadyAdmitted &&
        !canAdmitMoreParticipants(admittedParticipants.length, targetParticipantCount)
      ) {
        toast({
          title: `Phòng đã đủ ${targetParticipantCount}/${targetParticipantCount} người`,
          description: "Không thể duyệt vượt quá số người đã cấu hình.",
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

      setAdmittedIdentities(nextAdmitted);

      let resetPatch: { readyResetNonce?: number } = {};
      if (!alreadyAdmitted) {
        const nextNonce = readyResetNonceRef.current + 1;
        readyResetNonceRef.current = nextNonce;
        localReadyRef.current = false;
        setLocalReady(false);
        setReadyByIdentity((previous) =>
          resetReadyMapForParticipants(participantsRef.current, currentIdentity, previous),
        );
        void realtimeRef.current?.bus
          .send({ type: "READY", payload: { ready: false } })
          .catch(() => {});
        resetPatch = { readyResetNonce: nextNonce };
      }

      await persistAndBroadcastHostSettings({
        admittedIdentities: nextAdmitted,
        ...resetPatch,
      });
      toast({
        title: `Đã duyệt ${targetIdentity} vào Lobby`,
        variant: "accent",
      });
    },
    [
      admittedIdentities,
      admittedParticipants,
      currentIdentity,
      hostIdentity,
      participants,
      permissions.canManageRoom,
      persistAndBroadcastHostSettings,
      targetParticipantCount,
      toast,
    ],
  );

  const handleChangeTargetParticipantCount = React.useCallback(
    (nextCount: number) => {
      if (!permissions.canManageRoom || configLocked) return;
      const normalized = normalizeTargetParticipantCount(nextCount, 2);
      setTargetParticipantCount(normalized);
      const validFrame = resolveValidFrameForParticipantCount(
        selectedFrameIdRef.current,
        normalized,
      );
      if (validFrame.id !== selectedFrameIdRef.current) {
        selectedFrameIdRef.current = validFrame.id;
        setSelectedFrameId(validFrame.id);
      }
    },
    [configLocked, permissions.canManageRoom],
  );

  const handleChangeMaxSessions = React.useCallback(
    (nextLimit: number | null) => {
      if (!permissions.canManageRoom || configLocked) return;
      setMaxSessions(nextLimit);
    },
    [configLocked, permissions.canManageRoom],
  );

  const handleSelectFrame = React.useCallback(
    (frameId: FrameLayoutKind) => {
      if (!permissions.canSelectFrame || configLocked) {
        return;
      }
      const nextPreset = getRoomFramePreset(frameId);
      if (
        !isFrameAllowedForParticipantCount(nextPreset.manifest.slots.length, targetParticipantCount)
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
    },
    [configLocked, permissions.canSelectFrame, selectedFrameId, targetParticipantCount],
  );

  // Host Step 01 -> Step 02: Confirm & permanently lock room configuration, then open 3-column Lobby.
  const handleConfirmConfig = React.useCallback(async () => {
    if (!permissions.canManageRoom || isConfirmingConfig) return;
    setIsConfirmingConfig(true);
    try {
      const normalizedCount = normalizeTargetParticipantCount(targetParticipantCount, 2);
      const validFrame = resolveValidFrameForParticipantCount(
        selectedFrameIdRef.current,
        normalizedCount,
      );
      selectedFrameIdRef.current = validFrame.id;
      setSelectedFrameId(validFrame.id);
      const nextMode: RoomMode = normalizedCount === 1 ? "solo" : "group";
      const nextAdmitted = Array.from(
        new Set([...(hostIdentity ? [hostIdentity] : []), ...admittedIdentities]),
      );

      setConfigLocked(true);
      setAdmittedIdentities(nextAdmitted);
      setCustomSlotAssignments(null);
      stepRef.current = "lobby";
      setStep("lobby");
      await persistAndBroadcastHostSettings({
        roomMode: nextMode,
        targetParticipantCount: normalizedCount,
        configLocked: true,
        framePresetId: validFrame.id,
        slotAssignments: [],
        maxSessions,
        flowStep: "lobby",
        admittedIdentities: nextAdmitted,
      });
      toast({
        title: "Đã xác nhận cấu hình phòng",
        description: `Phòng ${normalizedCount} người · ${validFrame.label}. Chia sẻ mã PIN hoặc QR ở Lobby.`,
        variant: "accent",
      });
    } finally {
      setIsConfirmingConfig(false);
    }
  }, [
    admittedIdentities,
    hostIdentity,
    isConfirmingConfig,
    maxSessions,
    permissions.canManageRoom,
    persistAndBroadcastHostSettings,
    targetParticipantCount,
    toast,
  ]);

  const handleAssignSlot = React.useCallback(
    (slotIndex: number, targetIdentity: string) => {
      if (!permissions.canManageRoom) return;
      const totalSlots = activeFrame.manifest.slots.length;
      if (slotIndex < 0 || slotIndex >= totalSlots) return;
      const normalizedIdentity = targetIdentity.trim();
      if (
        !admittedParticipants.some((participant) => participant.identity === normalizedIdentity)
      ) {
        return;
      }
      const nextAssignments = [...resolvedSlotAssignmentsRef.current];
      while (nextAssignments.length < totalSlots) {
        nextAssignments.push(null);
      }
      nextAssignments[slotIndex] = normalizedIdentity;
      const normalizedAssignments = resolveSlotAssignments(
        admittedParticipants,
        totalSlots,
        nextAssignments,
      );
      resolvedSlotAssignmentsRef.current = normalizedAssignments;
      setCustomSlotAssignments(normalizedAssignments);
      void persistAndBroadcastHostSettings({ slotAssignments: normalizedAssignments });
    },
    [
      activeFrame.manifest.slots.length,
      admittedParticipants,
      permissions.canManageRoom,
      persistAndBroadcastHostSettings,
    ],
  );

  // Host Step 02 -> Step 03: Start Capture ONLY when exact `x` participants are in Lobby AND all are Ready.
  const handleStartCaptureFromLobby = React.useCallback(() => {
    const allAdmittedReady =
      admittedParticipants.length > 0 &&
      admittedParticipants.every((participant) => Boolean(readyByIdentity[participant.identity]));
    if (
      !canHostStartFromLobby({
        canManageRoom: permissions.canManageRoom,
        admittedCount: admittedParticipants.length,
        targetParticipantCount,
        readyCount,
        allAdmittedReady,
      })
    ) {
      toast({
        title: "Chưa đủ điều kiện bắt đầu chụp",
        description: `Cần đủ đúng ${targetParticipantCount} người trong Lobby và tất cả đã bấm Sẵn sàng.`,
        variant: "destructive",
      });
      return;
    }
    if (shots.length === 0 && !canStartNextSession(completedSessions, maxSessions)) {
      toast({
        title: `Đã đạt giới hạn ${maxSessions} phiên chụp`,
        description: "Bấm Kết thúc để mở Thư viện ảnh và Chỉnh ảnh.",
        variant: "destructive",
      });
      return;
    }
    clearScheduledTimers();
    countdownRef.current = null;
    pendingResultAfterCountdownRef.current = false;
    setRetainedResultAfterEnd(false);
    setCountdown(null);
    sessionCountedRef.current = false;
    setStripDecision("pending");
    setSavedDraftId(null);
    stepRef.current = "capture";
    setStep("capture");
    void persistAndBroadcastHostSettings({
      flowStep: "capture",
      framePresetId: activeFrame.id,
      slotAssignments: resolvedSlotAssignmentsRef.current,
      configLocked: true,
    });
  }, [
    activeFrame.id,
    admittedParticipants,
    clearScheduledTimers,
    completedSessions,
    maxSessions,
    permissions.canManageRoom,
    persistAndBroadcastHostSettings,
    readyByIdentity,
    readyCount,
    shots.length,
    targetParticipantCount,
    toast,
  ]);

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
    stepRef.current = "capture";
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
    const nextCompleted = sessionCountedRef.current
      ? completedSessionsRef.current
      : completedSessionsRef.current + 1;
    sessionCountedRef.current = true;
    completedSessionsRef.current = nextCompleted;
    setCompletedSessions(nextCompleted);
    setStripDecision("pending");
    setSavedDraftId(null);
    stepRef.current = "result";
    setStep("result");
    if (permissions.canManageRoom) {
      void persistAndBroadcastHostSettings({
        flowStep: "result",
        completedSessions: nextCompleted,
      });
    }
  }, [
    activeFrame.manifest.slots.length,
    permissions.canManageRoom,
    persistAndBroadcastHostSettings,
    shots.length,
  ]);

  const handleSaveSessionDraft = React.useCallback((): string | null => {
    if (stripDecision === "saved") return savedDraftId;
    if (stripDecision === "discarded") return null;
    if (isRoomEnded && shotHistoryRef.current.shots.length > 0) {
      setRetainedResultAfterEnd(true);
    }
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
    return created.id;
  }, [
    activeFrame.id,
    activeFrame.label,
    activeFrame.manifest.slots.length,
    completedSessions,
    currentIdentity,
    displayRoomCode,
    effectiveEffectId,
    isRoomEnded,
    normalizedRoomId,
    savedDraftId,
    shots,
    stripDecision,
    toast,
  ]);

  const handleDiscardSessionStrip = React.useCallback(() => {
    if (isRoomEnded && shotHistoryRef.current.shots.length > 0) {
      setRetainedResultAfterEnd(true);
    }
    if (savedDraftId) {
      deletePersonalStripDraft(savedDraftId);
      setSavedDraftId(null);
    }
    setStripDecision("discarded");
    toast({
      title: "Đã bỏ qua strip phiên này",
      description: "Strip này sẽ không xuất hiện trong Thư viện ảnh.",
    });
  }, [isRoomEnded, savedDraftId, toast]);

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
    countdownRef.current = null;
    pendingResultAfterCountdownRef.current = false;
    setRetainedResultAfterEnd(false);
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
    // Keep locked config & frame; move directly into fresh capture rounds for the next session.
    stepRef.current = "capture";
    setStep("capture");
    const nextRevision = computeNextShotSyncRevision();
    void persistAndBroadcastHostSettings({
      flowStep: "capture",
      shotSync: {
        revision: nextRevision,
        kind: "retake-all",
        shotCount: 0,
      },
    });
    toast({
      title: "Bắt đầu phiên chụp tiếp theo",
      description: `Khung ${activeFrame.label} (${activeFrame.manifest.slots.length} round) sẵn sàng chụp.`,
      variant: "accent",
    });
  }, [
    activeFrame.label,
    activeFrame.manifest.slots.length,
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

      let exited = false;
      try {
        if (useRealBackend && !isRoomEnded) {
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
        exited = true;
        setHasExitedFlow(true);
        setLockConfig({ locked: false });
        navigateTo(destinationHref);
      } finally {
        if (!exited) {
          setIsLeavingRoom(false);
        }
      }
    },
    [
      clearScheduledTimers,
      isLeavingRoom,
      isRoomEnded,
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
  const keepResultAfterEnd =
    shouldKeepResultOpenAfterRoomEnd({
      isRoomEnded,
      step,
      stripDecision,
      shotCount: shots.length,
      retainedAfterEnd: retainedResultAfterEnd,
    }) ||
    (isRoomEnded && step === "capture" && countdown !== null);
  const isFlowActive =
    !isKickedSelf && (!isRoomEnded || keepResultAfterEnd) && !connectionError && !hasExitedFlow;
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

  const handleSaveAndFinish = React.useCallback(
    (destination: "gallery" | "studio") => {
      const draftId = handleSaveSessionDraft();
      const targetHref =
        destination === "studio"
          ? draftId
            ? `/studio?stripId=${encodeURIComponent(draftId)}`
            : "/studio"
          : "/gallery";
      void handleLeaveRoom(targetHref, { allowEndRoomOnConflict: true });
    },
    [handleLeaveRoom, handleSaveSessionDraft],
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
          description={`Yêu cầu vào phòng ${displayRoomCode} đã bị từ chối hoặc phiên chụp đã kết thúc đối với bạn.`}
          action={
            <Button asChild variant="pill">
              <Link href="/room">Quay về sảnh phòng</Link>
            </Button>
          }
        />
      </main>
    );
  }

  if (isRoomEnded && !keepResultAfterEnd) {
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
      <main
        data-slot="room-lobby-flow"
        data-step="waiting"
        data-mode={effectiveMode}
        data-role="member"
        className="flex min-h-screen w-full flex-1 flex-col"
      >
        <StepBar
          sticky
          oneWay
          steps={MEMBER_ROOM_FLOW_STEPS}
          currentStep="waiting"
          backLabel={isLeavingRoom ? "Đang rời…" : "Rời phòng"}
          backVariant="destructive"
          backDisabled={isLeavingRoom}
          onBack={() => {
            void handleLeaveRoom("/room");
          }}
          roomCode={displayRoomCode}
          rightSlot={
            <Badge variant="outline" data-slot="room-mode-role-badge">
              Phòng chờ · member
            </Badge>
          }
        />

        <WaitingRoomScreen
          roomCode={displayRoomCode}
          currentIdentity={currentIdentity}
          hostIdentity={hostIdentity}
          isLeaving={isLeavingRoom}
          cameraActive={cameraActive}
          cameraLoading={cameraLoading}
          cameraFacingMode={cameraFacingMode}
          cameraErrorReason={cameraErrorReason}
          videoRef={videoRef}
          onToggleCamera={handleToggleCamera}
          onSwitchCamera={handleSwitchCamera}
          onRetryCamera={() => {
            void requestCamera();
          }}
          onDismissCameraError={() => setCameraErrorReason(null)}
          micEnabled={micEnabled}
          onToggleMic={() => setMicEnabled((prev) => !prev)}
          onLeaveRoom={() => {
            void handleLeaveRoom("/room");
          }}
        />
      </main>
    );
  }

  const flowSteps = permissions.canManageRoom ? HOST_ROOM_FLOW_STEPS : MEMBER_ROOM_FLOW_STEPS;
  const showStepBarRoomCode = step === "lobby" || step === "result";

  return (
    <main
      data-slot="room-lobby-flow"
      data-step={step}
      data-mode={effectiveMode}
      data-role={activeRole}
      data-target-count={targetParticipantCount}
      data-admitted-count={admittedParticipants.length}
      data-pending-count={pendingParticipants.length}
      className="flex min-h-screen w-full flex-1 flex-col"
    >
      <StepBar
        sticky
        oneWay
        steps={flowSteps}
        currentStep={step}
        onBack={() => {
          void handleLeaveRoom("/room", { allowEndRoomOnConflict: true });
        }}
        backLabel={isLeavingRoom ? "Đang rời…" : "Rời phòng"}
        backVariant="destructive"
        backDisabled={isLeavingRoom}
        roomCode={showStepBarRoomCode ? displayRoomCode : null}
        onCopyRoomCode={(code) => {
          toast({
            title: "Đã copy mã phòng",
            description: `Gửi mã ${code} cho bạn bè để cùng vào Phòng chờ.`,
            variant: "accent",
          });
        }}
        rightSlot={
          step === "capture" ? (
            <Badge variant="outline" data-slot="room-mode-role-badge">
              Round {Math.min(shots.length, activeFrame.manifest.slots.length)}/
              {activeFrame.manifest.slots.length}
            </Badge>
          ) : (
            <Badge variant="outline" data-slot="room-mode-role-badge">
              {admittedParticipants.length}/{targetParticipantCount} người · {activeRole}
            </Badge>
          )
        }
      />

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-5 sm:px-6 sm:py-6">
        {step === "config" ? (
          <RoomConfigStep
            targetParticipantCount={targetParticipantCount}
            onChangeTargetParticipantCount={handleChangeTargetParticipantCount}
            selectedFrameId={activeFrame.id}
            onSelectFrame={handleSelectFrame}
            maxSessions={maxSessions}
            onChangeMaxSessions={handleChangeMaxSessions}
            onConfirmConfig={() => {
              void handleConfirmConfig();
            }}
            isSubmitting={isConfirmingConfig}
          />
        ) : null}

        {step === "lobby" ? (
          <LobbyStep
            roomId={normalizedRoomId}
            roomCode={displayRoomCode}
            roomPin={roomPin}
            currentIdentity={currentIdentity}
            hostIdentity={hostIdentity}
            targetParticipantCount={targetParticipantCount}
            activeFrame={activeFrame}
            admittedParticipants={admittedParticipants}
            pendingParticipants={pendingParticipants}
            readyByIdentity={readyByIdentity}
            camEnabledByIdentity={camEnabledByIdentity}
            slotAssignments={resolvedSlotAssignments}
            onAssignSlot={handleAssignSlot}
            localStream={localCameraStream}
            remoteTracksByIdentity={remoteTracksByIdentity}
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
            cameraActive={cameraActive}
            cameraLoading={cameraLoading}
            cameraFacingMode={cameraFacingMode}
            cameraErrorReason={cameraErrorReason}
            videoRef={videoRef}
            onToggleCamera={handleToggleCamera}
            onSwitchCamera={handleSwitchCamera}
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
            onStartCapture={handleStartCaptureFromLobby}
            onLeaveRoom={() => {
              void handleLeaveRoom("/room", { allowEndRoomOnConflict: true });
            }}
            isLeaving={isLeavingRoom}
            onCopyPin={() => {
              toast({
                title: "Đã sao chép mã PIN",
                description: `Mã phòng ${displayRoomCode} đã lưu vào clipboard.`,
                variant: "accent",
              });
            }}
            onCopyInviteLink={() => {
              toast({
                title: "Đã sao chép link mời",
                description: "Gửi link này để bạn bè vào thẳng Phòng chờ.",
                variant: "accent",
              });
            }}
          />
        ) : null}

        {step === "capture" ? (
          <BoothCaptureStep
            mode={effectiveMode}
            roomCode={displayRoomCode}
            currentIdentity={currentIdentity}
            hostIdentity={hostIdentity}
            participants={admittedParticipants}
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
            slotAssignments={resolvedSlotAssignments}
            canUndoLastShot={canUndoLastShot}
            activeEffectId={effectiveEffectId}
            onSelectEffect={handleSelectEffect}
            countdown={countdown}
            flashActive={flashActive}
            cameraActive={cameraActive}
            cameraLoading={cameraLoading}
            cameraFacingMode={cameraFacingMode}
            cameraErrorReason={cameraErrorReason}
            camEnabledByIdentity={camEnabledByIdentity}
            remoteTracksByIdentity={remoteTracksByIdentity}
            videoRef={videoRef}
            onRegisterTileVideo={handleRegisterTileVideo}
            onToggleCamera={handleToggleCamera}
            onSwitchCamera={handleSwitchCamera}
            onRetryCamera={() => {
              void requestCamera();
            }}
            onDismissCameraError={() => setCameraErrorReason(null)}
            onStartAutoCapture={handleStartAutoCapture}
            onStartSingleCapture={handleStartSingleCapture}
            onContinueToResult={handleContinueToResult}
            onRetakeAll={handleRetakeAll}
            onUndoLastShot={handleUndoLastShot}
          />
        ) : null}

        {step === "result" ? (
          <StripResultStep
            mode={effectiveMode}
            roomCode={displayRoomCode}
            activeFrame={activeFrame}
            shots={shots}
            slotAssignments={resolvedSlotAssignments}
            activeEffectId={effectiveEffectId}
            canStartAnotherSession={permissions.canManageRoom}
            roomEndedByHost={isRoomEnded}
            completedSessions={Math.max(1, completedSessions)}
            maxSessions={maxSessions}
            stripDecision={stripDecision}
            savedDraftId={savedDraftId}
            isFinishing={isLeavingRoom}
            onSaveDraft={() => {
              handleSaveSessionDraft();
            }}
            onDiscardStrip={handleDiscardSessionStrip}
            onStartNextSession={handleStartNextSession}
            onSaveAndFinish={handleSaveAndFinish}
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
      </div>
    </main>
  );
}
