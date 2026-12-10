import { can } from "@/core/auth";
import type { FrameManifest, ParticipantRole, RoomParticipant } from "@/core/contracts";
import type { CameraPermissionErrorReason, StepBarItem } from "@/core/ui";
import { mapMediaErrorToReason } from "@/core/ui";

export type RoomFlowStep = "config" | "lobby" | "capture" | "result";

export type CameraFacingMode = "user" | "environment";

export type RoomMode = "solo" | "couple" | "group";

export type BoothEffectId = "original" | "bw" | "merge";

export type FrameLayoutKind = "slots-2" | "slots-3" | "slots-4" | "slots-6" | "slots-8";

export const MAX_ROOM_PARTICIPANTS = 4;

export interface RoomFramePreset {
  readonly id: FrameLayoutKind;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly aspectHint: string;
  readonly category: "vertical" | "grid";
  readonly manifest: FrameManifest;
}

export interface BoothEffectOption {
  readonly id: BoothEffectId;
  readonly label: string;
  readonly description: string;
  readonly minParticipants: number;
}

export interface CapturedShotTile {
  readonly identity: string;
  readonly role: ParticipantRole;
  readonly cameraActive: boolean;
  readonly colStart: number;
  readonly rowStart: number;
  readonly colSpan: number;
  readonly rowSpan: number;
  readonly isFeaturedHost: boolean;
}

export interface CapturedShot {
  readonly id: string;
  readonly round: number;
  readonly slotIndex: number;
  readonly ownerIdentity?: string | null;
  readonly capturedAt: string;
  readonly effectId: BoothEffectId;
  readonly dataUrl: string | null;
  readonly participantCount: number;
  readonly gridCols?: number;
  readonly gridRows?: number;
  readonly tiles?: readonly CapturedShotTile[];
}

export interface ActiveCountdownState {
  readonly sessionId: string;
  readonly requestId: string;
  readonly round: number;
  readonly delayMs: number;
  readonly endsAt: number;
  readonly remainingMs: number;
  readonly autoRemainingRounds: number;
}

export interface RoomPermissions {
  readonly canManageRoom: boolean;
  readonly canStartShot: boolean;
  readonly canSelectFrame: boolean;
  readonly canLockRoom: boolean;
  readonly canKickParticipant: boolean;
}

export interface BoothCameraGridTile {
  readonly participant: RoomParticipant;
  readonly isHost: boolean;
  readonly isFeaturedHost: boolean;
  readonly colStart: number;
  readonly rowStart: number;
  readonly colSpan: number;
  readonly rowSpan: number;
}

export interface BoothCameraGridLayout {
  readonly cols: number;
  readonly rows: number;
  readonly pattern: "1x1" | "1x2" | "2x2" | "2x3" | "2x4" | "odd-3" | "odd-5" | "odd-7";
  readonly tiles: readonly BoothCameraGridTile[];
}

export interface EqualBoothCameraGridLayout {
  readonly cols: number;
  readonly rows: number;
  readonly pattern: "1x1" | "1x2" | "1x3" | "2x2";
  readonly tiles: readonly BoothCameraGridTile[];
}

export interface BoothTurnInfo {
  readonly slotIndex: number;
  readonly slotNumber: number;
  readonly roundNumber: number;
  readonly totalSlots: number;
  readonly activeIdentity: string | null;
}

export interface ShotHistoryState {
  readonly shots: readonly CapturedShot[];
  readonly canUndoLastShot: boolean;
}

export type RoomShotSyncAction =
  | { readonly revision: number; readonly kind: "undo-last"; readonly shotCount: number }
  | { readonly revision: number; readonly kind: "retake-all"; readonly shotCount: 0 };

export interface RoomSyncSettings {
  readonly roomMode?: RoomMode;
  readonly flowStep?: RoomFlowStep;
  readonly targetParticipantCount?: number;
  readonly configLocked?: boolean;
  readonly admittedIdentities?: readonly string[];
  readonly maxSessions?: number | null;
  readonly completedSessions?: number;
  readonly framePresetId?: FrameLayoutKind;
  readonly slotAssignments?: readonly (string | null)[];
  readonly effectId?: BoothEffectId;
  readonly readyResetNonce?: number;
  readonly shotSync?: RoomShotSyncAction;
}

export const HOST_ROOM_FLOW_STEPS: readonly StepBarItem[] = [
  { id: "config", number: "01", label: "Cấu hình" },
  { id: "lobby", number: "02", label: "Lobby" },
  { id: "capture", number: "03", label: "Chụp ảnh" },
  { id: "result", number: "04", label: "Kết thúc" },
];

export const MEMBER_ROOM_FLOW_STEPS: readonly StepBarItem[] = [
  { id: "waiting", number: "01", label: "Phòng chờ" },
  { id: "lobby", number: "02", label: "Lobby" },
  { id: "capture", number: "03", label: "Chụp ảnh" },
  { id: "result", number: "04", label: "Kết thúc" },
];

export const ROOM_FLOW_STEPS: readonly StepBarItem[] = HOST_ROOM_FLOW_STEPS;

const ROOM_FLOW_STEP_ORDER: Readonly<Record<RoomFlowStep, number>> = {
  config: 0,
  lobby: 1,
  capture: 2,
  result: 3,
};

