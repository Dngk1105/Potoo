import type { Unsubscribe } from "@/core/contracts";
import {
  isBoothEffectId,
  isRoomMode,
  normalizeFrameLayoutKind,
  normalizeRoomFlowStep,
  normalizeTargetParticipantCount,
  parseRoomSyncSettings,
  type BoothEffectId,
  type FrameLayoutKind,
  type RoomFlowStep,
  type RoomMode,
  type RoomShotSyncAction,
} from "./types";

export interface MockRoomMetadata {
  readonly hostIdentity: string | null;
  readonly roomMode: RoomMode | null;
  readonly flowStep: RoomFlowStep | null;
  readonly targetParticipantCount: number | null;
  readonly configLocked: boolean;
  readonly admittedIdentities: readonly string[];
  readonly maxSessions: number | null;
  readonly completedSessions: number;
  readonly isLocked: boolean;
  readonly kickedIdentities: readonly string[];
  readonly selectedFrameId: FrameLayoutKind | null;
  readonly slotAssignments: readonly (string | null)[] | null;
  readonly activeEffectId: BoothEffectId;
  readonly readyResetNonce: number;
  readonly readyByIdentity: Readonly<Record<string, boolean>>;
  readonly camEnabledByIdentity: Readonly<Record<string, boolean>>;
  readonly shotSync: RoomShotSyncAction | null;
}

const STORAGE_PREFIX = "potoo:room-lobby-state:";
const CHANNEL_PREFIX = "potoo:room-lobby-state-channel:";
const FORBIDDEN_RECORD_KEYS = new Set(["__proto__", "constructor", "prototype"]);

// In-memory fallback used when localStorage is unavailable (SSR or Node test runtimes).
const memoryState = new Map<string, MockRoomMetadata>();
const memoryListeners = new Map<string, Set<() => void>>();

const EMPTY_STATE: MockRoomMetadata = {
  hostIdentity: null,
  roomMode: null,
  flowStep: null,
  targetParticipantCount: null,
  configLocked: false,
  admittedIdentities: [],
  maxSessions: null,
  completedSessions: 0,
  isLocked: false,
  kickedIdentities: [],
  selectedFrameId: null,
  slotAssignments: null,
  activeEffectId: "original",
  readyResetNonce: 0,
  readyByIdentity: {},
  camEnabledByIdentity: {},
  shotSync: null,
};

function storageKey(roomId: string): string {
  return `${STORAGE_PREFIX}${roomId}`;
}

function channelName(roomId: string): string {
  return `${CHANNEL_PREFIX}${roomId}`;
}

function parseBooleanRecord(raw: unknown): Readonly<Record<string, boolean>> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const clean: Record<string, boolean> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!key || FORBIDDEN_RECORD_KEYS.has(key) || typeof value !== "boolean") {
      continue;
    }
    clean[key] = value;
  }
  return clean;
}

