import { can } from "@/core/auth";
import type { ParticipantRole } from "@/core/contracts";

export type RoomMode = "solo" | "duo" | "group";

export type RoomModeSpec = {
  readonly id: RoomMode;
  readonly label: string;
  readonly maxParticipants: number;
  readonly subtitle: string;
  readonly caption?: string;
  readonly requiresNameInput: boolean;
  readonly primaryActionLabel: string;
};

export const ROOM_MODE_SPECS: readonly RoomModeSpec[] = [
  {
    id: "solo",
    label: "Chụp đơn",
    maxParticipants: 1,
    subtitle: "Tạo nhanh một room riêng và đi thẳng vào bước chọn frame chụp ảnh.",
    requiresNameInput: false,
    primaryActionLabel: "Vào phòng chụp ngay",
  },
  {
    id: "duo",
    label: "Chụp đôi",
    maxParticipants: 2,
    subtitle: "Mở room cho 2 người, nhận mã phòng để copy hoặc gửi mã QR cho bạn.",
    caption: "Tạo phòng dành cho 2 người",
    requiresNameInput: true,
    primaryActionLabel: "Tạo phòng",
  },
  {
    id: "group",
    label: "Chụp nhóm",
    maxParticipants: 8,
    subtitle: "Cùng cả hội vào room, bật cam và đếm ngược countdown chung một nhịp.",
    caption: "Tạo phòng tối đa 8 người",
    requiresNameInput: true,
    primaryActionLabel: "Tạo phòng",
  },
] as const;

export type CreatedRoomInfo = {
  readonly roomId: string;
  readonly pin: string;
  readonly mode: RoomMode;
  readonly displayName?: string;
  readonly source: "api" | "mock";
};

export type JoinedRoomInfo = {
  readonly roomId: string;
  readonly pin?: string;
  readonly source: "api" | "mock";
};

export type RoomActionErrorCode =
  | "INVALID_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "SERVICE_UNAVAILABLE";

export type RoomActionResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly code: RoomActionErrorCode; readonly message: string };

export type ParsedRoomJoinPayload =
  | { readonly kind: "pin"; readonly pin: string }
  | { readonly kind: "roomId"; readonly roomId: string };

export type RoomLobbyPermissions = {
  readonly canCreateRoom: boolean;
  readonly canJoinRoom: boolean;
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SIX_DIGIT_PIN_REGEX = /^\d{6}$/;

const MOCK_ROOMS_STORAGE_KEY = "potoo.mock-rooms.v1";

type MockRoomRecord = {
  roomId: string;
  pin: string;
  mode: RoomMode;
  displayName?: string;
};

const memoryMockRooms = new Map<string, MockRoomRecord>();

function readSessionMockRooms(): MockRoomRecord[] {
  if (typeof window === "undefined") {
    return Array.from(memoryMockRooms.values());
  }
  try {
    const raw = window.sessionStorage.getItem(MOCK_ROOMS_STORAGE_KEY);
    if (!raw) return Array.from(memoryMockRooms.values());
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return Array.from(memoryMockRooms.values());
    return parsed.filter(
      (item): item is MockRoomRecord =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as MockRoomRecord).roomId === "string" &&
        typeof (item as MockRoomRecord).pin === "string",
    );
  } catch {
    return Array.from(memoryMockRooms.values());
  }
}

function saveMockRoom(record: MockRoomRecord) {
  memoryMockRooms.set(record.pin, record);
  if (typeof window === "undefined") return;
  try {
    const existing = readSessionMockRooms().filter((item) => item.pin !== record.pin);
    existing.unshift(record);
    window.sessionStorage.setItem(MOCK_ROOMS_STORAGE_KEY, JSON.stringify(existing.slice(0, 20)));
  } catch {
    // Ignore storage quota or private-mode restrictions in offline fallback.
  }
}

function findMockRoom(payload: ParsedRoomJoinPayload): MockRoomRecord | null {
  const all = readSessionMockRooms();
  if (payload.kind === "pin") {
    return memoryMockRooms.get(payload.pin) ?? all.find((item) => item.pin === payload.pin) ?? null;
  }
  return all.find((item) => item.roomId.toLowerCase() === payload.roomId.toLowerCase()) ?? null;
}

function generateMockPin(): string {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    return String(buffer[0] % 1_000_000).padStart(6, "0");
  }
  return String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");
}

function generateMockRoomId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const suffix = String(Date.now()).slice(-12).padStart(12, "0");
  return `00000000-0000-4000-8000-${suffix}`;
}

/**
 * Evaluates room lobby UI permissions through the shared core/auth `can()` rules.
 */