export const ROOM_FRAME_PRESETS: readonly RoomFramePreset[] = [
  {
    id: "slots-2",
    label: "2 ảnh",
    shortLabel: "2 ảnh",
    description: "2 slot khổ lớn xếp dọc, tôn rõ biểu cảm khi chụp đơn hoặc 2 người.",
    aspectHint: "2 slot · 2 round",
    category: "vertical",
    manifest: {
      version: 1,
      width: 900,
      height: 1400,
      overlay: "frames/strip-2-slots.png",
      slots: [
        { x: 64, y: 80, width: 772, height: 540, radius: 16 },
        { x: 64, y: 664, width: 772, height: 540, radius: 16 },
      ],
    },
  },
  {
    id: "slots-3",
    label: "3 ảnh",
    shortLabel: "3 ảnh",
    description: "Strip 3 slot xếp dọc, phù hợp khi chụp đơn hoặc nhóm 3 người.",
    aspectHint: "3 slot · 3 round",
    category: "vertical",
    manifest: {
      version: 1,
      width: 600,
      height: 1440,
      overlay: "frames/strip-3-slots.png",
      slots: [
        { x: 48, y: 64, width: 504, height: 380, radius: 16 },
        { x: 48, y: 476, width: 504, height: 380, radius: 16 },
        { x: 48, y: 888, width: 504, height: 380, radius: 16 },
      ],
    },
  },
  {
    id: "slots-4",
    label: "4 ảnh",
    shortLabel: "4 ảnh",
    description: "Lưới 2×2 cân đối gồm 4 slot, hợp cho 1, 2 hoặc 4 người.",
    aspectHint: "4 slot · 4 round",
    category: "grid",
    manifest: {
      version: 1,
      width: 1200,
      height: 1500,
      overlay: "frames/strip-4-slots.png",
      slots: [
        { x: 72, y: 96, width: 504, height: 560, radius: 16 },
        { x: 624, y: 96, width: 504, height: 560, radius: 16 },
        { x: 72, y: 704, width: 504, height: 560, radius: 16 },
        { x: 624, y: 704, width: 504, height: 560, radius: 16 },
      ],
    },
  },
  {
    id: "slots-6",
    label: "6 ảnh",
    shortLabel: "6 ảnh",
    description: "Lưới 2×3 gồm 6 slot, hợp cho chụp đơn, 2 người hoặc 3 người.",
    aspectHint: "6 slot · 6 round",
    category: "grid",
    manifest: {
      version: 1,
      width: 1200,
      height: 1800,
      overlay: "frames/strip-6-slots.png",
      slots: [
        { x: 72, y: 72, width: 504, height: 480, radius: 16 },
        { x: 624, y: 72, width: 504, height: 480, radius: 16 },
        { x: 72, y: 588, width: 504, height: 480, radius: 16 },
        { x: 624, y: 588, width: 504, height: 480, radius: 16 },
        { x: 72, y: 1104, width: 504, height: 480, radius: 16 },
        { x: 624, y: 1104, width: 504, height: 480, radius: 16 },
      ],
    },
  },
  {
    id: "slots-8",
    label: "8 ảnh",
    shortLabel: "8 ảnh",
    description: "Lưới 2×4 gồm 8 slot đầy đủ nhất, hợp cho 1, 2 hoặc 4 người.",
    aspectHint: "8 slot · 8 round",
    category: "grid",
    manifest: {
      version: 1,
      width: 1200,
      height: 2100,
      overlay: "frames/strip-8-slots.png",
      slots: [
        { x: 72, y: 64, width: 504, height: 440, radius: 14 },
        { x: 624, y: 64, width: 504, height: 440, radius: 14 },
        { x: 72, y: 536, width: 504, height: 440, radius: 14 },
        { x: 624, y: 536, width: 504, height: 440, radius: 14 },
        { x: 72, y: 1008, width: 504, height: 440, radius: 14 },
        { x: 624, y: 1008, width: 504, height: 440, radius: 14 },
        { x: 72, y: 1480, width: 504, height: 440, radius: 14 },
        { x: 624, y: 1480, width: 504, height: 440, radius: 14 },
      ],
    },
  },
] as const;

export const BOOTH_EFFECTS: readonly BoothEffectOption[] = [
  {
    id: "original",
    label: "Gốc",
    description: "Giữ màu tự nhiên từ nguồn camera.",
    minParticipants: 1,
  },
  {
    id: "bw",
    label: "Trắng đen",
    description: "Tương phản film monochrome cổ điển.",
    minParticipants: 1,
  },
  {
    id: "merge",
    label: "Merge (từ 2 người)",
    description: "Chỉ host bật được khi room có từ 2 người trở lên.",
    minParticipants: 2,
  },
] as const;

export function isRoomMode(value: unknown): value is RoomMode {
  return value === "solo" || value === "couple" || value === "group";
}

export function isFrameLayoutKind(value: unknown): value is FrameLayoutKind {
  return (
    value === "slots-2" ||
    value === "slots-3" ||
    value === "slots-4" ||
    value === "slots-6" ||
    value === "slots-8"
  );
}

/** Normalize current or legacy frame preset IDs to the fixed 5-preset set (2, 3, 4, 6, 8 slots). */
export function normalizeFrameLayoutKind(value: unknown): FrameLayoutKind | undefined {
  if (isFrameLayoutKind(value)) {
    return value;
  }
  switch (value) {
    case "duo-2":
      return "slots-2";
    case "vertical-3":
      return "slots-3";
    case "vertical-4":
    case "grid-2x2":
      return "slots-4";
    default:
      return undefined;
  }
}

export function isBoothEffectId(value: unknown): value is BoothEffectId {
  return value === "original" || value === "bw" || value === "merge";
}

export function getRoomFramePreset(frameId: string | null | undefined): RoomFramePreset {
  const normalized = normalizeFrameLayoutKind(frameId);
  return (
    ROOM_FRAME_PRESETS.find((preset) => preset.id === normalized) ??
    ROOM_FRAME_PRESETS.find((preset) => preset.id === "slots-4") ??
    ROOM_FRAME_PRESETS[0]
  );
}

/** Return all presets from the fixed {2, 3, 4, 6, 8} catalog allowed for `participantCount` (1..4). */
export function getAllowedFramePresets(participantCount: number): readonly RoomFramePreset[] {
  return ROOM_FRAME_PRESETS.filter((preset) =>
    isFrameAllowedForParticipantCount(preset.manifest.slots.length, participantCount),
  );
}

/** Ensure the active frame preset satisfies `slot % x === 0` for `x` admitted participants (`x > 1`). */
export function resolveValidFrameForParticipantCount(
  frameId: string | null | undefined,
  participantCount: number,
): RoomFramePreset {
  const candidate = getRoomFramePreset(frameId);
  if (isFrameAllowedForParticipantCount(candidate.manifest.slots.length, participantCount)) {
    return candidate;
  }
  const allowed = getAllowedFramePresets(participantCount);
  return allowed[0] ?? candidate;
}

/** Fixed round count for a capture session equals the chosen frame's slot count. */
export function getRoundCountForFrame(preset: RoomFramePreset): number {
  return preset.manifest.slots.length;
}

