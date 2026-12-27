import type {
  FaceMeasure,
  PersonLook,
  RoomEvent,
  RoomEventSender,
  RoomPlace,
} from "@/core/contracts";

const MAX_PACKET_BYTES = 15 * 1024;
const PLACES: readonly unknown[] = ["lobby", "booth", "gallery", "studio"] satisfies RoomPlace[];
const encoder = new TextEncoder();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const isName = (value: unknown): value is string => typeof value === "string" && value.length <= 40;

const FACE_KEYS = ["x", "y", "width", "height", "rotation", "aspect"] as const;

function readFace(value: unknown): FaceMeasure | undefined {
  if (!isRecord(value) || !FACE_KEYS.every((key) => Number.isFinite(value[key]))) return;
  return Object.fromEntries(FACE_KEYS.map((key) => [key, value[key]])) as FaceMeasure;
}

function readLook(value: unknown): PersonLook | undefined {
  if (!isRecord(value)) return;
  const { filter, accessories } = value;
  if (filter !== null && !isName(filter)) return;
  if (!Array.isArray(accessories) || accessories.length > 5 || !accessories.every(isName)) return;
  const anchor = readFace(value.anchor);
  return {
    filter,
    accessories,
    ...(value.alone === true && { alone: true }),
    ...(anchor && { anchor }),
  };
}

function readPresence(payload: Record<string, unknown>): RoomEvent | undefined {
  const { place, readyVersion, ask } = payload;
  if (
    !PLACES.includes(place) ||
    !(readyVersion === null || Number.isSafeInteger(readyVersion)) ||
    typeof ask !== "boolean"
  )
    return;
  const look = readLook(payload.look);
  return {
    type: "PRESENCE",
    payload: {
      place: place as RoomPlace,
      readyVersion: readyVersion as number | null,
      ...(look && { look }),
      ask,
    },
  };
}

function readEvent(value: unknown): RoomEvent | undefined {
  if (!isRecord(value)) return;
  const { type, payload } = value;
  if (type === "ROOM_CHANGED") return payload === undefined ? { type } : undefined;
  if (!isRecord(payload)) return;

  switch (type) {
    case "PRESENCE":
      return readPresence(payload);
    case "SHOT_UPLOADED":
      if (typeof payload.round === "number" && Number.isFinite(payload.round)) {
        return { type, payload: { round: payload.round } };
      }
      break;
    case "NUDGE":
      if (typeof payload.userId === "string") return { type, payload: { userId: payload.userId } };
      break;
    case "FX":
      if (isName(payload.name)) return { type, payload: { name: payload.name } };
  }
}

/** Encode an event for reliable LiveKit data delivery. */
export function encodeRoomPacket(event: RoomEvent): Uint8Array<ArrayBuffer> {
  const checked = readEvent(event);
  if (!checked) throw new Error("Invalid room event.");
  const bytes = encoder.encode(JSON.stringify(checked));
  if (bytes.byteLength > MAX_PACKET_BYTES) throw new Error("Room packet exceeds 15 KiB.");
  return bytes;
}

export function encodeSignedStartShot(envelope: string): Uint8Array<ArrayBuffer> {
  if (typeof envelope !== "string" || !envelope) throw new Error("Invalid START_SHOT envelope.");
  const bytes = encoder.encode(JSON.stringify({ type: "SIGNED_START_SHOT", envelope }));
  if (bytes.byteLength > MAX_PACKET_BYTES) throw new Error("Room packet exceeds 15 KiB.");
  return bytes;
}

export function decodeSignedStartShot(bytes: Uint8Array): string | undefined {
  if (bytes.byteLength > MAX_PACKET_BYTES) return;
  try {
    const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (
      !isRecord(value) ||
      Object.keys(value).length !== 2 ||
      value.type !== "SIGNED_START_SHOT" ||
      typeof value.envelope !== "string" ||
      !value.envelope
    )
      return;
    return value.envelope;
  } catch {
    return;
  }
}

/** The sender must come from the LiveKit packet participant, never from the packet body. */
export function decodeRoomPacket(
  bytes: Uint8Array,
  sender: RoomEventSender,
): RoomEvent | undefined {
  if (
    bytes.byteLength > MAX_PACKET_BYTES ||
    !sender?.identity ||
    (sender.role !== "host" && sender.role !== "member")
  )
    return;
  try {
    const event = readEvent(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
    return event;
  } catch {
    return;
  }
}