export function resolveRoomLobbyPermissions(params: {
  userId: string | null;
  hasInvite?: boolean;
  isLocked?: boolean;
  isKicked?: boolean;
}): RoomLobbyPermissions {
  const { userId, hasInvite = true, isLocked = false, isKicked = false } = params;
  return {
    canCreateRoom: can({ action: "create-room", userId }),
    canJoinRoom: can({
      action: "join-room",
      userId,
      hasInvite,
      isLocked,
      isKicked,
    }),
  };
}

/**
 * Sanitizes room mode query parameter into one of the 3 supported folder tabs.
 */
export function parseRoomMode(
  value: string | null | undefined,
  fallback: RoomMode = "solo",
): RoomMode {
  if (value === "solo" || value === "duo" || value === "group") {
    return value;
  }
  if (value === "couple") {
    return "duo";
  }
  return fallback;
}

/**
 * Parses a user-entered room PIN (6 digits), room UUID, or full invite URL into the exact
 * payload accepted by `POST /api/rooms/join`.
 */
export function parseRoomJoinInput(
  rawInput: string,
):
  | { readonly ok: true; readonly payload: ParsedRoomJoinPayload }
  | { readonly ok: false; readonly message: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, message: "Nhập mã phòng gồm 6 chữ số hoặc dán link mời." };
  }

  // Extract ?pin=... or ?roomId=... when user pastes a full invite link.
  if (trimmed.includes("://") || trimmed.startsWith("/room")) {
    try {
      const parsedUrl = new URL(trimmed, "https://potoo.local");
      const pinParam = parsedUrl.searchParams.get("pin");
      if (pinParam) {
        return parseRoomJoinInput(pinParam);
      }
      const roomIdParam = parsedUrl.searchParams.get("roomId");
      if (roomIdParam) {
        return parseRoomJoinInput(roomIdParam);
      }
    } catch {
      // Fall through to raw PIN/UUID parsing below.
    }
  }

  if (UUID_REGEX.test(trimmed)) {
    return { ok: true, payload: { kind: "roomId", roomId: trimmed.toLowerCase() } };
  }

  const normalizedPin = trimmed.replace(/[\s-]+/g, "");
  if (SIX_DIGIT_PIN_REGEX.test(normalizedPin)) {
    return { ok: true, payload: { kind: "pin", pin: normalizedPin } };
  }

  return {
    ok: false,
    message: "Mã phòng cần gồm đúng 6 chữ số (ví dụ 482910) hoặc dán đúng link mời room.",
  };
}

/** Builds a clean shareable invite URL for Copy Link and QR code generation. */
export function buildRoomInviteUrl(origin: string, room: { pin: string }): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  const params = new URLSearchParams({ pin: room.pin });
  return `${cleanOrigin}/room?${params.toString()}`;
}

/** Builds the internal navigation route into the 3-step room lobby/frame flow. */
export function buildRoomEnterHref(room: {
  roomId: string;
  pin?: string;
  mode?: RoomMode;
  role?: ParticipantRole;
  displayName?: string;
}): string {
  const targetId = room.pin?.trim() || room.roomId.trim();
  const params = new URLSearchParams();
  if (room.mode) params.set("mode", room.mode);
  if (room.role) params.set("role", room.role);
  const trimmedName = room.displayName?.trim();
  if (trimmedName) params.set("identity", trimmedName);
  params.set("step", "frame");
  return `/room/${encodeURIComponent(targetId)}/lobby?${params.toString()}`;
}

/** Formats a 6-digit PIN for display (`482 910`) while preserving non-6-digit codes verbatim. */
export function formatRoomPinDisplay(pin: string): string {
  const digits = pin.trim();
  if (SIX_DIGIT_PIN_REGEX.test(digits)) {
    return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  }
  return digits;
}

export type CreateRoomOptions = {
  readonly mode: RoomMode;
  readonly displayName?: string;
  readonly allowMockFallback?: boolean;
  readonly forceMock?: boolean;
  readonly fetchImpl?: typeof fetch;
};

/**
 * Creates a room through `POST /api/rooms` (strict empty `{}` body per Route Handler contract).
 * Falls back to a local mock room when running offline or in dev without backend services.
 */