export function normalizeRoomMode(value: string | null | undefined): RoomMode {
  if (value === "solo" || value === "couple" || value === "group") {
    return value;
  }
  if (value === "duo") {
    return "couple";
  }
  return "group";
}

export function normalizeParticipantRole(value: string | null | undefined): ParticipantRole {
  return value === "member" ? "member" : "host";
}

export function normalizeTargetParticipantCount(value: unknown, fallback = 2): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(1, Math.min(MAX_ROOM_PARTICIPANTS, Math.floor(value)));
  }
  return Math.max(1, Math.min(MAX_ROOM_PARTICIPANTS, Math.floor(fallback)));
}

export function normalizeRoomFlowStep(
  value: string | null | undefined,
  fallback: RoomFlowStep = "lobby",
): RoomFlowStep {
  if (value === "config" || value === "lobby" || value === "capture" || value === "result") {
    return value;
  }
  if (value === "frame") {
    return "config";
  }
  if (value === "download") {
    return "result";
  }
  return fallback;
}

/** Return true if moving from `currentStep` to `targetStep` goes backward in the one-way flow. */
export function isStepBackward(currentStep: RoomFlowStep, targetStep: RoomFlowStep): boolean {
  return ROOM_FLOW_STEP_ORDER[targetStep] < ROOM_FLOW_STEP_ORDER[currentStep];
}

/**
 * Resolve the authoritative one-way flow step from synced room state, role, and URL query.
 * - Members can never enter host-only `"config"`.
 * - Authoritative `syncedFlowStep` always overrides stale URL `?step=` reloads so the flow never regresses.
 * - Once `configLocked` is true, `"config"` is permanently unreachable.
 */
export function resolveAuthoritativeFlowStep(input: {
  role: ParticipantRole;
  syncedFlowStep?: RoomFlowStep;
  configLocked?: boolean;
  requestedStep?: RoomFlowStep;
}): RoomFlowStep {
  const { role, syncedFlowStep, configLocked = false, requestedStep } = input;
  const nonConfig = (candidate: RoomFlowStep | undefined): RoomFlowStep | undefined =>
    candidate && candidate !== "config" ? candidate : undefined;

  if (role === "member") {
    return nonConfig(syncedFlowStep) ?? nonConfig(requestedStep) ?? "lobby";
  }

  if (configLocked) {
    return nonConfig(syncedFlowStep) ?? nonConfig(requestedStep) ?? "lobby";
  }

  return syncedFlowStep ?? requestedStep ?? "config";
}

/** Read the actual camera facingMode reported by a live MediaStreamTrack when available. */
export function resolveStreamTrackFacingMode(
  track: MediaStreamTrack | null | undefined,
  fallback: CameraFacingMode,
): CameraFacingMode {
  if (!track || typeof track.getSettings !== "function") {
    return fallback;
  }
  try {
    const reported = track.getSettings().facingMode;
    if (reported === "user" || reported === "environment") {
      return reported;
    }
  } catch {
    // Ignore browser getSettings errors and retain requested facingMode.
  }
  return fallback;
}

/**
 * Enforce strict one-way step transitions (`config -> lobby -> capture -> result`).
 * Only allows `result -> capture` when host explicitly starts the next capture session.
 */
export function canTransitionOneWayStep(
  currentStep: RoomFlowStep,
  targetStep: RoomFlowStep,
  options?: { isNextSession?: boolean },
): boolean {
  if (currentStep === targetStep) {
    return false;
  }
  if (currentStep === "result" && targetStep === "capture") {
    return Boolean(options?.isNextSession);
  }
  return ROOM_FLOW_STEP_ORDER[targetStep] === ROOM_FLOW_STEP_ORDER[currentStep] + 1;
}

/** Determine whether a participant identity has been admitted by host into the main lobby. */
export function isParticipantAdmitted(
  identity: string,
  hostIdentity: string | null,
  admittedIdentities: readonly string[] | undefined,
): boolean {
  const normalized = identity.trim();
  if (!normalized) return false;
  if (hostIdentity && normalized === hostIdentity) return true;
  if (!admittedIdentities || admittedIdentities.length === 0) return false;
  return admittedIdentities.includes(normalized);
}

/** Partition LiveKit room participants into admitted lobby members and pending waiting-room members. */
export function partitionRoomParticipants(
  participants: readonly RoomParticipant[],
  hostIdentity: string | null,
  admittedIdentities: readonly string[] | undefined,
  maxAdmitted: number = MAX_ROOM_PARTICIPANTS,
): {
  readonly admitted: readonly RoomParticipant[];
  readonly pending: readonly RoomParticipant[];
} {
  const admitted: RoomParticipant[] = [];
  const pending: RoomParticipant[] = [];
  const effectiveCap = normalizeTargetParticipantCount(maxAdmitted, MAX_ROOM_PARTICIPANTS);

  const isHostParticipant = (participant: RoomParticipant) =>
    hostIdentity !== null
      ? participant.identity === hostIdentity
      : participant.attributes.role === "host";

  // Ensure the authoritative host is always admitted first before applying the configured x-person cap.
  const ordered = [
    ...participants.filter(isHostParticipant),
    ...participants.filter((participant) => !isHostParticipant(participant)),
  ];

  for (const participant of ordered) {
    if (
      (isHostParticipant(participant) ||
        isParticipantAdmitted(participant.identity, hostIdentity, admittedIdentities)) &&
      admitted.length < effectiveCap
    ) {
      admitted.push(participant);
    } else {
      pending.push(participant);
    }
  }

  return { admitted, pending };
}

/** Check whether host can accept another waiting member into the lobby without exceeding `x` target participants. */
export function canAdmitMoreParticipants(
  admittedCount: number,
  targetParticipantCount: number = MAX_ROOM_PARTICIPANTS,
): boolean {
  const cap = normalizeTargetParticipantCount(targetParticipantCount, MAX_ROOM_PARTICIPANTS);
  return admittedCount < cap;
}

/**
 * Host can start capturing from Lobby ONLY when exact `x` (`targetParticipantCount`) participants
 * are admitted in Lobby and EVERY admitted participant has marked themselves as Ready (`Sẵn sàng`).
 */
