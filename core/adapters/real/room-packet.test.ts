import { describe, expect, it } from "vitest";
import type { RoomEvent } from "@/core/contracts";
import {
  decodeRoomPacket,
  encodeRoomPacket,
  decodeSignedStartShot,
  encodeSignedStartShot,
} from "./room-packet";

const host = { identity: "host", role: "host" } as const;
const member = { identity: "member", role: "member" } as const;
const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));

describe("room packet codec", () => {
  it.each<RoomEvent>([
    { type: "NUDGE", payload: { userId: "x" } },
    { type: "FX", payload: { name: "winter-hat" } },
    { type: "PRESENCE", payload: { place: "lobby", readyVersion: 3, ask: true } },
    { type: "PRESENCE", payload: { place: "gallery", readyVersion: null, ask: false } },
    {
      type: "PRESENCE",
      payload: {
        place: "lobby",
        readyVersion: null,
        look: {
          filter: "bw",
          accessories: ["glasses"],
          alone: true,
          anchor: { x: 0.1, y: 0.2, width: 0.3, height: 0.4, rotation: 5, aspect: 1.5 },
        },
        ask: false,
      },
    },
    { type: "SHOT_UPLOADED", payload: { round: 2 } },
    { type: "ROOM_CHANGED" },
  ])("round trips $type", (event) => {
    expect(decodeRoomPacket(encodeRoomPacket(event), host)).toEqual(event);
  });

  it.each([
    { place: "kitchen", readyVersion: null, ask: false },
    { place: "lobby", readyVersion: "3", ask: false },
    { place: "lobby", readyVersion: 1.5, ask: false },
    { place: "lobby", readyVersion: 1 },
  ])("rejects malformed presence %j", (payload) => {
    expect(decodeRoomPacket(bytes({ type: "PRESENCE", payload }), member)).toBeUndefined();
  });

  it("rejects legacy START_SHOT and accepts only a bounded signed envelope", () => {
    const packet = bytes({ type: "START_SHOT", payload: { round: 1, delayMs: 1 }, sender: host });
    expect(decodeRoomPacket(packet, member)).toBeUndefined();
    expect(decodeRoomPacket(packet, host)).toBeUndefined();
    expect(decodeSignedStartShot(encodeSignedStartShot("signed"))).toBe("signed");
    expect(
      decodeSignedStartShot(bytes({ type: "SIGNED_START_SHOT", envelope: "signed", sender: host })),
    ).toBeUndefined();
    expect(decodeSignedStartShot(new Uint8Array(15 * 1024 + 1))).toBeUndefined();
    expect(() => encodeSignedStartShot("x".repeat(15 * 1024))).toThrow();
  });

  it("accepts member events and requires a valid transport sender", () => {
    const packet = encodeRoomPacket({ type: "SHOT_UPLOADED", payload: { round: 3 } });
    expect(decodeRoomPacket(packet, member)).toEqual({
      type: "SHOT_UPLOADED",
      payload: { round: 3 },
    });
    expect(decodeRoomPacket(packet, { identity: "", role: "host" })).toBeUndefined();
    expect(decodeRoomPacket(packet, { identity: "x", role: "other" } as never)).toBeUndefined();
  });

  it("ignores malformed, oversized, unknown and invalid packets", () => {
    for (const packet of [
      new Uint8Array([0xff]),
      new TextEncoder().encode("{"),
      new Uint8Array(15 * 1024 + 1),
      bytes({ type: "OTHER" }),
      bytes({ type: "ROOM_CHANGED", payload: {} }),
      bytes({ type: "NUDGE", payload: { userId: 1 } }),
      bytes({ type: "FX", payload: { name: "x".repeat(41) } }),
      bytes({ type: "START_SHOT", payload: { round: null, delayMs: 1 } }),
    ])
      expect(decodeRoomPacket(packet, host)).toBeUndefined();
    expect(() => encodeRoomPacket({ type: "NUDGE", payload: { userId: 1 } } as never)).toThrow();
  });
});