export async function createRoomAction(
  options: CreateRoomOptions,
): Promise<RoomActionResult<CreatedRoomInfo>> {
  const {
    mode,
    displayName,
    allowMockFallback = false,
    forceMock = false,
    fetchImpl = fetch,
  } = options;
  const trimmedName = displayName?.trim() || undefined;

  const createMockResult = (): RoomActionResult<CreatedRoomInfo> => {
    const roomId = generateMockRoomId();
    const pin = generateMockPin();
    saveMockRoom({ roomId, pin, mode, displayName: trimmedName });
    return {
      ok: true,
      data: { roomId, pin, mode, displayName: trimmedName, source: "mock" },
    };
  };

  if (forceMock) {
    return createMockResult();
  }

  try {
    const response = await fetchImpl("/api/rooms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });

    if (response.status === 201) {
      const data = (await response.json()) as { roomId?: unknown; pin?: unknown };
      if (typeof data.roomId === "string" && typeof data.pin === "string") {
        return {
          ok: true,
          data: {
            roomId: data.roomId,
            pin: data.pin,
            mode,
            displayName: trimmedName,
            source: "api",
          },
        };
      }
      return {
        ok: false,
        code: "SERVICE_UNAVAILABLE",
        message: "Phản hồi tạo room không hợp lệ. Vui lòng thử lại.",
      };
    }

    if (response.status === 401) {
      if (allowMockFallback) {
        return createMockResult();
      }
      return {
        ok: false,
        code: "UNAUTHORIZED",
        message: "Vui lòng đăng nhập để tạo room mới.",
      };
    }

    if (response.status === 400) {
      return {
        ok: false,
        code: "INVALID_REQUEST",
        message: "Yêu cầu tạo room chưa hợp lệ.",
      };
    }

    if (allowMockFallback) {
      return createMockResult();
    }

    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: "Máy chủ tạm bận, chưa tạo được room. Vui lòng thử lại sau.",
    };
  } catch {
    if (allowMockFallback) {
      return createMockResult();
    }
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: "Không kết nối được tới máy chủ. Kiểm tra mạng và thử lại.",
    };
  }
}

export type JoinRoomOptions = {
  readonly allowMockFallback?: boolean;
  readonly forceMock?: boolean;
  readonly fetchImpl?: typeof fetch;
};

/**
 * Joins an existing room through `POST /api/rooms/join` using `{ pin }` or `{ roomId }`.
 * Supports offline/dev mock fallback when backend services are unavailable.
 */
export async function joinRoomAction(
  rawInput: string,
  options: JoinRoomOptions = {},
): Promise<RoomActionResult<JoinedRoomInfo>> {
  const { allowMockFallback = false, forceMock = false, fetchImpl = fetch } = options;
  const parsed = parseRoomJoinInput(rawInput);
  if (!parsed.ok) {
    return {
      ok: false,
      code: "INVALID_REQUEST",
      message: parsed.message,
    };
  }

  const resolveMockJoin = (): RoomActionResult<JoinedRoomInfo> => {
    const existing = findMockRoom(parsed.payload);
    if (existing) {
      return {
        ok: true,
        data: { roomId: existing.roomId, pin: existing.pin, source: "mock" },
      };
    }
    const fallbackPin = parsed.payload.kind === "pin" ? parsed.payload.pin : generateMockPin();
    const fallbackRoomId =
      parsed.payload.kind === "roomId" ? parsed.payload.roomId : generateMockRoomId();
    saveMockRoom({ roomId: fallbackRoomId, pin: fallbackPin, mode: "group" });
    return {
      ok: true,
      data: { roomId: fallbackRoomId, pin: fallbackPin, source: "mock" },
    };
  };

  if (forceMock) {
    return resolveMockJoin();
  }

  const requestBody =
    parsed.payload.kind === "pin" ? { pin: parsed.payload.pin } : { roomId: parsed.payload.roomId };

  try {
    const response = await fetchImpl("/api/rooms/join", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(requestBody),
    });

    if (response.ok) {
      const data = (await response.json()) as { roomId?: unknown };
      if (typeof data.roomId === "string") {
        return {
          ok: true,
          data: {
            roomId: data.roomId,
            pin: parsed.payload.kind === "pin" ? parsed.payload.pin : undefined,
            source: "api",
          },
        };
      }
    }

    if (response.status === 400) {
      return {
        ok: false,
        code: "INVALID_REQUEST",
        message: "Mã phòng chưa đúng định dạng (gồm 6 chữ số).",
      };
    }

    if (response.status === 401) {
      if (allowMockFallback) {
        return resolveMockJoin();
      }
      return {
        ok: false,
        code: "UNAUTHORIZED",
        message: "Vui lòng đăng nhập để vào room.",
      };
    }

    if (response.status === 403) {
      return {
        ok: false,
        code: "FORBIDDEN",
        message: "Bạn không có quyền vào room này.",
      };
    }

    if (response.status === 404) {
      return {
        ok: false,
        code: "NOT_FOUND",
        message: "Không tìm thấy room khớp với mã vừa nhập.",
      };
    }

    if (response.status === 409) {
      return {
        ok: false,
        code: "CONFLICT",
        message: "Room hiện đang khóa hoặc đã kết thúc.",
      };
    }

    if (allowMockFallback) {
      return resolveMockJoin();
    }

    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: "Máy chủ tạm bận, chưa thể vào room. Vui lòng thử lại sau.",
    };
  } catch {
    if (allowMockFallback) {
      return resolveMockJoin();
    }
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: "Không kết nối được tới máy chủ. Kiểm tra mạng và thử lại.",
    };
  }
}

/** Clears in-memory mock room records (used in unit tests). */
export function resetMockRoomsForTest() {
  memoryMockRooms.clear();
}
