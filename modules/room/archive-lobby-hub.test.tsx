import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { ToastProvider } from "@/core/ui";
import {
  ArchiveLobbyHubView,
  MIN_QR_QUIET_ZONE,
  ROOM_MAX_PARTICIPANTS,
  ROOM_MAX_SESSIONS_OPTIONS,
  ROOM_MODE_SPECS,
  RoomQrCode,
  buildRoomEnterHref,
  buildRoomInviteUrl,
  computeQrFormatBits,
  createRoomAction,
  encodeQrMatrix,
  endRoomAction,
  endSessionAction,
  fetchLiveKitTokenAction,
  formatRoomPinDisplay,
  isRoomUuid,
  joinRoomAction,
  kickParticipantAction,
  leaveRoomAction,
  parseRoomJoinInput,
  parseRoomMode,
  qrMatrixToSvgPath,
  resolveRoomLobbyPermissions,
  selectShotSessionAction,
  toggleRoomLockAction,
  transferHostAction,
  updateRoomSettingsAction,
} from "./index";

const SAMPLE_ROOM_ID = "12345678-1234-4234-8234-123456789abc";
const SAMPLE_USER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SAMPLE_SESSION_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("QR code generator", () => {
  test("encodes invite URL into a valid QR matrix with finder, timing, and dark module", () => {
    const url = `https://potoo.app/room?roomId=${SAMPLE_ROOM_ID}`;
    const matrix = encodeQrMatrix(url);

    expect(matrix.version).toBeGreaterThanOrEqual(2);
    expect(matrix.size).toBe(matrix.version * 4 + 17);
    expect(matrix.modules).toHaveLength(matrix.size);

    expect(matrix.modules[0][0]).toBe(true);
    expect(matrix.modules[0][6]).toBe(true);
    expect(matrix.modules[6][0]).toBe(true);
    expect(matrix.modules[3][3]).toBe(true);
    expect(matrix.modules[1][1]).toBe(false);

    expect(matrix.modules[3][matrix.size - 4]).toBe(true);
    expect(matrix.modules[matrix.size - 4][3]).toBe(true);
    expect(matrix.modules[matrix.size - 8][8]).toBe(true);

    expect(matrix.modules[6][8]).toBe(true);
    expect(matrix.modules[6][9]).toBe(false);
    expect(matrix.modules[8][6]).toBe(true);
    expect(matrix.modules[9][6]).toBe(false);

    const path = qrMatrixToSvgPath(matrix, 4);
    expect(path.startsWith("M")).toBe(true);
    expect(path.length).toBeGreaterThan(100);

    // ISO/IEC 18004 format information verification: both copies must decode to the same valid BCH(15,5) EC-M format word.
    const validFormatWords = new Set(
      Array.from({ length: 8 }, (_, mask) => computeQrFormatBits(mask)),
    );
    let topLeftBits = 0;
    for (let i = 0; i <= 5; i++) {
      if (matrix.modules[i][8]) topLeftBits |= 1 << i;
    }
    if (matrix.modules[7][8]) topLeftBits |= 1 << 6;
    if (matrix.modules[8][8]) topLeftBits |= 1 << 7;
    if (matrix.modules[8][7]) topLeftBits |= 1 << 8;
    for (let i = 9; i < 15; i++) {
      if (matrix.modules[8][14 - i]) topLeftBits |= 1 << i;
    }

    let splitCopyBits = 0;
    for (let i = 0; i < 8; i++) {
      if (matrix.modules[8][matrix.size - 1 - i]) splitCopyBits |= 1 << i;
    }
    for (let i = 8; i < 15; i++) {
      if (matrix.modules[matrix.size - 15 + i][8]) splitCopyBits |= 1 << i;
    }

    expect(validFormatWords.has(topLeftBits)).toBe(true);
    expect(splitCopyBits).toBe(topLeftBits);
  });

  test("round-trip decodes ISO/IEC 18004 QR matrices (Versions 1..10) with zero Reed-Solomon syndrome errors", () => {
    const gfExp = new Uint8Array(512);
    const gfLog = new Uint8Array(256);
    let value = 1;
    for (let i = 0; i < 255; i++) {
      gfExp[i] = value;
      gfLog[value] = i;
      value <<= 1;
      if (value & 0x100) value ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) gfExp[i] = gfExp[i - 255];
    const gfMul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : gfExp[gfLog[a] + gfLog[b]]);

    const specs = [
      null,
      { dc: 16, ec: 10, g1: 1, d1: 16, g2: 0, d2: 0, align: [] as number[] },
      { dc: 28, ec: 16, g1: 1, d1: 28, g2: 0, d2: 0, align: [6, 18] },
      { dc: 44, ec: 26, g1: 1, d1: 44, g2: 0, d2: 0, align: [6, 22] },
      { dc: 64, ec: 18, g1: 2, d1: 32, g2: 0, d2: 0, align: [6, 26] },
      { dc: 86, ec: 24, g1: 2, d1: 43, g2: 0, d2: 0, align: [6, 30] },
      { dc: 108, ec: 16, g1: 4, d1: 27, g2: 0, d2: 0, align: [6, 34] },
      { dc: 124, ec: 18, g1: 4, d1: 31, g2: 0, d2: 0, align: [6, 22, 38] },
      { dc: 154, ec: 22, g1: 2, d1: 38, g2: 2, d2: 39, align: [6, 24, 42] },
      { dc: 182, ec: 22, g1: 3, d1: 36, g2: 2, d2: 37, align: [6, 26, 46] },
      { dc: 216, ec: 26, g1: 4, d1: 43, g2: 1, d2: 44, align: [6, 28, 50] },
    ];

    const maskPredicate = (mask: number, r: number, c: number) =>
      [
        (r + c) % 2 === 0,
        r % 2 === 0,
        c % 3 === 0,
        (r + c) % 3 === 0,
        (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
        ((r * c) % 2) + ((r * c) % 3) === 0,
        (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
        (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
      ][mask];

    const decodeAndVerify = (input: string) => {
      const mat = encodeQrMatrix(input);
      const { size, version, modules: m } = mat;
      const spec = specs[version]!;
      expect(size).toBe(version * 4 + 17);

      let fmt1 = 0;
      for (let i = 0; i <= 5; i++) fmt1 |= (m[i][8] ? 1 : 0) << i;
      fmt1 |= (m[7][8] ? 1 : 0) << 6;
      fmt1 |= (m[8][8] ? 1 : 0) << 7;
      fmt1 |= (m[8][7] ? 1 : 0) << 8;
      for (let i = 9; i < 15; i++) fmt1 |= (m[8][14 - i] ? 1 : 0) << i;

      let fmt2 = 0;
      for (let i = 0; i < 8; i++) fmt2 |= (m[8][size - 1 - i] ? 1 : 0) << i;
      for (let i = 8; i < 15; i++) fmt2 |= (m[size - 15 + i][8] ? 1 : 0) << i;

      expect(fmt1).toBe(fmt2);
      expect(m[size - 8][8]).toBe(true);

      const unmaskedFmt = fmt1 ^ 0x5412;
      const ecLevel = (unmaskedFmt >>> 13) & 3;
      const mask = (unmaskedFmt >>> 10) & 7;
      expect(ecLevel).toBe(0);
      expect(fmt1).toBe(computeQrFormatBits(mask));

      if (version >= 7) {
        let v1 = 0;
        let v2 = 0;
        for (let i = 0; i < 18; i++) {
          const a = size - 11 + (i % 3);
          const b = Math.floor(i / 3);
          v1 |= (m[a][b] ? 1 : 0) << i;
          v2 |= (m[b][a] ? 1 : 0) << i;
        }
        expect(v1).toBe(v2);
        expect(v1 >>> 12).toBe(version);
      }

      const isFunc = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
      const mark = (r: number, c: number) => {
        if (r >= 0 && r < size && c >= 0 && c < size) isFunc[r][c] = true;
      };
      for (const [tr, tc] of [
        [0, 0],
        [0, size - 7],
        [size - 7, 0],
      ]) {
        for (let dy = -1; dy <= 7; dy++) {
          for (let dx = -1; dx <= 7; dx++) mark(tr + dy, tc + dx);
        }
      }
      for (let i = 0; i < size; i++) {
        mark(6, i);
        mark(i, 6);
      }
      for (let i = 0; i < spec.align.length; i++) {
        for (let j = 0; j < spec.align.length; j++) {
          const skip =
            (i === 0 && j === 0) ||
            (i === 0 && j === spec.align.length - 1) ||
            (i === spec.align.length - 1 && j === 0);
          if (skip) continue;
          for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) mark(spec.align[i] + dy, spec.align[j] + dx);
          }
        }
      }
      for (let i = 0; i <= 8; i++) {
        mark(8, i);
        mark(i, 8);
      }
      for (let i = size - 8; i < size; i++) {
        mark(8, i);
        mark(i, 8);
      }
      if (version >= 7) {
        for (let i = 0; i < 18; i++) {
          const a = size - 11 + (i % 3);
          const b = Math.floor(i / 3);
          mark(a, b);
          mark(b, a);
        }
      }

      const bits: number[] = [];
      for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        const upward = ((right + 1) & 2) === 0;
        for (let vert = 0; vert < size; vert++) {
          const r = upward ? size - 1 - vert : vert;
          for (let dx = 0; dx < 2; dx++) {
            const c = right - dx;
            if (!isFunc[r][c]) {
              bits.push(m[r][c] !== maskPredicate(mask, r, c) ? 1 : 0);
            }
          }
        }
      }

      const totalBlocks = spec.g1 + spec.g2;
      const totalBytes = spec.dc + totalBlocks * spec.ec;
      const codewords = new Uint8Array(totalBytes);
      for (let i = 0; i < totalBytes; i++) {
        let b = 0;
        for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
        codewords[i] = b;
      }

      const blocks: Uint8Array[] = [];
      for (let i = 0; i < spec.g1; i++) blocks.push(new Uint8Array(spec.d1 + spec.ec));
      for (let i = 0; i < spec.g2; i++) blocks.push(new Uint8Array(spec.d2 + spec.ec));
      const maxD = Math.max(spec.d1, spec.d2);
      let idx = 0;
      for (let col = 0; col < maxD; col++) {
        for (let b = 0; b < totalBlocks; b++) {
          const dLen = b < spec.g1 ? spec.d1 : spec.d2;
          if (col < dLen) blocks[b][col] = codewords[idx++];
        }
      }
      for (let col = 0; col < spec.ec; col++) {
        for (let b = 0; b < totalBlocks; b++) {
          const dLen = b < spec.g1 ? spec.d1 : spec.d2;
          blocks[b][dLen + col] = codewords[idx++];
        }
      }

      for (let b = 0; b < totalBlocks; b++) {
        const blk = blocks[b];
        for (let s = 0; s < spec.ec; s++) {
          let syn = 0;
          const root = gfExp[s];
          for (let k = 0; k < blk.length; k++) syn = gfMul(syn, root) ^ blk[k];
          expect(syn).toBe(0);
        }
      }

      const dataBits: number[] = [];
      for (let b = 0; b < totalBlocks; b++) {
        const dLen = b < spec.g1 ? spec.d1 : spec.d2;
        for (let k = 0; k < dLen; k++) {
          for (let bit = 7; bit >= 0; bit--) dataBits.push((blocks[b][k] >>> bit) & 1);
        }
      }
      const readBits = (pos: number, len: number) => {
        let val = 0;
        for (let i = 0; i < len; i++) val = (val << 1) | dataBits[pos + i];
        return val;
      };
      expect(readBits(0, 4)).toBe(0b0100);
      const countBits = version >= 10 ? 16 : 8;
      const len = readBits(4, countBits);
      const out = new Uint8Array(len);
      for (let i = 0; i < len; i++) out[i] = readBits(4 + countBits + i * 8, 8);
      expect(new TextDecoder().decode(out)).toBe(input);
    };

    const payloads = [
      "482910",
      `https://potoo.app/room?roomId=${SAMPLE_ROOM_ID}`,
      `https://potoo-staging.vercel.app/room?roomId=${SAMPLE_ROOM_ID}&from=qr`,
      "Phô tô bút · Phòng chụp 4 người",
      `https://example.com/${"a".repeat(110)}`,
      `https://example.com/${"b".repeat(160)}`,
      `https://example.com/${"c".repeat(190)}`,
    ];
    for (const payload of payloads) {
      decodeAndVerify(payload);
    }
  });

  test("renders RoomQrCode SVG on fixed white surface with pure black ink and >=4-module quiet zone", () => {
    const html = renderToStaticMarkup(
      <RoomQrCode
        value="https://potoo.app/room?pin=482910"
        label="QR phòng 482 910"
        quietZone={1}
      />,
    );

    expect(html).toContain('data-slot="room-qr-frame"');
    expect(html).toContain(`data-quiet-zone="${MIN_QR_QUIET_ZONE}"`);
    expect(html).toContain("bg-qr-surface");
    expect(html).toContain("text-qr-ink");
    expect(html).toContain('data-slot="room-qr-surface"');
    expect(html).toContain("fill-qr-surface");
    expect(html).toContain('data-slot="room-qr-svg"');
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="QR phòng 482 910"');
    expect(html).toContain('fill="currentColor"');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});

describe("room helpers and permissions via can()", () => {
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
    expect(parseRoomJoinInput(`https://potoo.app/room/${SAMPLE_ROOM_ID}/lobby?mode=group`)).toEqual(
      {
        ok: true,
        payload: { kind: "roomId", roomId: SAMPLE_ROOM_ID },
      },
    );

    expect(isRoomUuid(SAMPLE_ROOM_ID)).toBe(true);
    expect(isRoomUuid("482910")).toBe(false);
    expect(parseRoomJoinInput("").ok).toBe(false);
    expect(parseRoomJoinInput("12345").ok).toBe(false);
    expect(parseRoomJoinInput("ABCxyz").ok).toBe(false);
  });

  test("builds invite URLs and room entry hrefs strictly by roomId UUID without PIN or role query", () => {
    expect(ROOM_MODE_SPECS).toHaveLength(3);
    expect(parseRoomMode("duo")).toBe("duo");
    expect(parseRoomMode("couple")).toBe("duo");
    expect(parseRoomMode("group")).toBe("group");
    expect(parseRoomMode("invalid", "solo")).toBe("solo");

    expect(
      buildRoomInviteUrl("https://potoo.app/", { roomId: SAMPLE_ROOM_ID, pin: "482910" }),
    ).toBe(`https://potoo.app/room?roomId=${SAMPLE_ROOM_ID}`);
    expect(buildRoomInviteUrl("https://potoo.app/", { pin: "482910" })).toBe(
      "https://potoo.app/room?pin=482910",
    );

    const enterHref = buildRoomEnterHref({
      roomId: SAMPLE_ROOM_ID,
      mode: "group",
      displayName: "Quân",
    });
    expect(enterHref).toBe(
      `/room/${SAMPLE_ROOM_ID}/lobby?mode=group&identity=Qu%C3%A2n&step=lobby`,
    );
    expect(enterHref).not.toContain("role=");
    expect(formatRoomPinDisplay("482910")).toBe("482 910");
  });

  test("delegates room lobby permissions to core/auth can()", () => {
    expect(resolveRoomLobbyPermissions({ userId: null })).toEqual({
      canCreateRoom: false,
      canJoinRoom: false,
    });
    expect(resolveRoomLobbyPermissions({ userId: "user-1" })).toEqual({
      canCreateRoom: true,
      canJoinRoom: true,
    });
    expect(resolveRoomLobbyPermissions({ userId: "user-1", isLocked: true })).toEqual({
      canCreateRoom: true,
      canJoinRoom: false,
    });
    expect(resolveRoomLobbyPermissions({ userId: "user-1", isKicked: true })).toEqual({
      canCreateRoom: true,
      canJoinRoom: false,
    });
  });
});