export function canHostStartFromLobby(input: {
  canManageRoom: boolean;
  admittedCount: number;
  targetParticipantCount: number;
  readyCount: number;
  allAdmittedReady?: boolean;
}): boolean {
  const required = normalizeTargetParticipantCount(input.targetParticipantCount, 1);
  return (
    input.canManageRoom &&
    input.admittedCount === required &&
    input.readyCount === required &&
    (input.allAdmittedReady ?? true)
  );
}

export function getOppositeCameraFacingMode(facingMode: CameraFacingMode): CameraFacingMode {
  return facingMode === "user" ? "environment" : "user";
}

/** Build MediaSource constraints supporting front/rear mobile switching with safe single-camera fallback. */
export function buildCameraStreamConstraints(
  facingMode: CameraFacingMode,
  options?: { exact?: boolean; fallback?: boolean },
): MediaStreamConstraints {
  if (options?.fallback) {
    return {
      video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24 } },
      audio: false,
    };
  }
  return {
    video: {
      width: { ideal: 640 },
      height: { ideal: 360 },
      frameRate: { ideal: 24 },
      facingMode: options?.exact ? { exact: facingMode } : { ideal: facingMode },
    },
    audio: false,
  };
}

/** Detect constraint/not-found errors thrown when a single-camera device cannot satisfy a facingMode switch. */
export function isFacingModeUnsupportedError(error: unknown): boolean {
  const names = new Set([
    "OverconstrainedError",
    "ConstraintNotSatisfiedError",
    "NotFoundError",
    "DevicesNotFoundError",
  ]);
  const extractName = (candidate: unknown): string | null => {
    if (!candidate || typeof candidate !== "object") return null;
    const name = (candidate as { name?: unknown }).name;
    return typeof name === "string" ? name : null;
  };
  const directName = extractName(error);
  if (directName && names.has(directName)) {
    return true;
  }
  if (error && typeof error === "object" && "cause" in error) {
    const causeName = extractName((error as { cause?: unknown }).cause);
    if (causeName && names.has(causeName)) {
      return true;
    }
  }
  return false;
}

/**
 * Check whether a frame slot count is allowed for `x` admitted participants (`1 <= x <= 4`):
 * - `x === 1`: all presets allowed (2, 3, 4, 6, 8)
 * - `x > 1`: only presets satisfying `slotCount % x === 0` (`2 -> 2,4,6,8`; `3 -> 3,6`; `4 -> 4,8`).
 */
export function isFrameAllowedForParticipantCount(
  slotCount: number,
  participantCount: number,
): boolean {
  const clamped = Math.max(1, Math.min(MAX_ROOM_PARTICIPANTS, Math.floor(participantCount)));
  if (clamped === 1) {
    return true;
  }
  return slotCount > 0 && slotCount % clamped === 0;
}

/** Check whether host can start another capture session under the configured max-sessions cap. */
export function canStartNextSession(
  completedSessions: number,
  maxSessions: number | null | undefined,
): boolean {
  if (maxSessions === null || maxSessions === undefined) {
    return true;
  }
  return completedSessions < maxSessions;
}

/** Compute remaining capture sessions (`null` when unlimited). */
export function getRemainingSessions(
  completedSessions: number,
  maxSessions: number | null | undefined,
): number | null {
  if (maxSessions === null || maxSessions === undefined) {
    return null;
  }
  return Math.max(0, maxSessions - completedSessions);
}

/** Resolve all room UI capability gates exclusively through core/auth can(). */
export function resolveRoomPermissions(input: {
  userId: string | null;
  hostId: string | null;
}): RoomPermissions {
  const canManageRoom = can({
    action: "manage-room",
    userId: input.userId,
    hostId: input.hostId,
  });

  return {
    canManageRoom,
    canStartShot: canManageRoom,
    canSelectFrame: canManageRoom,
    canLockRoom: canManageRoom,
    canKickParticipant: canManageRoom,
  };
}

/** Check whether a specific participant row can be kicked by the active user. */
export function canKickTargetParticipant(input: {
  userId: string | null;
  hostId: string | null;
  target: RoomParticipant;
}): boolean {
  if (!input.userId || input.target.identity === input.userId) {
    return false;
  }
  return can({
    action: "manage-room",
    userId: input.userId,
    hostId: input.hostId,
  });
}

/**
 * Check whether an effect option can be selected by the active user.
 * `merge` requires host management permission (`canManageRoom`), non-solo mode, and >= 2 participants.
 */
export function isEffectSelectable(
  effect: BoothEffectOption,
  mode: RoomMode,
  participantCount: number,
  canManageRoom = true,
): boolean {
  if (effect.minParticipants <= 1) {
    return true;
  }
  return canManageRoom && mode !== "solo" && participantCount >= effect.minParticipants;
}

/** Host must have camera turned ON to trigger Auto or Single capture. */
export function canHostStartCapture(input: {
  canStartShot: boolean;
  cameraActive: boolean;
  isCountingDown: boolean;
  allSlotsFilled: boolean;
}): boolean {
  return input.canStartShot && input.cameraActive && !input.isCountingDown && !input.allSlotsFilled;
}

/**
 * Filter room participants for the booth camera grid:
 * - Always keeps the authoritative host (even if host camera is not enabled yet).
 * - Excludes camera-off members when `camEnabledByIdentity` is provided so they occupy zero grid slots.
 */
export function filterBoothGridParticipants(
  participants: readonly RoomParticipant[],
  hostIdentity: string | null,
  camEnabledByIdentity?: Readonly<Record<string, boolean>>,
): readonly RoomParticipant[] {
  const capped = participants.slice(0, MAX_ROOM_PARTICIPANTS);
  if (capped.length === 0 || !camEnabledByIdentity) {
    return capped;
  }

  const hostIndexById =
    hostIdentity !== null
      ? capped.findIndex((participant) => participant.identity === hostIdentity)
      : -1;
  const authoritativeHostIndex =
    hostIndexById !== -1
      ? hostIndexById
      : capped.findIndex((participant) => participant.attributes.role === "host");

  return capped.filter(
    (participant, index) =>
      index === authoritativeHostIndex || Boolean(camEnabledByIdentity[participant.identity]),
  );
}

