export type RoomJoinTarget =
  | { readonly kind: "pin"; readonly pin: string }
  | { readonly kind: "roomId"; readonly roomId: string };

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PIN_REGEX = /^\d{6}$/;

/** Checks whether a string is a UUID accepted by server Room Route Handlers. */
export function isRoomUuid(value: string | null | undefined): boolean {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

/** What an invite link names: the room id in its path, or ?roomId=, or ?pin=. */
function readLink(input: string): string | null {
  if (!input.includes("://") && !input.startsWith("/room")) return null;
  try {
    const { searchParams, pathname } = new URL(input, "https://potoo.local");
    const [, first, id] = pathname.split("/");
    const inPath = first === "room" && id ? decodeURIComponent(id) : null;
    return searchParams.get("roomId") ?? searchParams.get("pin") ?? inPath;
  } catch {
    return null;
  }
}

/** Reads what someone typed or pasted to enter a room: a PIN, a room id or an invite link. */
export function parseRoomJoinInput(
  rawInput: string,
):
  | { readonly ok: true; readonly payload: RoomJoinTarget }
  | { readonly ok: false; readonly message: string } {
  const typed = rawInput.trim();
  if (!typed) return { ok: false, message: "Nhập mã phòng gồm 6 chữ số hoặc dán link mời." };
  const value = readLink(typed) ?? typed;
  if (isRoomUuid(value))
    return { ok: true, payload: { kind: "roomId", roomId: value.toLowerCase() } };
  const pin = value.replace(/[\s-]+/g, "");
  if (PIN_REGEX.test(pin)) return { ok: true, payload: { kind: "pin", pin } };
  return {
    ok: false,
    message: "Mã phòng cần gồm đúng 6 chữ số (ví dụ 482910) hoặc dán đúng link mời room.",
  };
}

/** `482 910`; anything that is not six digits is shown as it is. */
export function formatRoomPinDisplay(pin: string): string {
  const digits = pin.trim();
  return PIN_REGEX.test(digits) ? `${digits.slice(0, 3)} ${digits.slice(3)}` : digits;
}