describe("real Gói 4 room API actions and HTTP status error handling", () => {
  test("createRoomAction calls POST /api/rooms and surfaces HTTP status errors without mock fallback", async () => {
    const okFetch = vi.fn<typeof fetch>(async () => {
      return new Response(JSON.stringify({ roomId: SAMPLE_ROOM_ID, pin: "048291" }), {
        status: 201,
        headers: { "content-type": "application/json" },
      });
    });

    const result = await createRoomAction({
      mode: "duo",
      displayName: "Quân",
      fetchImpl: okFetch,
    });

    expect(okFetch).toHaveBeenCalledWith(
      "/api/rooms",
      expect.objectContaining({
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      }),
    );
    expect(result).toEqual({
      ok: true,
      data: {
        roomId: SAMPLE_ROOM_ID,
        pin: "048291",
        mode: "duo",
        displayName: "Quân",
      },
    });

    for (const [status, expectedCode] of [
      [401, "UNAUTHORIZED"],
      [400, "INVALID_REQUEST"],
      [503, "SERVICE_UNAVAILABLE"],
    ] as const) {
      const errFetch = vi.fn<typeof fetch>(async () => new Response("{}", { status }));
      const failed = await createRoomAction({ mode: "group", fetchImpl: errFetch });
      expect(failed.ok).toBe(false);
      if (!failed.ok) {
        expect(failed.status).toBe(status);
        expect(failed.code).toBe(expectedCode);
      }
    }

    const networkErrFetch = vi.fn<typeof fetch>(async () => {
      throw new Error("Network down");
    });
    const networkFailed = await createRoomAction({ mode: "group", fetchImpl: networkErrFetch });
    expect(networkFailed.ok).toBe(false);
    if (!networkFailed.ok) {
      expect(networkFailed.status).toBe(503);
      expect(networkFailed.code).toBe("SERVICE_UNAVAILABLE");
    }
  });

  test("joinRoomAction calls POST /api/rooms/join and maps 401/403/404/409/503 without mock fallback", async () => {
    const okFetch = vi.fn<typeof fetch>(async () => {
      return new Response(JSON.stringify({ roomId: SAMPLE_ROOM_ID }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    const joined = await joinRoomAction("482 910", { fetchImpl: okFetch });
    expect(okFetch).toHaveBeenCalledWith(
      "/api/rooms/join",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ pin: "482910" }),
      }),
    );
    expect(joined).toEqual({
      ok: true,
      data: { roomId: SAMPLE_ROOM_ID, pin: "482910" },
    });

    for (const [status, expectedCode] of [
      [401, "UNAUTHORIZED"],
      [403, "FORBIDDEN"],
      [404, "NOT_FOUND"],
      [409, "CONFLICT"],
      [503, "SERVICE_UNAVAILABLE"],
    ] as const) {
      const errorFetch = vi.fn<typeof fetch>(async () => new Response("{}", { status }));
      const failed = await joinRoomAction("482910", { fetchImpl: errorFetch });
      expect(failed.ok).toBe(false);
      if (!failed.ok) {
        expect(failed.status).toBe(status);
        expect(failed.code).toBe(expectedCode);
      }
    }
  });

  test("host & lifecycle API actions call Gói 4 endpoints and map HTTP statuses", async () => {
    const tokenFetch = vi.fn<typeof fetch>(async () =>
      Response.json({ url: "ws://localhost:7880", token: "jwt", role: "host" }, { status: 200 }),
    );
    const tokenRes = await fetchLiveKitTokenAction(SAMPLE_ROOM_ID, { fetchImpl: tokenFetch });
    expect(tokenRes).toEqual({
      ok: true,
      data: { url: "ws://localhost:7880", token: "jwt", role: "host" },
    });

    const lockFetch = vi.fn<typeof fetch>(async () =>
      Response.json(
        { roomId: SAMPLE_ROOM_ID, status: "locked", frameId: null, settings: {} },
        { status: 200 },
      ),
    );
    const lockRes = await toggleRoomLockAction(SAMPLE_ROOM_ID, true, { fetchImpl: lockFetch });
    expect(lockFetch).toHaveBeenCalledWith(
      `/api/rooms/${SAMPLE_ROOM_ID}`,
      expect.objectContaining({ method: "PATCH", body: JSON.stringify({ locked: true }) }),
    );
    expect(lockRes.ok).toBe(true);

    const kickFetch = vi.fn<typeof fetch>(async () =>
      Response.json({ userId: SAMPLE_USER_ID, kicked: true }, { status: 200 }),
    );
    const kickRes = await kickParticipantAction(SAMPLE_ROOM_ID, SAMPLE_USER_ID, {
      fetchImpl: kickFetch,
    });
    expect(kickFetch).toHaveBeenCalledWith(
      `/api/rooms/${SAMPLE_ROOM_ID}/kick`,
      expect.objectContaining({ method: "POST", body: JSON.stringify({ userId: SAMPLE_USER_ID }) }),
    );
    expect(kickRes.ok).toBe(true);

    const hostFetch = vi.fn<typeof fetch>(async () =>
      Response.json({ hostId: SAMPLE_USER_ID }, { status: 200 }),
    );
    const hostRes = await transferHostAction(SAMPLE_ROOM_ID, SAMPLE_USER_ID, {
      fetchImpl: hostFetch,
    });
    expect(hostRes).toEqual({ ok: true, data: { hostId: SAMPLE_USER_ID } });

    const leaveFetch = vi.fn<typeof fetch>(async () =>
      Response.json({ left: true }, { status: 200 }),
    );
    expect(await leaveRoomAction(SAMPLE_ROOM_ID, { fetchImpl: leaveFetch })).toEqual({
      ok: true,
      data: { left: true },
    });

    const endFetch = vi.fn<typeof fetch>(async () =>
      Response.json({ roomId: SAMPLE_ROOM_ID, status: "ended" }, { status: 200 }),
    );
    expect(await endRoomAction(SAMPLE_ROOM_ID, { fetchImpl: endFetch })).toEqual({
      ok: true,
      data: { roomId: SAMPLE_ROOM_ID, status: "ended" },
    });

    const sessionFetch = vi.fn<typeof fetch>(async () =>
      Response.json({ sessionId: SAMPLE_SESSION_ID }, { status: 200 }),
    );
    expect(
      await selectShotSessionAction(SAMPLE_ROOM_ID, SAMPLE_SESSION_ID, { fetchImpl: sessionFetch }),
    ).toEqual({ ok: true, data: { sessionId: SAMPLE_SESSION_ID } });

    const forbiddenFetch = vi.fn<typeof fetch>(async () => new Response("{}", { status: 403 }));
    const deniedLock = await toggleRoomLockAction(SAMPLE_ROOM_ID, true, {
      fetchImpl: forbiddenFetch,
    });
    expect(deniedLock.ok).toBe(false);
    if (!deniedLock.ok) {
      expect(deniedLock.status).toBe(403);
      expect(deniedLock.code).toBe("FORBIDDEN");
    }

    const settingsFetch = vi.fn<typeof fetch>(async () =>
      Response.json(
        {
          roomId: SAMPLE_ROOM_ID,
          status: "open",
          frameId: null,
          settings: { framePresetId: "grid-2x2", readyResetNonce: 1 },
        },
        { status: 200 },
      ),
    );
    const settingsRes = await updateRoomSettingsAction(
      SAMPLE_ROOM_ID,
      { framePresetId: "grid-2x2", readyResetNonce: 1 },
      { fetchImpl: settingsFetch },
    );
    expect(settingsFetch).toHaveBeenCalledWith(
      `/api/rooms/${SAMPLE_ROOM_ID}`,
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ settings: { framePresetId: "grid-2x2", readyResetNonce: 1 } }),
      }),
    );
    expect(settingsRes.ok).toBe(true);

    const invalidSettingsRes = await updateRoomSettingsAction("not-a-uuid", {
      framePresetId: "duo-2",
    });
    expect(invalidSettingsRes.ok).toBe(false);
    if (!invalidSettingsRes.ok) {
      expect(invalidSettingsRes.status).toBe(400);
    }

    const endSessionFetch = vi.fn<typeof fetch>(async () =>
      Response.json(
        { sessionId: SAMPLE_SESSION_ID, endedAt: "2026-12-02T15:00:00.000Z" },
        { status: 200 },
      ),
    );
    const endSessionRes = await endSessionAction(SAMPLE_SESSION_ID, {
      fetchImpl: endSessionFetch,
    });
    expect(endSessionFetch).toHaveBeenCalledWith(
      `/api/sessions/${SAMPLE_SESSION_ID}/end`,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({}),
      }),
    );
    expect(endSessionRes).toEqual({
      ok: true,
      data: { sessionId: SAMPLE_SESSION_ID, endedAt: "2026-12-02T15:00:00.000Z" },
    });

    const invalidEndSessionRes = await endSessionAction("bad-session-id");
    expect(invalidEndSessionRes.ok).toBe(false);
    if (!invalidEndSessionRes.ok) {
      expect(invalidEndSessionRes.status).toBe(400);
    }
  });
});