/**
 * Compute symmetric camera grid geometry for 1 to 8 active-camera participants:
 * - 1: 1×1 full frame
 * - Even (2, 4, 6, 8): equal symmetric tiles (1×2, 2×2, 2×3, 2×4)
 * - Odd (3, 5, 7): host occupies the largest full-height featured tile (row-span-2);
 *   remaining members split the remaining area symmetrically (2×1, 2×2, 2×3).
 */
export function computeBoothCameraGrid(
  participants: readonly RoomParticipant[],
  hostIdentity: string | null,
  camEnabledByIdentity?: Readonly<Record<string, boolean>>,
): BoothCameraGridLayout {
  const capped = filterBoothGridParticipants(participants, hostIdentity, camEnabledByIdentity);
  if (capped.length === 0) {
    return { cols: 1, rows: 1, pattern: "1x1", tiles: [] };
  }

  // Prefer explicit hostIdentity (authoritative DB host) before falling back to participant attributes.
  const hostIndexById =
    hostIdentity !== null
      ? capped.findIndex((participant) => participant.identity === hostIdentity)
      : -1;
  const hostIndex =
    hostIndexById !== -1
      ? hostIndexById
      : capped.findIndex((participant) => participant.attributes.role === "host");

  // Place host first so odd layouts give host the featured span and ordering stays stable.
  const ordered =
    hostIndex > 0
      ? [capped[hostIndex], ...capped.slice(0, hostIndex), ...capped.slice(hostIndex + 1)]
      : [...capped];

  // Guarantee at most one host tile so a demoted peer with stale role attribute still renders as member.
  const isHostParticipant = (index: number) => index === 0;

  const count = ordered.length;

  if (count === 1) {
    return {
      cols: 1,
      rows: 1,
      pattern: "1x1",
      tiles: [
        {
          participant: ordered[0],
          isHost: isHostParticipant(0),
          isFeaturedHost: false,
          colStart: 0,
          rowStart: 0,
          colSpan: 1,
          rowSpan: 1,
        },
      ],
    };
  }

  // Even counts: 2 -> 1×2, 4 -> 2×2, 6 -> 2×3, 8 -> 2×4.
  if (count % 2 === 0) {
    const rows = count === 2 ? 1 : 2;
    const cols = count === 2 ? 2 : count / 2;
    const pattern =
      count === 2 ? "1x2" : count === 4 ? "2x2" : count === 6 ? "2x3" : ("2x4" as const);

    const tiles: BoothCameraGridTile[] = ordered.map((participant, index) => ({
      participant,
      isHost: isHostParticipant(index),
      isFeaturedHost: false,
      colStart: index % cols,
      rowStart: Math.floor(index / cols),
      colSpan: 1,
      rowSpan: 1,
    }));

    return { cols, rows, pattern, tiles };
  }

  // Odd counts (3, 5, 7): host takes left full-height column (rowSpan=2),
  // remaining even members fill the right (cols - 1) × 2 grid symmetrically.
  const memberCols = (count - 1) / 2;
  const cols = memberCols + 1;
  const rows = 2;
  const pattern = count === 3 ? "odd-3" : count === 5 ? "odd-5" : ("odd-7" as const);

  const tiles: BoothCameraGridTile[] = [
    {
      participant: ordered[0],
      isHost: true,
      isFeaturedHost: true,
      colStart: 0,
      rowStart: 0,
      colSpan: 1,
      rowSpan: 2,
    },
    ...ordered.slice(1).map((participant, memberIndex) => ({
      participant,
      isHost: isHostParticipant(memberIndex + 1),
      isFeaturedHost: false,
      colStart: 1 + (memberIndex % memberCols),
      rowStart: Math.floor(memberIndex / memberCols),
      colSpan: 1,
      rowSpan: 1,
    })),
  ];

  return { cols, rows, pattern, tiles };
}

/**
 * Resolve slot -> participant assignments for `slotCount` frame slots.
 * Preserves valid host assignments when present and auto-assigns remaining slots round-robin.
 */
export function resolveSlotAssignments(
  admittedParticipants: readonly RoomParticipant[],
  slotCount: number,
  currentAssignments?: readonly (string | null)[] | null,
): readonly (string | null)[] {
  const safeSlotCount = Math.max(0, Math.floor(slotCount));
  if (safeSlotCount === 0) {
    return [];
  }

  const validIds: string[] = [];
  const seen = new Set<string>();
  for (const participant of admittedParticipants) {
    const id = participant.identity.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    validIds.push(id);
  }

  if (validIds.length === 0) {
    return Array.from({ length: safeSlotCount }, () => null);
  }

  return Array.from({ length: safeSlotCount }, (_, index) => {
    const candidate = currentAssignments?.[index];
    if (typeof candidate === "string") {
      const normalized = candidate.trim();
      if (normalized && seen.has(normalized)) {
        return normalized;
      }
    }
    return validIds[index % validIds.length] ?? null;
  });
}

/** Return 1-based slot numbers assigned to `identity`. */
export function getAssignedSlotsForIdentity(
  assignments: readonly (string | null)[],
  identity: string,
): readonly number[] {
  const normalized = identity.trim();
  if (!normalized) return [];
  const slots: number[] = [];
  assignments.forEach((assigned, index) => {
    if (assigned === normalized) {
      slots.push(index + 1);
    }
  });
  return slots;
}

/** Resolve which participant & slot corresponds to the upcoming capture round. */
export function resolveActiveTurnInfo(input: {
  readonly capturedCount: number;
  readonly totalSlots: number;
  readonly slotAssignments: readonly (string | null)[];
}): BoothTurnInfo | null {
  const { capturedCount, totalSlots, slotAssignments } = input;
  if (totalSlots <= 0 || capturedCount >= totalSlots) {
    return null;
  }
  const slotIndex = Math.max(0, Math.min(capturedCount, totalSlots - 1));
  const slotNumber = slotIndex + 1;
  return {
    slotIndex,
    slotNumber,
    roundNumber: slotNumber,
    totalSlots,
    activeIdentity: slotAssignments[slotIndex] ?? null,
  };
}

/**
 * Compute an equal-sized Booth camera grid for all admitted participants (1..4)
 * without hiding camera-off members or giving host an oversized featured span.
 */
