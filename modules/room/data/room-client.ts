import { z } from "zod";
import type { StripDoc } from "@/modules/strip";
import { responseOutcome, startRequestTiming, type RequestOperation } from "@/core/adapters";
import { translate } from "@/core/i18n/translate";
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

// The server answers with a code; the sentence for it lives in core/i18n/messages/room.json.
const MESSAGE_KEYS = {
  NOT_FOUND: "room.apiErrors.notFound",
  RATE_LIMITED: "room.apiErrors.rateLimited",
  ROOM_FULL: "room.apiErrors.roomFull",
  FORBIDDEN: "room.apiErrors.forbidden",
  CONFLICT: "room.apiErrors.conflict",
  STALE: "room.apiErrors.stale",
  INVALID_DRAFT: "room.apiErrors.invalidDraft",
  SESSION_LIMIT: "room.apiErrors.sessionLimit",
  UNAUTHENTICATED: "room.apiErrors.unauthenticated",
} as const;

function messageFor(code: string): string {
  const key = Object.hasOwn(MESSAGE_KEYS, code)
    ? MESSAGE_KEYS[code as keyof typeof MESSAGE_KEYS]
    : "room.apiErrors.fallback";
  return translate(key);
}

function failure(code: string): { ok: false; code: string; message: string } {
  return { ok: false, code, message: messageFor(code) };
}

const JOIN_RESPONSE = z.object({ roomId: z.guid(), pending: z.boolean().optional() });
const SESSION_RESPONSE = z.object({ sessionId: z.guid() });

function validResponse(operation: RequestOperation | undefined, value: unknown): boolean {
  if (operation === "room_join") return JOIN_RESPONSE.safeParse(value).success;
  if (operation === "session_start") return SESSION_RESPONSE.safeParse(value).success;
  return true;
}

async function send<T>(
  method: "POST" | "PATCH",
  url: string,
  body: unknown,
  operation?: RequestOperation,
) {
  const finishTiming = operation ? startRequestTiming(operation) : undefined;
  let response: Response | undefined;
  try {
    response = await fetch(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await response.json();
    if (response.ok && !validResponse(operation, json)) {
      finishTiming?.("response_error", response);
      return failure("");
    }
    finishTiming?.(responseOutcome(response.status), response);
    if (response.ok) return { ok: true, data: json as T } satisfies RoomResult<T>;
    return failure(String(json?.error?.code ?? ""));
  } catch (cause) {
    if (cause instanceof Error && cause.name === "AbortError") {
      finishTiming?.("cancelled", response);
    } else if (response && !response.ok) {
      finishTiming?.(responseOutcome(response.status), response);
    } else if (!response || cause instanceof TypeError) {
      finishTiming?.("network_error", response);
    } else {
      finishTiming?.("response_error", response);
    }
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
    send("POST", "/api/rooms/join", { roomId, displayName }, "room_join"),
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
    send("POST", `/api/rooms/${roomId}/sessions`, seen, "session_start"),
};
