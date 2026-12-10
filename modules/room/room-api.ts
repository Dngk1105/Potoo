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

export const ROOM_MAX_PARTICIPANTS = 4;

export interface RoomMaxSessionsOption {
  readonly value: number | null;
  readonly label: string;
}

export const ROOM_MAX_SESSIONS_OPTIONS: readonly RoomMaxSessionsOption[] = [
  { value: null, label: "Không giới hạn" },
  { value: 1, label: "1 phiên" },
  { value: 2, label: "2 phiên" },
  { value: 3, label: "3 phiên" },
  { value: 5, label: "5 phiên" },
] as const;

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
    maxParticipants: ROOM_MAX_PARTICIPANTS,
    subtitle: "Cùng cả hội vào room, bật cam và đếm ngược countdown chung một nhịp.",
    caption: `Tạo phòng tối đa ${ROOM_MAX_PARTICIPANTS} người`,
    requiresNameInput: true,
    primaryActionLabel: "Tạo phòng",
  },
] as const;

export type CreatedRoomInfo = {
  readonly roomId: string;
  readonly pin: string;
  readonly mode: RoomMode;
  readonly displayName?: string;
};

export type JoinedRoomInfo = {
  readonly roomId: string;
  readonly pin?: string;
};

export type RoomActionErrorCode =
  | "INVALID_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INTERNAL_ERROR"
  | "SERVICE_UNAVAILABLE";

export type RoomActionResult<T> =
  | { readonly ok: true; readonly data: T }
  | {
      readonly ok: false;
      readonly status: number;
      readonly code: RoomActionErrorCode;
      readonly message: string;
    };

export type ParsedRoomJoinPayload =
  | { readonly kind: "pin"; readonly pin: string }
  | { readonly kind: "roomId"; readonly roomId: string };

export type RoomLobbyPermissions = {
  readonly canCreateRoom: boolean;
  readonly canJoinRoom: boolean;
};