export function computeEqualBoothCameraGrid(
  participants: readonly RoomParticipant[],
  hostIdentity: string | null,
): EqualBoothCameraGridLayout {
  const capped = participants.slice(0, MAX_ROOM_PARTICIPANTS);
  if (capped.length === 0) {
    return { cols: 1, rows: 1, pattern: "1x1", tiles: [] };
  }

  const hostIndexById =
    hostIdentity !== null
      ? capped.findIndex((participant) => participant.identity === hostIdentity)
      : -1;
  const hostIndex =
    hostIndexById !== -1
      ? hostIndexById
      : capped.findIndex((participant) => participant.attributes.role === "host");

  const ordered =
    hostIndex > 0
      ? [capped[hostIndex], ...capped.slice(0, hostIndex), ...capped.slice(hostIndex + 1)]
      : [...capped];

  const count = ordered.length;
  const cols = count === 1 ? 1 : count === 2 ? 2 : count === 3 ? 3 : 2;
  const rows = count === 4 ? 2 : 1;
  const pattern =
    count === 1 ? "1x1" : count === 2 ? "1x2" : count === 3 ? "1x3" : ("2x2" as const);

  const tiles: BoothCameraGridTile[] = ordered.map((participant, index) => ({
    participant,
    isHost: index === 0,
    isFeaturedHost: false,
    colStart: index % cols,
    rowStart: Math.floor(index / cols),
    colSpan: 1,
    rowSpan: 1,
  }));

  return { cols, rows, pattern, tiles };
}

/** Append a newly captured shot and enable single-step undo (`canUndoLastShot = true`). */
export function appendCapturedShot(
  state: ShotHistoryState,
  newShot: CapturedShot,
  totalSlots: number,
): ShotHistoryState {
  if (state.shots.length >= totalSlots) {
    return state;
  }
  const normalizedShot: CapturedShot = {
    ...newShot,
    slotIndex: state.shots.length,
  };
  return {
    shots: [...state.shots, normalizedShot],
    canUndoLastShot: true,
  };
}

/**
 * Identify newly joined remote participant identities compared against the previously seen set.
 * Used to re-broadcast local READY status so late joiners immediately see existing READY states.
 */
export function detectNewlyJoinedParticipantIds(
  previousIds: ReadonlySet<string>,
  nextParticipants: readonly RoomParticipant[],
  selfIdentity: string,
): readonly string[] {
  const newlyJoined: string[] = [];
  for (const participant of nextParticipants) {
    if (participant.identity !== selfIdentity && !previousIds.has(participant.identity)) {
      newlyJoined.push(participant.identity);
    }
  }
  return newlyJoined;
}

/**
 * Undo ONLY the most recent captured shot for host.
 * Always resets `canUndoLastShot` to `false` so previous shots cannot be undone chained.
 */
export function undoLastCapturedShot(
  state: ShotHistoryState,
  canManageRoom: boolean,
): ShotHistoryState {
  if (!canManageRoom || !state.canUndoLastShot || state.shots.length === 0) {
    return state;
  }
  return {
    shots: state.shots.slice(0, -1),
    canUndoLastShot: false,
  };
}

/** Clear all shots when host confirms retake from scratch. */
export function retakeAllCapturedShots(
  state: ShotHistoryState,
  canManageRoom: boolean,
): ShotHistoryState {
  if (!canManageRoom) {
    return state;
  }
  return {
    shots: [],
    canUndoLastShot: false,
  };
}

/** Trim captured shots to the new frame slot count and reset single-shot undo flag. */
export function applyFrameChangeToShots(
  state: ShotHistoryState,
  totalSlots: number,
): ShotHistoryState {
  return {
    shots: state.shots.slice(0, totalSlots).map((shot, index) => ({ ...shot, slotIndex: index })),
    canUndoLastShot: false,
  };
}

/** Apply a remote host shot mutation received via room sync (`ROOM_CHANGED`). */
export function applyRemoteShotSync(
  state: ShotHistoryState,
  action: RoomShotSyncAction,
): ShotHistoryState {
  switch (action.kind) {
    case "retake-all":
      return { shots: [], canUndoLastShot: false };
    case "undo-last": {
      const targetLength = Math.max(0, Math.min(state.shots.length, action.shotCount));
      return {
        shots: state.shots.slice(0, targetLength),
        canUndoLastShot: false,
      };
    }
  }
}

/** Reset READY map to `false` for all known participants and the local identity. */
export function resetReadyMapForParticipants(
  participants: readonly RoomParticipant[],
  currentIdentity: string,
  previous?: Readonly<Record<string, boolean>>,
): Record<string, boolean> {
  const next: Record<string, boolean> = {};
  if (previous) {
    for (const identity of Object.keys(previous)) {
      next[identity] = false;
    }
  }
  for (const participant of participants) {
    next[participant.identity] = false;
  }
  next[currentIdentity] = false;
  return next;
}

