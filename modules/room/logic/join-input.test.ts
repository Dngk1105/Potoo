import { expect, test } from "vitest";
import { formatRoomPinDisplay, isRoomUuid, parseRoomJoinInput } from "./join-input";

const SAMPLE_ROOM_ID = "12345678-1234-4234-8234-123456789abc";

test("parses 6-digit PINs, UUIDs, invite URLs, and rejects invalid input", () => {
  expect(parseRoomJoinInput("482910")).toEqual({
    ok: true,
    payload: { kind: "pin", pin: "482910" },
  });
  expect(parseRoomJoinInput(" 482 910 ")).toEqual({
    ok: true,
    payload: { kind: "pin", pin: "482910" },
  });
  expect(parseRoomJoinInput("482-910")).toEqual({
    ok: true,
    payload: { kind: "pin", pin: "482910" },
  });

  expect(parseRoomJoinInput(SAMPLE_ROOM_ID)).toEqual({
    ok: true,
    payload: { kind: "roomId", roomId: SAMPLE_ROOM_ID },
  });
  expect(parseRoomJoinInput("https://potoo.app/room?pin=012345")).toEqual({
    ok: true,
    payload: { kind: "pin", pin: "012345" },
  });
  expect(parseRoomJoinInput(`/room?roomId=${SAMPLE_ROOM_ID}`)).toEqual({
    ok: true,
    payload: { kind: "roomId", roomId: SAMPLE_ROOM_ID },
  });
  expect(parseRoomJoinInput(`https://potoo.app/room/${SAMPLE_ROOM_ID}/lobby?mode=group`)).toEqual({
    ok: true,
    payload: { kind: "roomId", roomId: SAMPLE_ROOM_ID },
  });

  expect(isRoomUuid(SAMPLE_ROOM_ID)).toBe(true);
  expect(isRoomUuid("482910")).toBe(false);
  expect(parseRoomJoinInput("").ok).toBe(false);
  expect(parseRoomJoinInput("12345").ok).toBe(false);
  expect(parseRoomJoinInput("ABCxyz").ok).toBe(false);
});

test("shows a PIN in two groups", () => {
  expect(formatRoomPinDisplay("482910")).toBe("482 910");
  expect(formatRoomPinDisplay("48291")).toBe("48291");
});