function parseMetadata(raw: unknown): MockRoomMetadata {
  if (!raw || typeof raw !== "object") {
    return EMPTY_STATE;
  }
  const record = raw as Record<string, unknown>;
  const hostIdentity =
    typeof record.hostIdentity === "string" && record.hostIdentity.trim().length > 0
      ? record.hostIdentity.trim()
      : null;
  const rawRoomMode = record.roomMode === "duo" ? "couple" : record.roomMode;
  const roomMode = isRoomMode(rawRoomMode) ? rawRoomMode : null;
  const flowStep =
    typeof record.flowStep === "string" &&
    ["config", "lobby", "frame", "capture", "result", "download"].includes(record.flowStep)
      ? normalizeRoomFlowStep(record.flowStep)
      : null;
  const targetParticipantCount =
    typeof record.targetParticipantCount === "number" &&
    Number.isFinite(record.targetParticipantCount) &&
    record.targetParticipantCount >= 1
      ? normalizeTargetParticipantCount(record.targetParticipantCount)
      : null;
  const configLocked = Boolean(record.configLocked);
  const admittedIdentities = Array.isArray(record.admittedIdentities)
    ? Array.from(
        new Set(
          record.admittedIdentities
            .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
            .map((item) => item.trim()),
        ),
      )
    : [];
  const maxSessions =
    record.maxSessions === null
      ? null
      : typeof record.maxSessions === "number" &&
          Number.isFinite(record.maxSessions) &&
          record.maxSessions >= 1
        ? Math.floor(record.maxSessions)
        : null;
  const completedSessions =
    typeof record.completedSessions === "number" &&
    Number.isFinite(record.completedSessions) &&
    record.completedSessions >= 0
      ? Math.floor(record.completedSessions)
      : 0;
  const isLocked = Boolean(record.isLocked);
  const kickedIdentities = Array.isArray(record.kickedIdentities)
    ? record.kickedIdentities.filter(
        (item): item is string => typeof item === "string" && item.length > 0,
      )
    : [];
  const selectedFrameId = normalizeFrameLayoutKind(record.selectedFrameId) ?? null;
  const activeEffectId = isBoothEffectId(record.activeEffectId)
    ? record.activeEffectId
    : "original";
  const readyResetNonce =
    typeof record.readyResetNonce === "number" &&
    Number.isFinite(record.readyResetNonce) &&
    record.readyResetNonce >= 0
      ? record.readyResetNonce
      : 0;
  const readyByIdentity = parseBooleanRecord(record.readyByIdentity);
  const camEnabledByIdentity = parseBooleanRecord(record.camEnabledByIdentity);
  const parsedSync = parseRoomSyncSettings({
    shotSync: record.shotSync,
    slotAssignments: record.slotAssignments,
  });

  return {
    hostIdentity,
    roomMode,
    flowStep,
    targetParticipantCount,
    configLocked,
    admittedIdentities,
    maxSessions,
    completedSessions,
    isLocked,
    kickedIdentities,
    selectedFrameId,
    slotAssignments: parsedSync.slotAssignments ?? null,
    activeEffectId,
    readyResetNonce,
    readyByIdentity,
    camEnabledByIdentity,
    shotSync: parsedSync.shotSync ?? null,
  };
}

function notifyListeners(roomId: string): void {
  const listeners = memoryListeners.get(roomId);
  if (!listeners) return;
  for (const listener of listeners) {
    listener();
  }
}

export function getMockRoomMetadata(roomId: string): MockRoomMetadata {
  if (!roomId) return EMPTY_STATE;
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const stored = window.localStorage.getItem(storageKey(roomId));
      if (stored) {
        const parsed = parseMetadata(JSON.parse(stored));
        memoryState.set(roomId, parsed);
        return parsed;
      }
    }
  } catch {
    // Fall back to in-memory state when browser storage is restricted.
  }
  return memoryState.get(roomId) ?? EMPTY_STATE;
}

export function getMockRoomHostIdentity(roomId: string): string | null {
  return getMockRoomMetadata(roomId).hostIdentity;
}

export function setMockRoomMetadata(roomId: string, next: Partial<MockRoomMetadata>): void {
  if (!roomId) return;
  const merged = parseMetadata({ ...getMockRoomMetadata(roomId), ...next });
  memoryState.set(roomId, merged);

  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(storageKey(roomId), JSON.stringify(merged));
    }
  } catch {
    // Ignore quota/private-mode storage errors; BroadcastChannel still notifies peers.
  }

  if (typeof BroadcastChannel !== "undefined") {
    try {
      const channel = new BroadcastChannel(channelName(roomId));
      channel.postMessage({ type: "room-metadata-changed", state: merged });
      channel.close();
    } catch {
      // Ignore BroadcastChannel errors in constrained runtimes.
    }
  }

  notifyListeners(roomId);
}

export function updateMockRoomMetadata(
  roomId: string,
  updater: (current: MockRoomMetadata) => MockRoomMetadata,
): MockRoomMetadata {
  const next = parseMetadata(updater(getMockRoomMetadata(roomId)));
  setMockRoomMetadata(roomId, next);
  return next;
}

export function setMockRoomHostIdentity(roomId: string, hostIdentity: string | null): void {
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    hostIdentity,
  }));
}

export function setMockRoomMode(roomId: string, roomMode: RoomMode): void {
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    roomMode,
  }));
}