/** Safely parse synced room settings stored in `rooms.settings` JSONB or mock room metadata. */
export function parseRoomSyncSettings(raw: unknown): RoomSyncSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const record = raw as Record<string, unknown>;
  const rawRoomMode = record.roomMode === "duo" ? "couple" : record.roomMode;
  const roomMode = isRoomMode(rawRoomMode) ? rawRoomMode : undefined;
  const flowStep =
    typeof record.flowStep === "string" &&
    ["config", "lobby", "frame", "capture", "result", "download"].includes(record.flowStep)
      ? normalizeRoomFlowStep(record.flowStep)
      : undefined;
  const targetParticipantCount =
    typeof record.targetParticipantCount === "number" &&
    Number.isFinite(record.targetParticipantCount) &&
    record.targetParticipantCount >= 1
      ? normalizeTargetParticipantCount(record.targetParticipantCount)
      : undefined;
  const configLocked = typeof record.configLocked === "boolean" ? record.configLocked : undefined;
  const admittedIdentities = Array.isArray(record.admittedIdentities)
    ? Array.from(
        new Set(
          record.admittedIdentities
            .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
            .map((item) => item.trim()),
        ),
      )
    : undefined;
  const hasMaxSessionsKey = "maxSessions" in record;
  const maxSessions = hasMaxSessionsKey
    ? record.maxSessions === null
      ? null
      : typeof record.maxSessions === "number" &&
          Number.isFinite(record.maxSessions) &&
          record.maxSessions >= 1
        ? Math.floor(record.maxSessions)
        : undefined
    : undefined;
  const completedSessions =
    typeof record.completedSessions === "number" &&
    Number.isFinite(record.completedSessions) &&
    record.completedSessions >= 0
      ? Math.floor(record.completedSessions)
      : undefined;
  const framePresetId = normalizeFrameLayoutKind(record.framePresetId);
  const slotAssignments = Array.isArray(record.slotAssignments)
    ? record.slotAssignments
        .slice(0, 8)
        .map((item) => (typeof item === "string" && item.trim().length > 0 ? item.trim() : null))
    : undefined;
  const effectId = isBoothEffectId(record.effectId) ? record.effectId : undefined;
  const readyResetNonce =
    typeof record.readyResetNonce === "number" &&
    Number.isFinite(record.readyResetNonce) &&
    record.readyResetNonce >= 0
      ? record.readyResetNonce
      : undefined;

  let shotSync: RoomShotSyncAction | undefined;
  if (record.shotSync && typeof record.shotSync === "object" && !Array.isArray(record.shotSync)) {
    const syncRecord = record.shotSync as Record<string, unknown>;
    const revision =
      typeof syncRecord.revision === "number" && Number.isFinite(syncRecord.revision)
        ? syncRecord.revision
        : null;
    if (revision !== null) {
      if (syncRecord.kind === "retake-all") {
        shotSync = { revision, kind: "retake-all", shotCount: 0 };
      } else if (
        syncRecord.kind === "undo-last" &&
        typeof syncRecord.shotCount === "number" &&
        Number.isFinite(syncRecord.shotCount)
      ) {
        shotSync = {
          revision,
          kind: "undo-last",
          shotCount: Math.max(0, Math.floor(syncRecord.shotCount)),
        };
      }
    }
  }

  return {
    ...(roomMode ? { roomMode } : {}),
    ...(flowStep ? { flowStep } : {}),
    ...(targetParticipantCount !== undefined ? { targetParticipantCount } : {}),
    ...(configLocked !== undefined ? { configLocked } : {}),
    ...(admittedIdentities !== undefined ? { admittedIdentities } : {}),
    ...(hasMaxSessionsKey && maxSessions !== undefined ? { maxSessions } : {}),
    ...(completedSessions !== undefined ? { completedSessions } : {}),
    ...(framePresetId ? { framePresetId } : {}),
    ...(slotAssignments !== undefined ? { slotAssignments } : {}),
    ...(effectId ? { effectId } : {}),
    ...(readyResetNonce !== undefined ? { readyResetNonce } : {}),
    ...(shotSync ? { shotSync } : {}),
  };
}

const FORBIDDEN_SETTINGS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_SETTINGS_SANITIZE_DEPTH = 16;

function sanitizeSettingsValue(value: unknown, depth: number): unknown {
  if (value === null) {
    return null;
  }
  if (typeof value === "boolean" || typeof value === "string") {
    return value;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value !== "object") {
    return undefined;
  }
  if (depth >= MAX_SETTINGS_SANITIZE_DEPTH) {
    return undefined;
  }
  if (Array.isArray(value)) {
    const cleanArray: unknown[] = [];
    for (const item of value) {
      const sanitizedItem = sanitizeSettingsValue(item, depth + 1);
      if (sanitizedItem !== undefined) {
        cleanArray.push(sanitizedItem);
      }
    }
    return cleanArray;
  }
  const clean: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (FORBIDDEN_SETTINGS_KEYS.has(key)) continue;
    const sanitizedChild = sanitizeSettingsValue(child, depth + 1);
    if (sanitizedChild !== undefined) {
      clean[key] = sanitizedChild;
    }
  }
  return clean;
}

/**
 * Merge incoming remote `RoomSyncSettings` monotonically onto current synced state
 * so stale out-of-order snapshots never regress `readyResetNonce` or `shotSync.revision`.
 */
export function mergeMonotonicRoomSyncSettings(
  current: RoomSyncSettings,
  incoming: RoomSyncSettings,
): RoomSyncSettings {
  const roomMode = incoming.roomMode ?? current.roomMode;
  const configLocked = Boolean(current.configLocked || incoming.configLocked);
  const currentRevision = current.shotSync?.revision ?? -1;
  const hasNewerRetakeAll = Boolean(
    incoming.shotSync &&
    incoming.shotSync.kind === "retake-all" &&
    incoming.shotSync.revision > currentRevision,
  );
  const currentFlowStep = current.flowStep;
  const incomingFlowStep = incoming.flowStep;
  let flowStep: RoomFlowStep | undefined = incomingFlowStep ?? currentFlowStep;
  if (configLocked && flowStep === "config") {
    flowStep = currentFlowStep && currentFlowStep !== "config" ? currentFlowStep : "lobby";
  }
  // Enforce monotonic one-way flow against stale out-of-order snapshots:
  // allow result -> capture ONLY when accompanied by a strictly newer retake-all/next-session revision.
  if (currentFlowStep && incomingFlowStep && isStepBackward(currentFlowStep, incomingFlowStep)) {
    const isNextSessionTransition =
      currentFlowStep === "result" && incomingFlowStep === "capture" && hasNewerRetakeAll;
    if (!isNextSessionTransition) {
      flowStep = currentFlowStep;
    }
  }
  const targetParticipantCount = incoming.targetParticipantCount ?? current.targetParticipantCount;
  const admittedIdentities =
    incoming.admittedIdentities !== undefined
      ? incoming.admittedIdentities
      : current.admittedIdentities;
  const maxSessions = "maxSessions" in incoming ? incoming.maxSessions : current.maxSessions;
  const completedSessions =
    typeof incoming.completedSessions === "number"
      ? Math.max(current.completedSessions ?? 0, incoming.completedSessions)
      : current.completedSessions;
  const framePresetId = incoming.framePresetId ?? current.framePresetId;
  const slotAssignments =
    incoming.slotAssignments !== undefined ? incoming.slotAssignments : current.slotAssignments;
  const effectId = incoming.effectId ?? current.effectId;
  const readyResetNonce =
    typeof incoming.readyResetNonce === "number"
      ? Math.max(current.readyResetNonce ?? 0, incoming.readyResetNonce)
      : current.readyResetNonce;

  let shotSync = current.shotSync;
  if (incoming.shotSync) {
    if (incoming.shotSync.revision >= currentRevision) {
      shotSync = incoming.shotSync;
    }
  }

  return {
    ...(roomMode ? { roomMode } : {}),
    ...(flowStep ? { flowStep } : {}),
    ...(targetParticipantCount !== undefined ? { targetParticipantCount } : {}),
    ...(current.configLocked !== undefined || incoming.configLocked !== undefined
      ? { configLocked }
      : {}),
    ...(admittedIdentities !== undefined ? { admittedIdentities } : {}),
    ...(maxSessions !== undefined ? { maxSessions } : {}),
    ...(completedSessions !== undefined ? { completedSessions } : {}),
    ...(framePresetId ? { framePresetId } : {}),
    ...(slotAssignments !== undefined ? { slotAssignments } : {}),
    ...(effectId ? { effectId } : {}),
    ...(readyResetNonce !== undefined ? { readyResetNonce } : {}),
    ...(shotSync ? { shotSync } : {}),
  };
}