export type RoomApiFetchOptions = {
  readonly fetchImpl?: typeof fetch;
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ANY_UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIX_DIGIT_PIN_REGEX = /^\d{6}$/;

/** Checks whether a string is a UUID accepted by server Room Route Handlers. */
export function isRoomUuid(value: string | null | undefined): boolean {
  return typeof value === "string" && ANY_UUID_REGEX.test(value.trim());
}

/** Evaluates room lobby UI permissions through the shared core/auth `can()` rules. */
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

/** Sanitizes room mode query parameter into one of the 3 supported folder tabs. */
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
 * Parses a user-entered room PIN (6 digits), room UUID, or invite URL into the exact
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

  // Extract ?roomId=..., ?pin=..., or /room/<uuid>/lobby from pasted invite links.
  if (trimmed.includes("://") || trimmed.startsWith("/room")) {
    try {
      const parsedUrl = new URL(trimmed, "https://potoo.local");
      const roomIdParam = parsedUrl.searchParams.get("roomId");
      if (roomIdParam) {
        return parseRoomJoinInput(roomIdParam);
      }
      const pinParam = parsedUrl.searchParams.get("pin");
      if (pinParam) {
        return parseRoomJoinInput(pinParam);
      }
      const pathMatch = parsedUrl.pathname.match(/^\/room\/([^/]+)(?:\/lobby)?\/?$/i);
      if (pathMatch?.[1]) {
        return parseRoomJoinInput(decodeURIComponent(pathMatch[1]));
      }
    } catch {
      // Fall through to raw PIN/UUID parsing below.
    }
  }

  if (UUID_REGEX.test(trimmed) || ANY_UUID_REGEX.test(trimmed)) {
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

/**
 * Builds a shareable invite URL containing `roomId` (or `pin` when only PIN is supplied).
 * Per `server-api/api.md`, invite links carry `roomId` and do not require PIN entry.
 */
export function buildRoomInviteUrl(
  origin: string,
  room: { roomId?: string; pin?: string },
): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  const params = new URLSearchParams();
  if (room.roomId?.trim()) {
    params.set("roomId", room.roomId.trim());
  } else if (room.pin?.trim()) {
    params.set("pin", room.pin.trim());
  }
  return `${cleanOrigin}/room?${params.toString()}`;
}

/**
 * Builds the internal navigation route into `/room/[id]/lobby` using the room's UUID.
 * Never uses the 6-digit PIN as the route `[id]` and never passes `role` in the URL.
 */
export function buildRoomEnterHref(room: {
  roomId: string;
  mode?: RoomMode;
  step?: "config" | "lobby" | "frame" | "capture" | "result" | "download";
  displayName?: string;
}): string {
  const targetId = room.roomId.trim();
  const params = new URLSearchParams();
  if (room.mode) params.set("mode", room.mode);
  const trimmedName = room.displayName?.trim();
  if (trimmedName) params.set("identity", trimmedName);
  params.set("step", room.step ?? "lobby");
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

function mapStatusToErrorCode(status: number): RoomActionErrorCode {
  switch (status) {
    case 400:
      return "INVALID_REQUEST";
    case 401:
      return "UNAUTHORIZED";
    case 403:
      return "FORBIDDEN";
    case 404:
      return "NOT_FOUND";
    case 409:
      return "CONFLICT";
    case 500:
      return "INTERNAL_ERROR";
    default:
      return "SERVICE_UNAVAILABLE";
  }
}

const DEFAULT_STATUS_MESSAGES: Record<number, string> = {
  400: "Yêu cầu chưa hợp lệ (400).",
  401: "Phiên đăng nhập đã hết hạn hoặc chưa đăng nhập (401).",
  403: "Bạn không có quyền thực hiện thao tác này (403).",
  404: "Không tìm thấy room hoặc tài nguyên (404).",
  409: "Trạng thái room hiện tại không cho phép thao tác này (409).",
  500: "Lỗi máy chủ nội bộ (500). Vui lòng thử lại sau.",
  503: "Máy chủ tạm thời không sẵn sàng (503). Vui lòng thử lại sau.",
};

async function readErrorBody(
  response: Response,
): Promise<{ code?: string; message?: string } | null> {
  try {
    const parsed = (await response.json()) as {
      error?: { code?: unknown; message?: unknown };
    } | null;
    if (parsed && typeof parsed === "object" && parsed.error && typeof parsed.error === "object") {
      return {
        code: typeof parsed.error.code === "string" ? parsed.error.code : undefined,
        message: typeof parsed.error.message === "string" ? parsed.error.message : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function requestRoomApi<T>(
  url: string,
  options: {
    method: "POST" | "PATCH" | "PUT";
    body: unknown;
    expectedStatus?: number;
    statusMessages?: Partial<Record<number, string>>;
    parseData: (raw: unknown) => T | null;
    fetchImpl?: typeof fetch;
  },
): Promise<RoomActionResult<T>> {
  const {
    method,
    body,
    expectedStatus,
    statusMessages = {},
    parseData,
    fetchImpl = fetch,
  } = options;

  try {
    const response = await fetchImpl(url, {
      method,
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      cache: "no-store",
      body: JSON.stringify(body),
    });

    const isSuccess = expectedStatus ? response.status === expectedStatus : response.ok;
    if (isSuccess) {
      let raw: unknown = null;
      try {
        raw = await response.json();
      } catch {
        raw = null;
      }
      const data = parseData(raw);
      if (data !== null) {
        return { ok: true, data };
      }
      return {
        ok: false,
        status: 503,
        code: "SERVICE_UNAVAILABLE",
        message: "Phản hồi từ máy chủ không đúng định dạng mong đợi.",
      };
    }

    const serverError = await readErrorBody(response);
    const code = mapStatusToErrorCode(response.status);
    const message =
      statusMessages[response.status] ??
      DEFAULT_STATUS_MESSAGES[response.status] ??
      serverError?.message ??
      `Yêu cầu thất bại với mã trạng thái ${response.status}.`;

    return { ok: false, status: response.status, code, message };
  } catch {
    return {
      ok: false,
      status: 503,
      code: "SERVICE_UNAVAILABLE",
      message: "Không kết nối được tới máy chủ. Kiểm tra mạng và thử lại.",
    };
  }
}

export type CreateRoomOptions = {
  readonly mode?: RoomMode;
  readonly displayName?: string;
  readonly fetchImpl?: typeof fetch;
};

/** Creates a real room via `POST /api/rooms` (`{}` body) and surfaces HTTP status errors. */
export async function createRoomAction(
  options: CreateRoomOptions = {},
): Promise<RoomActionResult<CreatedRoomInfo>> {
  const { mode = "group", displayName, fetchImpl } = options;
  const trimmedName = displayName?.trim() || undefined;

  return requestRoomApi<CreatedRoomInfo>("/api/rooms", {
    method: "POST",
    body: {},
    expectedStatus: 201,
    fetchImpl,
    statusMessages: {
      400: "Yêu cầu tạo room chưa hợp lệ (400).",
      401: "Vui lòng đăng nhập để tạo room mới (401).",
      503: "Máy chủ tạm bận, chưa tạo được room (503).",
    },
    parseData: (raw) => {
      const data = raw as { roomId?: unknown; pin?: unknown } | null;
      if (data && typeof data.roomId === "string" && typeof data.pin === "string") {
        return { roomId: data.roomId, pin: data.pin, mode, displayName: trimmedName };
      }
      return null;
    },
  });
}

/** Joins an existing room via `POST /api/rooms/join` using `{ pin }` or `{ roomId }`. */
export async function joinRoomAction(
  rawInput: string,
  options: RoomApiFetchOptions = {},
): Promise<RoomActionResult<JoinedRoomInfo>> {
  const parsed = parseRoomJoinInput(rawInput);
  if (!parsed.ok) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_REQUEST",
      message: parsed.message,
    };
  }

  const requestBody =
    parsed.payload.kind === "pin" ? { pin: parsed.payload.pin } : { roomId: parsed.payload.roomId };

  return requestRoomApi<JoinedRoomInfo>("/api/rooms/join", {
    method: "POST",
    body: requestBody,
    fetchImpl: options.fetchImpl,
    statusMessages: {
      400: "Mã phòng chưa đúng định dạng (6 chữ số hoặc UUID) (400).",
      401: "Vui lòng đăng nhập để vào room (401).",
      403: "Bạn không có quyền vào room này hoặc đã bị host kick (403).",
      404: "Không tìm thấy room khớp với mã vừa nhập (404).",
      409: "Room hiện đang khóa hoặc đã kết thúc (409).",
      503: "Máy chủ tạm bận, chưa thể vào room (503).",
    },
    parseData: (raw) => {
      const data = raw as { roomId?: unknown } | null;
      if (data && typeof data.roomId === "string") {
        return {
          roomId: data.roomId,
          pin: parsed.payload.kind === "pin" ? parsed.payload.pin : undefined,
        };
      }
      return null;
    },
  });
}

export type LiveKitTokenInfo = {
  readonly url: string | null;
  readonly token: string | null;
  readonly role: ParticipantRole;
};

/** Fetches server-verified role & LiveKit credentials from `POST /api/rooms/{roomId}/livekit-token`. */
export async function fetchLiveKitTokenAction(
  roomId: string,
  options: RoomApiFetchOptions = {},
): Promise<RoomActionResult<LiveKitTokenInfo>> {
  if (!isRoomUuid(roomId)) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_REQUEST",
      message: "Room ID không phải UUID hợp lệ (400).",
    };
  }

  return requestRoomApi<LiveKitTokenInfo>(
    `/api/rooms/${encodeURIComponent(roomId)}/livekit-token`,
    {
      method: "POST",
      body: {},
      fetchImpl: options.fetchImpl,
      statusMessages: {
        400: "Room ID không hợp lệ (400).",
        401: "Vui lòng đăng nhập lại để lấy quyền vào room (401).",
        403: "Bạn đã bị mời rời phòng hoặc chưa phải thành viên room (403).",
        404: "Không tìm thấy room này (404).",
        409: "Room đang khóa hoặc đã kết thúc nên không thể kết nối realtime (409).",
        503: "Dịch vụ LiveKit hoặc cơ sở dữ liệu tạm thời không sẵn sàng (503).",
      },
      parseData: (raw) => {
        const data = raw as { url?: unknown; token?: unknown; role?: unknown } | null;
        if (
          data &&
          (data.url === null || typeof data.url === "string") &&
          (data.token === null || typeof data.token === "string") &&
          (data.role === "host" || data.role === "member")
        ) {
          return { url: data.url, token: data.token, role: data.role };
        }
        return null;
      },
    },
  );
}

export type PatchRoomResult = {
  readonly roomId: string;
  readonly status: "open" | "locked";
  readonly frameId: string | null;
  readonly settings: Record<string, unknown>;
};

/** Locks or unlocks a room via `PATCH /api/rooms/{roomId}`. Host only. */
export async function toggleRoomLockAction(
  roomId: string,
  locked: boolean,
  options: RoomApiFetchOptions = {},
): Promise<RoomActionResult<PatchRoomResult>> {
  if (!isRoomUuid(roomId)) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_REQUEST",
      message: "Room ID không hợp lệ (400).",
    };
  }

  return requestRoomApi<PatchRoomResult>(`/api/rooms/${encodeURIComponent(roomId)}`, {
    method: "PATCH",
    body: { locked },
    fetchImpl: options.fetchImpl,
    statusMessages: {
      401: "Vui lòng đăng nhập lại (401).",
      403: "Chỉ host hiện tại mới được khóa hoặc mở khóa phòng (403).",
      404: "Không tìm thấy room (404).",
      409: "Trạng thái room không cho phép khóa/mở khóa lúc này (409).",
      503: "Không thể cập nhật trạng thái phòng (503).",
    },
    parseData: parsePatchRoomResult,
  });
}