describe("ArchiveLobbyHubView rendering (vertical 1-column hub: Create -> hoặc -> Join)", () => {
  test("renders vertical 1-column stack with Tạo phòng above, hoặc divider in center, Vào phòng sẵn below, and no session limit setting", () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <ArchiveLobbyHubView userId="user-1" />
      </ToastProvider>,
    );

    expect(ROOM_MAX_PARTICIPANTS).toBe(4);
    expect(ROOM_MAX_SESSIONS_OPTIONS.some((opt) => opt.value === null)).toBe(true);
    expect(html).toContain('data-slot="archive-lobby-hub"');
    expect(html).toContain('data-slot="room-hub-stack"');
    expect(html).toContain('data-slot="create-room-section"');
    expect(html).toContain('data-slot="room-hub-or-divider"');
    expect(html).toContain(">hoặc<");
    expect(html).toContain('data-slot="join-room-section"');
    expect(html).toContain('data-slot="room-capacity-badge"');
    expect(html).toContain("1–4 người");
    expect(html).toContain('data-slot="create-room-button"');
    expect(html).toContain('data-slot="join-room-button"');
    expect(html).toContain("Tạo phòng");
    expect(html).toContain("Vào phòng sẵn");

    // Strict vertical DOM ordering: Create card -> "hoặc" divider -> Join card.
    const createIdx = html.indexOf('data-slot="create-room-section"');
    const dividerIdx = html.indexOf('data-slot="room-hub-or-divider"');
    const joinIdx = html.indexOf('data-slot="join-room-section"');
    expect(createIdx).toBeGreaterThan(-1);
    expect(dividerIdx).toBeGreaterThan(createIdx);
    expect(joinIdx).toBeGreaterThan(dividerIdx);

    // Session limit setting and room sharing card must NOT appear on /room (moved to Config / Lobby).
    expect(html).not.toContain('data-slot="create-room-max-sessions"');
    expect(html).not.toContain('data-slot="created-room-card"');
    expect(html).not.toContain('data-slot="room-tab-solo"');
    expect(html).not.toContain('data-slot="room-tab-duo"');
    expect(html).not.toContain('data-slot="room-tab-group"');
    expect(html).toContain("min-h-11");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("builds room config entry href cleanly for host flow", () => {
    const configHref = buildRoomEnterHref({
      roomId: SAMPLE_ROOM_ID,
      displayName: "Quân",
      step: "config",
    });
    expect(configHref).toBe(`/room/${SAMPLE_ROOM_ID}/lobby?identity=Qu%C3%A2n&step=config`);
    expect(configHref).not.toContain("role=");
  });

  test("hides create and join action buttons when can() denies access (signed out)", () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <ArchiveLobbyHubView userId={null} currentPath="/room" />
      </ToastProvider>,
    );

    expect(html).not.toContain('data-slot="create-room-button"');
    expect(html).not.toContain('data-slot="join-room-button"');
    expect(html).toContain('data-slot="create-room-auth-gate"');
    expect(html).toContain('data-slot="join-room-permission-gate"');
    expect(html).toContain('href="/login?next=%2Froom"');
  });

  test("renders active room invite banner when entering via invite link", () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <ArchiveLobbyHubView
          userId="user-1"
          activeRoom={{
            roomId: SAMPLE_ROOM_ID,
            pin: "123456",
            displayName: "Quân",
          }}
        />
      </ToastProvider>,
    );

    expect(html).toContain('data-slot="active-room-banner"');
    expect(html).toContain('data-slot="active-room-join-button"');
    expect(html).toContain("123 456");
    expect(html).toContain("Vào phòng");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
