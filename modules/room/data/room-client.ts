import type { StripDoc } from "@/modules/strip";
import type { RoomSettings } from "../logic/settings";

export type RoomResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string };

/** What someone may know about a room before being in it. */
export type RoomPreview = {
  roomId: string;
  name: string;
  hostName: string | null;
  status: "open" | "locked" | "editing" | "ended";
  membership: "none" | "pending" | "member" | "blocked";
  isFull: boolean;
  /** Name to start from in the name field. */
  displayName: string;
};

const MESSAGES: Record<string, string> = {
  NOT_FOUND: "Không tìm thấy room này. Kiểm tra lại mã PIN hoặc link.",
  RATE_LIMITED: "Nhập sai quá nhiều lần. Chờ một phút rồi thử lại.",
  ROOM_FULL: "Room đã đủ 4 người.",
  FORBIDDEN: "Bạn không được vào room này.",
  CONFLICT: "Room đang khoá hoặc đã kết thúc.",
  STALE: "Vừa có người ra vào hoặc booth vừa đổi. Xem lại rồi bấm bắt đầu lần nữa.",
  INVALID_DRAFT: "Frame không hợp với số người trong room. Đổi frame khác.",
  SESSION_LIMIT: "Room đã chụp đủ số session tối đa.",
  UNAUTHENTICATED: "Bạn cần đăng nhập lại.",
};
const FALLBACK = "Máy chủ chưa trả lời. Thử lại sau ít giây.";

function failure(code: string): { ok: false; code: string; message: string } {
  return { ok: false, code, message: MESSAGES[code] ?? FALLBACK };
}

async function send<T>(method: "POST" | "PATCH", url: string, body: unknown) {
  try {
    const response = await fetch(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await response.json();
    if (response.ok) return { ok: true, data: json as T } satisfies RoomResult<T>;
    return failure(String(json?.error?.code ?? ""));
  } catch {
    return failure("");
  }
}

type Target = { roomId: string } | { pin: string };

export const roomClient = {
  /** `position`: all places are taken. Asking again within a minute keeps the place in line. */
  create: (input: {
    name: string;
    settings: RoomSettings;
  }): Promise<RoomResult<{ roomId: string } | { position: number }>> =>
    send("POST", "/api/rooms", input),
  peek: (target: Target): Promise<RoomResult<RoomPreview>> =>
    send("POST", "/api/rooms/peek", target),
  /** `pending`: the host has to let you in first. */
  join: (
    roomId: string,
    displayName: string,
  ): Promise<RoomResult<{ roomId: string; pending?: boolean }>> =>
    send("POST", "/api/rooms/join", { roomId, displayName }),
  /** For members; a host hands the room over first. */
  leave: (roomId: string): Promise<RoomResult<unknown>> =>
    send("POST", `/api/rooms/${roomId}/leave`, {}),
  answerRequest: (roomId: string, userId: string, admit: boolean): Promise<RoomResult<unknown>> =>
    send("POST", `/api/rooms/${roomId}/requests`, { userId, admit }),
  patch: (
    roomId: string,
    change: {
      frameId?: string;
      themeId?: string | null;
      mode?: "per-person" | "turns" | "shared";
      name?: string;
      stripDraft?: StripDoc;
    },
  ): Promise<RoomResult<unknown>> => send("PATCH", `/api/rooms/${roomId}`, change),
  /** Host only, like everything below. */
  command: (
    roomId: string,
    command: "kick" | "block" | "host",
    userId: string,
  ): Promise<RoomResult<unknown>> => send("POST", `/api/rooms/${roomId}/${command}`, { userId }),
  /** Closes the room for everyone. */
  end: (roomId: string): Promise<RoomResult<unknown>> =>
    send("POST", `/api/rooms/${roomId}/end`, {}),
  startSession: (
    roomId: string,
    seen: { boothVersion: number; memberIds: string[] },
  ): Promise<RoomResult<{ sessionId: string }>> =>
    send("POST", `/api/rooms/${roomId}/sessions`, seen),
};