/**
 * Safely clone a raw `rooms.settings` JSON object while stripping prototype-pollution keys.
 * Preserves unknown keys owned by other modules so `PATCH /api/rooms/{roomId}` does not wipe them.
 */
export function sanitizeRoomSettingsRecord(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const sanitized = sanitizeSettingsValue(raw, 0);
  return sanitized && typeof sanitized === "object" && !Array.isArray(sanitized)
    ? (sanitized as Record<string, unknown>)
    : {};
}

/**
 * Merge `ui-shell` synced settings onto existing `rooms.settings` so `k405_patch_room`
 * (which replaces the entire JSONB object) preserves keys written by other modules.
 */
export function mergeRoomSettingsForPatch(
  baseRawSettings: Readonly<Record<string, unknown>>,
  syncSettings: RoomSyncSettings,
): Record<string, unknown> {
  const merged = sanitizeRoomSettingsRecord(baseRawSettings);
  if (syncSettings.roomMode) {
    merged.roomMode = syncSettings.roomMode;
  }
  if (syncSettings.flowStep) {
    merged.flowStep = syncSettings.flowStep;
  }
  if (syncSettings.targetParticipantCount !== undefined) {
    merged.targetParticipantCount = syncSettings.targetParticipantCount;
  }
  if (syncSettings.configLocked !== undefined) {
    merged.configLocked = syncSettings.configLocked;
  }
  if (syncSettings.admittedIdentities !== undefined) {
    merged.admittedIdentities = [...syncSettings.admittedIdentities];
  }
  if ("maxSessions" in syncSettings && syncSettings.maxSessions !== undefined) {
    merged.maxSessions = syncSettings.maxSessions;
  }
  if (syncSettings.completedSessions !== undefined) {
    merged.completedSessions = syncSettings.completedSessions;
  }
  if (syncSettings.framePresetId) {
    merged.framePresetId = syncSettings.framePresetId;
  }
  if (syncSettings.slotAssignments !== undefined) {
    merged.slotAssignments = [...syncSettings.slotAssignments];
  }
  if (syncSettings.effectId) {
    merged.effectId = syncSettings.effectId;
  }
  if (syncSettings.readyResetNonce !== undefined) {
    merged.readyResetNonce = syncSettings.readyResetNonce;
  }
  if (syncSettings.shotSync) {
    merged.shotSync = syncSettings.shotSync;
  }
  return merged;
}

/**
 * Resolve which flow step a peer should remain on after receiving a remote `shotSync` mutation.
 * Moves a member out of Step 03 (`download`) back to Step 02 (`capture`) on `retake-all`
 * or whenever remaining shots no longer satisfy the active frame's slot count.
 */
export function resolveStepAfterRemoteShotSync(
  currentStep: RoomFlowStep,
  action: RoomShotSyncAction,
  totalSlots: number,
): RoomFlowStep {
  if (currentStep !== "result") {
    return currentStep;
  }
  if (action.kind === "retake-all" || !canEnterResultStep(action.shotCount, totalSlots)) {
    return "capture";
  }
  return currentStep;
}

export function getNextRoomStep(step: RoomFlowStep): RoomFlowStep {
  if (step === "config") return "lobby";
  if (step === "lobby") return "capture";
  if (step === "capture") return "result";
  return "result";
}

export function getPreviousRoomStep(step: RoomFlowStep): RoomFlowStep {
  if (step === "result") return "capture";
  if (step === "capture") return "lobby";
  if (step === "lobby") return "config";
  return "config";
}

export function canEnterResultStep(capturedCount: number, totalSlots: number): boolean {
  return totalSlots > 0 && capturedCount >= totalSlots;
}

/** Keep member on Step 04 (`result`) after host ends the room until they finish saving/discarding. */
export function shouldKeepResultOpenAfterRoomEnd(input: {
  readonly isRoomEnded: boolean;
  readonly step: RoomFlowStep;
  readonly stripDecision: "pending" | "saved" | "discarded";
  readonly shotCount: number;
  readonly retainedAfterEnd?: boolean;
}): boolean {
  return (
    input.isRoomEnded &&
    input.step === "result" &&
    input.shotCount > 0 &&
    (input.stripDecision === "pending" || Boolean(input.retainedAfterEnd))
  );
}

/** Defer remote transition to `result` until local final-round countdown captures its shot. */
export function shouldDeferRemoteResultStep(input: {
  readonly currentStep: RoomFlowStep;
  readonly nextStep: RoomFlowStep;
  readonly isCountdownActive: boolean;
}): boolean {
  return input.currentStep === "capture" && input.nextStep === "result" && input.isCountdownActive;
}

/** Extract a normalized camera permission reason from direct or wrapped adapter errors. */
export function resolveCameraErrorReason(error: unknown): CameraPermissionErrorReason {
  const direct = mapMediaErrorToReason(error);
  if (direct !== "unknown") {
    return direct;
  }
  if (error && typeof error === "object" && "cause" in error) {
    return mapMediaErrorToReason((error as { cause?: unknown }).cause);
  }
  return "unknown";
}

export function formatRoomCode(roomId: string): string {
  const trimmed = roomId.trim();
  return trimmed.length > 0 ? trimmed : "ABCxyz";
}