function parsePatchRoomResult(raw: unknown): PatchRoomResult | null {
  const data = raw as {
    roomId?: unknown;
    status?: unknown;
    frameId?: unknown;
    settings?: unknown;
  } | null;
  if (
    data &&
    typeof data.roomId === "string" &&
    (data.status === "open" || data.status === "locked") &&
    (data.frameId === null || typeof data.frameId === "string") &&
    data.settings &&
    typeof data.settings === "object" &&
    !Array.isArray(data.settings)
  ) {
    return {
      roomId: data.roomId,
      status: data.status,
      frameId: data.frameId,
      settings: data.settings as Record<string, unknown>,
    };
  }
  return null;
}

/** Updates synced room settings (frame preset, effect, READY reset, shot sync) via `PATCH /api/rooms/{roomId}`. Host only. */
export async function updateRoomSettingsAction(
  roomId: string,
  settings: Record<string, unknown>,
  options: RoomApiFetchOptions = {},
): Promise<RoomActionResult<PatchRoomResult>> {
  if (!isRoomUuid(roomId)) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_REQUEST",
      message: "Room ID không hợp lệ (400).",
    };
  }

  return requestRoomApi<PatchRoomResult>(`/api/rooms/${encodeURIComponent(roomId)}`, {
    method: "PATCH",
    body: { settings },
    fetchImpl: options.fetchImpl,
    statusMessages: {
      401: "Vui lòng đăng nhập lại (401).",
      403: "Chỉ host mới được đồng bộ cấu hình room (403).",
      404: "Không tìm thấy room (404).",
      409: "Trạng thái room không cho phép cập nhật lúc này (409).",
      503: "Không thể lưu cấu hình room (503).",
    },
    parseData: parsePatchRoomResult,
  });
}