export function setMockRoomLocked(roomId: string, isLocked: boolean): void {
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    isLocked,
  }));
}

export function setMockRoomFrameId(roomId: string, frameId: FrameLayoutKind): void {
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    selectedFrameId: frameId,
  }));
}

export function setMockRoomSlotAssignments(
  roomId: string,
  slotAssignments: readonly (string | null)[] | null,
): void {
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    slotAssignments: slotAssignments ? [...slotAssignments] : null,
  }));
}

export function setMockRoomEffectId(roomId: string, effectId: BoothEffectId): void {
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    activeEffectId: effectId,
  }));
}

export function setMockRoomReady(roomId: string, identity: string, ready: boolean): void {
  const normalized = identity.trim();
  if (!normalized || FORBIDDEN_RECORD_KEYS.has(normalized)) return;
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    readyByIdentity: {
      ...current.readyByIdentity,
      [normalized]: ready,
    },
  }));
}

export function setMockRoomCamEnabled(roomId: string, identity: string, enabled: boolean): void {
  const normalized = identity.trim();
  if (!normalized || FORBIDDEN_RECORD_KEYS.has(normalized)) return;
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    camEnabledByIdentity: {
      ...current.camEnabledByIdentity,
      [normalized]: enabled,
    },
  }));
}

export function bumpMockRoomReadyReset(roomId: string): number {
  const next = updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    readyResetNonce: current.readyResetNonce + 1,
    readyByIdentity: {},
  }));
  return next.readyResetNonce;
}

export function setMockRoomShotSync(roomId: string, shotSync: RoomShotSyncAction | null): void {
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    shotSync,
  }));
}

export function admitMockRoomParticipant(roomId: string, identity: string): void {
  const normalized = identity.trim();
  if (!normalized) return;
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    admittedIdentities: current.admittedIdentities.includes(normalized)
      ? current.admittedIdentities
      : [...current.admittedIdentities, normalized],
  }));
}

export function setMockRoomFlowStep(roomId: string, flowStep: RoomFlowStep): void {
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    flowStep,
  }));
}

export function setMockRoomTargetParticipantCount(roomId: string, count: number): void {
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    targetParticipantCount: normalizeTargetParticipantCount(count),
  }));
}

export function setMockRoomConfigLocked(roomId: string, configLocked: boolean): void {
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    configLocked,
  }));
}

export function setMockRoomMaxSessions(roomId: string, maxSessions: number | null): void {
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    maxSessions,
  }));
}

export function setMockRoomCompletedSessions(roomId: string, completedSessions: number): void {
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    completedSessions: Math.max(0, Math.floor(completedSessions)),
  }));
}

export function kickMockRoomParticipant(roomId: string, identity: string): void {
  const normalized = identity.trim();
  if (!normalized) return;
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    kickedIdentities: current.kickedIdentities.includes(normalized)
      ? current.kickedIdentities
      : [...current.kickedIdentities, normalized],
  }));
}

export function subscribeMockRoomMetadata(roomId: string, listener: () => void): Unsubscribe {
  let set = memoryListeners.get(roomId);
  if (!set) {
    set = new Set();
    memoryListeners.set(roomId, set);
  }
  set.add(listener);

  let channel: BroadcastChannel | undefined;
  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(channelName(roomId));
      channel.addEventListener("message", (event: MessageEvent<unknown>) => {
        const data = event.data as { type?: string; state?: unknown } | null;
        if (data?.type === "room-metadata-changed") {
          memoryState.set(roomId, parseMetadata(data.state));
          listener();
        }
      });
    } catch {
      channel = undefined;
    }
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key === storageKey(roomId)) {
      try {
        memoryState.set(
          roomId,
          event.newValue ? parseMetadata(JSON.parse(event.newValue)) : EMPTY_STATE,
        );
      } catch {
        memoryState.set(roomId, EMPTY_STATE);
      }
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }

  return () => {
    set.delete(listener);
    if (set.size === 0) {
      memoryListeners.delete(roomId);
    }
    channel?.close();
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

/** Clear in-memory room metadata between unit tests. */
export function resetMockRoomStore(): void {
  memoryState.clear();
  memoryListeners.clear();
}
