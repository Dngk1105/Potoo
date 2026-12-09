import type { Unsubscribe } from "@/core/contracts";

export type PersonalStripFrameTone = "light" | "muted" | "dark";

export type PersonalStripFilterId = "original" | "bw" | "warm" | "cool";

export interface PersonalStripSticker {
  readonly id: string;
  readonly label: string;
  readonly xPercent: number;
  readonly yPercent: number;
}

export interface PersonalStripCanvasJson {
  readonly version: 1;
  readonly framePresetId: string;
  readonly frameTone: PersonalStripFrameTone;
  readonly filter: PersonalStripFilterId;
  readonly caption: string;
  readonly stickers: readonly PersonalStripSticker[];
}

export interface PersonalStripShot {
  readonly id: string;
  readonly round: number;
  readonly slotIndex: number;
  readonly capturedAt: string;
  readonly dataUrl: string | null;
  readonly effectId: string;
}

export interface PersonalStripDraft {
  readonly id: string;
  readonly title: string;
  readonly roomId: string | null;
  readonly roomCode: string | null;
  readonly framePresetId: string;
  readonly frameLabel: string;
  readonly slotCount: number;
  readonly shots: readonly PersonalStripShot[];
  readonly canvasJson: PersonalStripCanvasJson;
  readonly ownerId: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreatePersonalStripDraftInput {
  readonly id?: string;
  readonly title?: string;
  readonly roomId?: string | null;
  readonly roomCode?: string | null;
  readonly framePresetId: string;
  readonly frameLabel: string;
  readonly slotCount: number;
  readonly shots: readonly PersonalStripShot[];
  readonly ownerId?: string | null;
  readonly initialFilter?: PersonalStripFilterId;
  readonly caption?: string;
}

const STORAGE_KEY = "potoo:personal-strip-drafts:v1";
const MAX_STORED_DRAFTS = 30;

let memoryDrafts: PersonalStripDraft[] = [];
const memoryListeners = new Set<() => void>();

function createDraftId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `strip-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function isFrameTone(value: unknown): value is PersonalStripFrameTone {
  return value === "light" || value === "muted" || value === "dark";
}

function isFilterId(value: unknown): value is PersonalStripFilterId {
  return value === "original" || value === "bw" || value === "warm" || value === "cool";
}

function parseSticker(raw: unknown): PersonalStripSticker | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  if (typeof record.id !== "string" || typeof record.label !== "string") return null;
  const xPercent =
    typeof record.xPercent === "number" && Number.isFinite(record.xPercent)
      ? Math.max(5, Math.min(95, record.xPercent))
      : 50;
  const yPercent =
    typeof record.yPercent === "number" && Number.isFinite(record.yPercent)
      ? Math.max(5, Math.min(95, record.yPercent))
      : 50;
  return {
    id: record.id,
    label: record.label.slice(0, 24),
    xPercent,
    yPercent,
  };
}

function parseShot(raw: unknown, fallbackIndex: number): PersonalStripShot | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const id = typeof record.id === "string" && record.id ? record.id : `shot-${fallbackIndex + 1}`;
  const round =
    typeof record.round === "number" && Number.isFinite(record.round)
      ? Math.max(1, Math.floor(record.round))
      : fallbackIndex + 1;
  const slotIndex =
    typeof record.slotIndex === "number" && Number.isFinite(record.slotIndex)
      ? Math.max(0, Math.floor(record.slotIndex))
      : fallbackIndex;
  const capturedAt = typeof record.capturedAt === "string" ? record.capturedAt : "";
  const dataUrl = typeof record.dataUrl === "string" ? record.dataUrl : null;
  const effectId = typeof record.effectId === "string" ? record.effectId : "original";
  return { id, round, slotIndex, capturedAt, dataUrl, effectId };
}

function parseDraft(raw: unknown): PersonalStripDraft | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  if (typeof record.id !== "string" || !record.id.trim()) return null;

  const framePresetId =
    typeof record.framePresetId === "string" && record.framePresetId
      ? record.framePresetId
      : "slots-4";
  const frameLabel =
    typeof record.frameLabel === "string" && record.frameLabel ? record.frameLabel : "4 ảnh";
  const slotCount =
    typeof record.slotCount === "number" &&
    Number.isFinite(record.slotCount) &&
    record.slotCount > 0
      ? Math.floor(record.slotCount)
      : 4;
  const shots = Array.isArray(record.shots)
    ? record.shots
        .map((item, idx) => parseShot(item, idx))
        .filter((item): item is PersonalStripShot => item !== null)
    : [];

  const rawCanvas =
    record.canvasJson && typeof record.canvasJson === "object" && !Array.isArray(record.canvasJson)
      ? (record.canvasJson as Record<string, unknown>)
      : {};
  const stickers = Array.isArray(rawCanvas.stickers)
    ? rawCanvas.stickers
        .map(parseSticker)
        .filter((item): item is PersonalStripSticker => item !== null)
    : [];

  const canvasJson: PersonalStripCanvasJson = {
    version: 1,
    framePresetId:
      typeof rawCanvas.framePresetId === "string" && rawCanvas.framePresetId
        ? rawCanvas.framePresetId
        : framePresetId,
    frameTone: isFrameTone(rawCanvas.frameTone) ? rawCanvas.frameTone : "light",
    filter: isFilterId(rawCanvas.filter) ? rawCanvas.filter : "original",
    caption: typeof rawCanvas.caption === "string" ? rawCanvas.caption.slice(0, 60) : "Phô tô bút",
    stickers,
  };

  const now = new Date().toISOString();
  return {
    id: record.id.trim(),
    title:
      typeof record.title === "string" && record.title.trim()
        ? record.title.trim()
        : `Strip ${frameLabel}`,
    roomId: typeof record.roomId === "string" && record.roomId ? record.roomId : null,
    roomCode: typeof record.roomCode === "string" && record.roomCode ? record.roomCode : null,
    framePresetId,
    frameLabel,
    slotCount,
    shots,
    canvasJson,
    ownerId: typeof record.ownerId === "string" && record.ownerId ? record.ownerId : null,
    createdAt: typeof record.createdAt === "string" && record.createdAt ? record.createdAt : now,
    updatedAt: typeof record.updatedAt === "string" && record.updatedAt ? record.updatedAt : now,
  };
}

function readAllDrafts(): PersonalStripDraft[] {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const valid = parsed
            .map(parseDraft)
            .filter((item): item is PersonalStripDraft => item !== null);
          memoryDrafts = valid;
          return valid;
        }
      }
    }
  } catch {
    // Fall back to in-memory drafts when storage is unavailable or corrupted.
  }
  return memoryDrafts;
}

function writeAllDrafts(drafts: readonly PersonalStripDraft[]): void {
  const capped = drafts.slice(0, MAX_STORED_DRAFTS);
  memoryDrafts = [...capped];
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(capped));
    }
  } catch {
    // Ignore storage quota/private-mode errors; in-memory state still reflects changes.
  }
  for (const listener of memoryListeners) {
    listener();
  }
}

export function listPersonalStripDrafts(ownerId?: string | null): readonly PersonalStripDraft[] {
  const drafts = readAllDrafts();
  const filtered = ownerId
    ? drafts.filter((draft) => draft.ownerId === null || draft.ownerId === ownerId)
    : drafts;
  return [...filtered].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getPersonalStripDraft(stripId: string): PersonalStripDraft | null {
  if (!stripId.trim()) return null;
  const target = stripId.trim();
  return readAllDrafts().find((draft) => draft.id === target) ?? null;
}

export function createPersonalStripDraft(input: CreatePersonalStripDraftInput): PersonalStripDraft {
  const now = new Date().toISOString();
  const draft: PersonalStripDraft = {
    id: input.id?.trim() || createDraftId(),
    title: input.title?.trim() || `Strip ${input.frameLabel}`,
    roomId: input.roomId ?? null,
    roomCode: input.roomCode ?? null,
    framePresetId: input.framePresetId,
    frameLabel: input.frameLabel,
    slotCount: input.slotCount,
    shots: input.shots,
    canvasJson: {
      version: 1,
      framePresetId: input.framePresetId,
      frameTone: "light",
      filter: input.initialFilter ?? "original",
      caption: input.caption?.trim() || "Phô tô bút",
      stickers: [],
    },
    ownerId: input.ownerId ?? null,
    createdAt: now,
    updatedAt: now,
  };
  return savePersonalStripDraft(draft);
}

export function savePersonalStripDraft(draft: PersonalStripDraft): PersonalStripDraft {
  const existing = readAllDrafts();
  const updated: PersonalStripDraft = {
    ...draft,
    updatedAt: new Date().toISOString(),
  };
  const withoutDuplicate = existing.filter((item) => item.id !== updated.id);
  writeAllDrafts([updated, ...withoutDuplicate]);
  return updated;
}

export function updatePersonalStripCanvas(
  stripId: string,
  canvasJson: PersonalStripCanvasJson,
): PersonalStripDraft | null {
  const current = getPersonalStripDraft(stripId);
  if (!current) return null;
  return savePersonalStripDraft({
    ...current,
    canvasJson,
  });
}

export function deletePersonalStripDraft(stripId: string): boolean {
  const existing = readAllDrafts();
  const next = existing.filter((item) => item.id !== stripId);
  if (next.length === existing.length) {
    return false;
  }
  writeAllDrafts(next);
  return true;
}

export function subscribePersonalStripDrafts(listener: () => void): Unsubscribe {
  memoryListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      readAllDrafts();
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    memoryListeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

/** Clear in-memory drafts between unit tests. */
export function resetPersonalStripDraftStore(): void {
  memoryDrafts = [];
  memoryListeners.clear();
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage cleanup errors in restricted runtimes.
  }
}