/** Kicks a member via `POST /api/rooms/{roomId}/kick`. Host only. */
export async function kickParticipantAction(
  roomId: string,
  userId: string,
  options: RoomApiFetchOptions = {},
): Promise<RoomActionResult<{ readonly userId: string; readonly kicked: true }>> {
  if (!isRoomUuid(roomId) || !isRoomUuid(userId)) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_REQUEST",
      message: "Room ID hoặc User ID không hợp lệ (400).",
    };
  }

  return requestRoomApi<{ readonly userId: string; readonly kicked: true }>(
    `/api/rooms/${encodeURIComponent(roomId)}/kick`,
    {
      method: "POST",
      body: { userId },
      fetchImpl: options.fetchImpl,
      statusMessages: {
        401: "Vui lòng đăng nhập lại (401).",
        403: "Chỉ host mới được kick thành viên (403).",
        404: "Không tìm thấy room hoặc thành viên (404).",
        409: "Không thể kick chính host hoặc room đã kết thúc (409).",
        503: "Không thể hoàn tất thao tác kick qua LiveKit (503). Hãy thử lại.",
      },
      parseData: (raw) => {
        const data = raw as { userId?: unknown; kicked?: unknown } | null;
        if (data && typeof data.userId === "string" && data.kicked === true) {
          return { userId: data.userId, kicked: true };
        }
        return null;
      },
    },
  );
}

