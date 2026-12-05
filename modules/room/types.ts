import { can } from "@/core/auth";
import type { FrameManifest, ParticipantRole, RoomParticipant } from "@/core/contracts";
import type { CameraPermissionErrorReason, StepBarItem } from "@/core/ui";
import { mapMediaErrorToReason } from "@/core/ui";

export type RoomFlowStep = "frame" | "capture" | "download";

export type RoomMode = "solo" | "couple" | "group";

export type BoothEffectId = "original" | "bw" | "merge";

export type FrameLayoutKind = "vertical-4" | "vertical-3" | "grid-2x2" | "duo-2";

export const MAX_ROOM_PARTICIPANTS = 8;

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

export interface ShotHistoryState {
  readonly shots: readonly CapturedShot[];
  readonly canUndoLastShot: boolean;
}

export type RoomShotSyncAction =
  | { readonly revision: number; readonly kind: "undo-last"; readonly shotCount: number }
  | { readonly revision: number; readonly kind: "retake-all"; readonly shotCount: 0 };

export interface RoomSyncSettings {
  readonly roomMode?: RoomMode;
  readonly framePresetId?: FrameLayoutKind;
  readonly effectId?: BoothEffectId;
  readonly readyResetNonce?: number;
  readonly shotSync?: RoomShotSyncAction;
}

export const ROOM_FLOW_STEPS: readonly StepBarItem[] = [
  { id: "frame", number: "01", label: "Chọn khung ảnh" },
  { id: "capture", number: "02", label: "Chụp ảnh" },
  { id: "download", number: "03", label: "Tải về máy" },
];

export const ROOM_FRAME_PRESETS: readonly RoomFramePreset[] = [
  {
    id: "vertical-4",
    label: "4 dọc",
    shortLabel: "4 dọc",
    description: "Strip 2×6 kinh điển với 4 slot xếp thẳng đứng.",
    aspectHint: "4 slot · 2×6",
    category: "vertical",
    manifest: {
      version: 1,
      width: 600,
      height: 1800,
      overlay: "frames/paper-strip-4-vertical.png",
      slots: [
        { x: 48, y: 64, width: 504, height: 360, radius: 16 },
        { x: 48, y: 452, width: 504, height: 360, radius: 16 },
        { x: 48, y: 840, width: 504, height: 360, radius: 16 },
        { x: 48, y: 1228, width: 504, height: 360, radius: 16 },
      ],
    },
  },
  {
    id: "vertical-3",
    label: "3 dọc",
    shortLabel: "3 dọc",
    description: "Strip 3 slot gọn gàng, chừa khoảng viết ghi chú cuối khung.",
    aspectHint: "3 slot · 2×5",
    category: "vertical",
    manifest: {
      version: 1,
      width: 600,
      height: 1440,
      overlay: "frames/paper-strip-3-vertical.png",
      slots: [
        { x: 48, y: 64, width: 504, height: 380, radius: 16 },
        { x: 48, y: 476, width: 504, height: 380, radius: 16 },
        { x: 48, y: 888, width: 504, height: 380, radius: 16 },
      ],
    },
  },
  {
    id: "grid-2x2",
    label: "2×2",
    shortLabel: "2×2",
    description: "Lưới 4 slot cân đối, nổi bật khi chụp đôi hoặc chụp nhóm.",
    aspectHint: "4 slot · 4×6",
    category: "grid",
    manifest: {
      version: 1,
      width: 1200,
      height: 1500,
      overlay: "frames/paper-grid-2x2.png",
      slots: [
        { x: 72, y: 96, width: 504, height: 560, radius: 20 },
        { x: 624, y: 96, width: 504, height: 560, radius: 20 },
        { x: 72, y: 704, width: 504, height: 560, radius: 20 },
        { x: 624, y: 704, width: 504, height: 560, radius: 20 },
      ],
    },
  },
  {
    id: "duo-2",
    label: "2 lớn",
    shortLabel: "2 lớn",
    description: "2 slot khổ lớn tôn biểu cảm, phù hợp cho ảnh kỷ niệm sắc nét.",
    aspectHint: "2 slot · Lớn",
    category: "grid",
    manifest: {
      version: 1,
      width: 900,
      height: 1400,
      overlay: "frames/paper-duo-2-large.png",
      slots: [
        { x: 64, y: 80, width: 772, height: 540, radius: 24 },
        { x: 64, y: 664, width: 772, height: 540, radius: 24 },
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
    value === "vertical-4" || value === "vertical-3" || value === "grid-2x2" || value === "duo-2"
  );
}

export function isBoothEffectId(value: unknown): value is BoothEffectId {
  return value === "original" || value === "bw" || value === "merge";
}

export function getRoomFramePreset(frameId: string | null | undefined): RoomFramePreset {
  return ROOM_FRAME_PRESETS.find((preset) => preset.id === frameId) ?? ROOM_FRAME_PRESETS[0];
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

export function normalizeRoomFlowStep(value: string | null | undefined): RoomFlowStep {
  if (value === "frame" || value === "capture" || value === "download") {
    return value;
  }
  return "frame";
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
  const framePresetId = isFrameLayoutKind(record.framePresetId) ? record.framePresetId : undefined;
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
    ...(framePresetId ? { framePresetId } : {}),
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
  const framePresetId = incoming.framePresetId ?? current.framePresetId;
  const effectId = incoming.effectId ?? current.effectId;
  const readyResetNonce =
    typeof incoming.readyResetNonce === "number"
      ? Math.max(current.readyResetNonce ?? 0, incoming.readyResetNonce)
      : current.readyResetNonce;

  let shotSync = current.shotSync;
  if (incoming.shotSync) {
    const currentRevision = current.shotSync?.revision ?? -1;
    if (incoming.shotSync.revision >= currentRevision) {
      shotSync = incoming.shotSync;
    }
  }

  return {
    ...(roomMode ? { roomMode } : {}),
    ...(framePresetId ? { framePresetId } : {}),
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
  if (syncSettings.framePresetId) {
    merged.framePresetId = syncSettings.framePresetId;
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
  if (currentStep !== "download") {
    return currentStep;
  }
  if (action.kind === "retake-all" || !canEnterResultStep(action.shotCount, totalSlots)) {
    return "capture";
  }
  return currentStep;
}

export function getNextRoomStep(step: RoomFlowStep): RoomFlowStep {
  if (step === "frame") return "capture";
  if (step === "capture") return "download";
  return "download";
}

export function getPreviousRoomStep(step: RoomFlowStep): RoomFlowStep {
  if (step === "download") return "capture";
  if (step === "capture") return "frame";
  return "frame";
}

export function canEnterResultStep(capturedCount: number, totalSlots: number): boolean {
  return totalSlots > 0 && capturedCount >= totalSlots;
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
