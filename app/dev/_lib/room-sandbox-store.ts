import type { Unsubscribe } from "@/core/contracts";

const HOST_STORAGE_PREFIX = "potoo:dev-room-host:";
const STATE_CHANNEL_PREFIX = "potoo:dev-room-state:";

// In-memory fallback used when localStorage is unavailable (SSR or isolated test runtimes).
const memoryHosts = new Map<string, string | null>();
const memoryListeners = new Map<string, Set<() => void>>();

function storageKey(roomId: string): string {
  return `${HOST_STORAGE_PREFIX}${roomId}`;
}

function channelName(roomId: string): string {
  return `${STATE_CHANNEL_PREFIX}${roomId}`;
}

function notifyMemoryListeners(roomId: string) {
  const listeners = memoryListeners.get(roomId);
  if (!listeners) return;
  for (const listener of listeners) {
    listener();
  }
}

/** Read the active host identity for a mock sandbox room across tabs. */
export function getDevRoomHostIdentity(roomId: string): string | null {
  if (!roomId) return null;
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const stored = window.localStorage.getItem(storageKey(roomId));
      if (stored && stored.trim().length > 0) {
        return stored;
      }
    }
  } catch {
    // Fall back to in-memory storage if browser storage is blocked.
  }
  return memoryHosts.get(roomId) ?? null;
}

/** Persist the active host identity for a mock sandbox room and notify other tabs. */
export function setDevRoomHostIdentity(roomId: string, hostIdentity: string | null): void {
  if (!roomId) return;
  const normalized = hostIdentity && hostIdentity.trim().length > 0 ? hostIdentity.trim() : null;
  memoryHosts.set(roomId, normalized);

  try {
    if (typeof window !== "undefined" && window.localStorage) {
      if (normalized) {
        window.localStorage.setItem(storageKey(roomId), normalized);
      } else {
        window.localStorage.removeItem(storageKey(roomId));
      }
    }
  } catch {
    // Ignore storage quota or private mode errors; BroadcastChannel still notifies peers.
  }

  if (typeof BroadcastChannel !== "undefined") {
    try {
      const channel = new BroadcastChannel(channelName(roomId));
      channel.postMessage({ type: "host-changed", hostIdentity: normalized });
      channel.close();
    } catch {
      // Ignore BroadcastChannel errors in constrained environments.
    }
  }

  notifyMemoryListeners(roomId);
}

/** Subscribe to host identity changes for a mock sandbox room across tabs. */
export function subscribeDevRoomHost(roomId: string, listener: () => void): Unsubscribe {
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
        const data = event.data as { type?: string; hostIdentity?: string | null } | null;
        if (data?.type === "host-changed") {
          memoryHosts.set(roomId, data.hostIdentity ?? null);
          listener();
        }
      });
    } catch {
      channel = undefined;
    }
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key === storageKey(roomId)) {
      memoryHosts.set(roomId, event.newValue ?? null);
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

/** Clear in-memory state; intended for unit tests. */
export function resetDevRoomHostMemory(): void {
  memoryHosts.clear();
  memoryListeners.clear();
}