/** Transfers host role to another connected member via `POST /api/rooms/{roomId}/host`. */
export async function transferHostAction(
  roomId: string,
  userId: string,
  options: RoomApiFetchOptions = {},
): Promise<RoomActionResult<{ readonly hostId: string }>> {
  if (!isRoomUuid(roomId) || !isRoomUuid(userId)) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_REQUEST",
      message: "Room ID hoặc User ID không hợp lệ (400).",
    };
  }

  return requestRoomApi<{ readonly hostId: string }>(
    `/api/rooms/${encodeURIComponent(roomId)}/host`,
    {
      method: "POST",
      body: { userId },
      fetchImpl: options.fetchImpl,
      statusMessages: {
        401: "Vui lòng đăng nhập lại (401).",
        403: "Chỉ host mới được chuyển quyền host (403).",
        404: "Không tìm thấy room (404).",
        409: "Người nhận quyền host không hợp lệ hoặc không còn kết nối (409).",
        503: "Không thể chuyển host lúc này (503).",
      },
      parseData: (raw) => {
        const data = raw as { hostId?: unknown } | null;
        if (data && typeof data.hostId === "string") {
          return { hostId: data.hostId };
        }
        return null;
      },
    },
  );
}

/** Leaves the room via `POST /api/rooms/{roomId}/leave`. */
export async function leaveRoomAction(
  roomId: string,
  options: RoomApiFetchOptions = {},
): Promise<RoomActionResult<{ readonly left: true }>> {
  if (!isRoomUuid(roomId)) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_REQUEST",
      message: "Room ID không hợp lệ (400).",
    };
  }

  return requestRoomApi<{ readonly left: true }>(`/api/rooms/${encodeURIComponent(roomId)}/leave`, {
    method: "POST",
    body: {},
    fetchImpl: options.fetchImpl,
    statusMessages: {
      401: "Vui lòng đăng nhập lại (401).",
      403: "Bạn không còn trong room này (403).",
      404: "Không tìm thấy room (404).",
      409: "Host cần chuyển quyền cho thành viên khác trước khi rời phòng (409).",
      503: "Không thể rời phòng lúc này (503).",
    },
    parseData: (raw) => {
      const data = raw as { left?: unknown } | null;
      if (data && data.left === true) {
        return { left: true };
      }
      return null;
    },
  });
}

