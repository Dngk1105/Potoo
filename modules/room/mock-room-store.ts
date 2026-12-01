import type { Unsubscribe } from "@/core/contracts";

export interface MockRoomMetadata {
  readonly hostIdentity: string | null;
  readonly isLocked: boolean;
  readonly kickedIdentities: readonly string[];
}

const STORAGE_PREFIX = "potoo:room-lobby-state:";
const CHANNEL_PREFIX = "potoo:room-lobby-state-channel:";

// In-memory fallback used when localStorage is unavailable (SSR or Node test runtimes).
const memoryState = new Map<string, MockRoomMetadata>();
const memoryListeners = new Map<string, Set<() => void>>();

const EMPTY_STATE: MockRoomMetadata = {
  hostIdentity: null,
  isLocked: false,
  kickedIdentities: [],
};

function storageKey(roomId: string): string {
  return `${STORAGE_PREFIX}${roomId}`;
}

function channelName(roomId: string): string {
  return `${CHANNEL_PREFIX}${roomId}`;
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
  const isLocked = Boolean(record.isLocked);
  const kickedIdentities = Array.isArray(record.kickedIdentities)
    ? record.kickedIdentities.filter(
        (item): item is string => typeof item === "string" && item.length > 0,
      )
    : [];
  return { hostIdentity, isLocked, kickedIdentities };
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

export function setMockRoomMetadata(roomId: string, next: MockRoomMetadata): void {
  if (!roomId) return;
  const normalized = parseMetadata(next);
  memoryState.set(roomId, normalized);

  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(storageKey(roomId), JSON.stringify(normalized));
    }
  } catch {
    // Ignore quota/private-mode storage errors; BroadcastChannel still notifies peers.
  }

  if (typeof BroadcastChannel !== "undefined") {
    try {
      const channel = new BroadcastChannel(channelName(roomId));
      channel.postMessage({ type: "room-metadata-changed", state: normalized });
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

export function setMockRoomLocked(roomId: string, isLocked: boolean): void {
  updateMockRoomMetadata(roomId, (current) => ({
    ...current,
    isLocked,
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