/** Ends the room via `POST /api/rooms/{roomId}/end`. Host only. */
export async function endRoomAction(
  roomId: string,
  options: RoomApiFetchOptions = {},
): Promise<RoomActionResult<{ readonly roomId: string; readonly status: "ended" }>> {
  if (!isRoomUuid(roomId)) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_REQUEST",
      message: "Room ID không hợp lệ (400).",
    };
  }

  return requestRoomApi<{ readonly roomId: string; readonly status: "ended" }>(
    `/api/rooms/${encodeURIComponent(roomId)}/end`,
    {
      method: "POST",
      body: {},
      fetchImpl: options.fetchImpl,
      statusMessages: {
        401: "Vui lòng đăng nhập lại (401).",
        403: "Chỉ host mới được kết thúc room (403).",
        404: "Không tìm thấy room (404).",
        503: "Đã lưu kết thúc nhưng ngắt kết nối LiveKit chưa hoàn tất (503).",
      },
      parseData: (raw) => {
        const data = raw as { roomId?: unknown; status?: unknown } | null;
        if (data && typeof data.roomId === "string" && data.status === "ended") {
          return { roomId: data.roomId, status: "ended" };
        }
        return null;
      },
    },
  );
}

/** Ends an active capture session via `POST /api/sessions/{sessionId}/end`. Host only. */
export async function endSessionAction(
  sessionId: string,
  options: RoomApiFetchOptions = {},
): Promise<RoomActionResult<{ readonly sessionId: string; readonly endedAt: string }>> {
  if (!isRoomUuid(sessionId)) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_REQUEST",
      message: "Session ID không hợp lệ (400).",
    };
  }

  return requestRoomApi<{ readonly sessionId: string; readonly endedAt: string }>(
    `/api/sessions/${encodeURIComponent(sessionId)}/end`,
    {
      method: "POST",
      body: {},
      fetchImpl: options.fetchImpl,
      statusMessages: {
        401: "Vui lòng đăng nhập lại (401).",
        403: "Chỉ host mới được kết thúc session chụp (403).",
        404: "Không tìm thấy session chụp (404).",
        503: "Không thể kết thúc session chụp lúc này (503).",
      },
      parseData: (raw) => {
        const data = raw as { sessionId?: unknown; endedAt?: unknown } | null;
        if (data && typeof data.sessionId === "string" && typeof data.endedAt === "string") {
          return { sessionId: data.sessionId, endedAt: data.endedAt };
        }
        return null;
      },
    },
  );
}

/** Selects the active session for `START_SHOT` via `PUT /api/rooms/{roomId}/shot-session`. */
export async function selectShotSessionAction(
  roomId: string,
  sessionId: string | null,
  options: RoomApiFetchOptions = {},
): Promise<RoomActionResult<{ readonly sessionId: string | null }>> {
  if (!isRoomUuid(roomId) || (sessionId !== null && !isRoomUuid(sessionId))) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_REQUEST",
      message: "Room ID hoặc Session ID không hợp lệ (400).",
    };
  }

  return requestRoomApi<{ readonly sessionId: string | null }>(
    `/api/rooms/${encodeURIComponent(roomId)}/shot-session`,
    {
      method: "PUT",
      body: { sessionId },
      fetchImpl: options.fetchImpl,
      statusMessages: {
        401: "Vui lòng đăng nhập lại (401).",
        403: "Chỉ host mới được chọn session chụp (403).",
        404: "Không tìm thấy room (404).",
        409: "Session chưa bắt đầu, đã kết thúc hoặc room không ở trạng thái open (409).",
        503: "Không thể chọn session chụp (503).",
      },
      parseData: (raw) => {
        const data = raw as { sessionId?: unknown } | null;
        if (data && (data.sessionId === null || typeof data.sessionId === "string")) {
          return { sessionId: data.sessionId };
        }
        return null;
      },
    },
  );
}
