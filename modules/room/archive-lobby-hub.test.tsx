import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ToastProvider } from "@/core/ui";
import {
  ArchiveLobbyHubView,
  ROOM_MODE_SPECS,
  RoomQrCode,
  buildRoomEnterHref,
  buildRoomInviteUrl,
  createRoomAction,
  encodeQrMatrix,
  formatRoomPinDisplay,
  joinRoomAction,
  parseRoomJoinInput,
  parseRoomMode,
  qrMatrixToSvgPath,
  resetMockRoomsForTest,
  resolveRoomLobbyPermissions,
} from "./index";

beforeEach(() => {
  resetMockRoomsForTest();
});

describe("QR code generator", () => {
  test("encodes invite URL into a valid QR matrix with finder, timing, and dark module", () => {
    const url = "https://potoo.app/room?pin=482910";
    const matrix = encodeQrMatrix(url);

    expect(matrix.version).toBeGreaterThanOrEqual(2);
    expect(matrix.size).toBe(matrix.version * 4 + 17);
    expect(matrix.modules).toHaveLength(matrix.size);

    // Top-left 7x7 finder corners and 3x3 center.
    expect(matrix.modules[0][0]).toBe(true);
    expect(matrix.modules[0][6]).toBe(true);
    expect(matrix.modules[6][0]).toBe(true);
    expect(matrix.modules[3][3]).toBe(true);
    expect(matrix.modules[1][1]).toBe(false);

    // Top-right and bottom-left finder centers.
    expect(matrix.modules[3][matrix.size - 4]).toBe(true);
    expect(matrix.modules[matrix.size - 4][3]).toBe(true);

    // Fixed dark module at (4*version + 9, 8) === (size - 8, 8).
    expect(matrix.modules[matrix.size - 8][8]).toBe(true);

    // Timing pattern alternates on row 6 and column 6.
    expect(matrix.modules[6][8]).toBe(true);
    expect(matrix.modules[6][9]).toBe(false);
    expect(matrix.modules[8][6]).toBe(true);
    expect(matrix.modules[9][6]).toBe(false);

    const path = qrMatrixToSvgPath(matrix, 4);
    expect(path.startsWith("M")).toBe(true);
    expect(path.length).toBeGreaterThan(100);
  });

  test("renders RoomQrCode SVG using semantic tokens without hardcoded hex colors", () => {
    const html = renderToStaticMarkup(
      <RoomQrCode value="https://potoo.app/room?pin=482910" label="QR phòng 482 910" />,
    );

    expect(html).toContain('data-slot="room-qr-frame"');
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

    const roomId = "12345678-1234-4234-8234-123456789abc";
    expect(parseRoomJoinInput(roomId)).toEqual({
      ok: true,
      payload: { kind: "roomId", roomId },
    });
    expect(parseRoomJoinInput("https://potoo.app/room?pin=012345")).toEqual({
      ok: true,
      payload: { kind: "pin", pin: "012345" },
    });
    expect(parseRoomJoinInput(`/room?roomId=${roomId}`)).toEqual({
      ok: true,
      payload: { kind: "roomId", roomId },
    });

    expect(parseRoomJoinInput("").ok).toBe(false);
    expect(parseRoomJoinInput("12345").ok).toBe(false);
    expect(parseRoomJoinInput("ABCxyz").ok).toBe(false);
  });

  test("builds invite URLs, room entry links, mode parsing, and PIN display formatting", () => {
    expect(ROOM_MODE_SPECS).toHaveLength(3);
    expect(parseRoomMode("duo")).toBe("duo");
    expect(parseRoomMode("couple")).toBe("duo");
    expect(parseRoomMode("group")).toBe("group");
    expect(parseRoomMode("invalid", "solo")).toBe("solo");

    expect(buildRoomInviteUrl("https://potoo.app/", { pin: "482910" })).toBe(
      "https://potoo.app/room?pin=482910",
    );
    expect(
      buildRoomEnterHref({
        roomId: "room-1",
        pin: "482910",
        mode: "group",
        role: "host",
        displayName: "Quân",
      }),
    ).toBe("/room/482910/lobby?mode=group&role=host&identity=Qu%C3%A2n&step=frame");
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

describe("room API actions and offline mock fallback", () => {
  test("createRoomAction calls POST /api/rooms with strict empty JSON body", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => {
      return new Response(JSON.stringify({ roomId: "room-uuid-1", pin: "048291" }), {
        status: 201,
        headers: { "content-type": "application/json" },
      });
    });

    const result = await createRoomAction({
      mode: "duo",
      displayName: "Quân",
      fetchImpl: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledWith("/api/rooms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    expect(result).toEqual({
      ok: true,
      data: {
        roomId: "room-uuid-1",
        pin: "048291",
        mode: "duo",
        displayName: "Quân",
        source: "api",
      },
    });
  });

  test("createRoomAction falls back to mock offline when allowed, and surfaces error when disabled", async () => {
    const failingFetch = vi.fn<typeof fetch>(async () => {
      throw new Error("Network down");
    });

    const strictResult = await createRoomAction({
      mode: "group",
      allowMockFallback: false,
      fetchImpl: failingFetch,
    });
    expect(strictResult.ok).toBe(false);
    if (!strictResult.ok) {
      expect(strictResult.code).toBe("SERVICE_UNAVAILABLE");
    }

    const mockResult = await createRoomAction({
      mode: "group",
      displayName: "Hội bạn",
      allowMockFallback: true,
      fetchImpl: failingFetch,
    });
    expect(mockResult.ok).toBe(true);
    if (mockResult.ok) {
      expect(mockResult.data.source).toBe("mock");
      expect(mockResult.data.pin).toMatch(/^\d{6}$/);
      expect(mockResult.data.displayName).toBe("Hội bạn");
    }
  });

  test("joinRoomAction sends PIN/UUID to POST /api/rooms/join, maps domain errors, and supports mock fallback", async () => {
    const okFetch = vi.fn<typeof fetch>(async () => {
      return new Response(JSON.stringify({ roomId: "room-uuid-2" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    const joined = await joinRoomAction("482 910", { fetchImpl: okFetch });
    expect(okFetch).toHaveBeenCalledWith("/api/rooms/join", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pin: "482910" }),
    });
    expect(joined).toEqual({
      ok: true,
      data: { roomId: "room-uuid-2", pin: "482910", source: "api" },
    });

    for (const [status, expectedCode] of [
      [403, "FORBIDDEN"],
      [404, "NOT_FOUND"],
      [409, "CONFLICT"],
    ] as const) {
      const errorFetch = vi.fn<typeof fetch>(async () => new Response("{}", { status }));
      const failed = await joinRoomAction("482910", {
        allowMockFallback: true,
        fetchImpl: errorFetch,
      });
      expect(failed.ok).toBe(false);
      if (!failed.ok) {
        expect(failed.code).toBe(expectedCode);
      }
    }

    // Offline mock round-trip: create mock room then join using its generated PIN.
    const createdMock = await createRoomAction({ mode: "duo", forceMock: true });
    expect(createdMock.ok).toBe(true);
    if (createdMock.ok) {
      const joinedMock = await joinRoomAction(createdMock.data.pin, { forceMock: true });
      expect(joinedMock).toEqual({
        ok: true,
        data: {
          roomId: createdMock.data.roomId,
          pin: createdMock.data.pin,
          source: "mock",
        },
      });
    }
  });
});

describe("ArchiveLobbyHubView rendering", () => {
  test("renders minimal monochrome header, 3 mode tabs, solo CTA, and join form when permitted", () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <ArchiveLobbyHubView userId="user-1" defaultMode="solo" />
      </ToastProvider>,
    );

    expect(html).toContain('data-slot="archive-lobby-hub"');
    expect(html).toContain("Phô tô bút");
    expect(html).toContain("Chụp đơn");
    expect(html).toContain("Chụp đôi");
    expect(html).toContain("Chụp nhóm");
    expect(html).toContain("Vào phòng chụp ngay");
    expect(html).toContain("hoặc vào phòng có sẵn");
    expect(html).toContain("Mã phòng");
    expect(html).toContain('data-slot="join-room-button-solo"');
    expect(html).not.toContain("font-hand");
    expect(html).not.toContain("paper-ruled");
    expect(html).not.toContain("✦");
    expect(html).not.toContain("♡");
    expect(html).not.toContain("✿");
    expect(html).not.toContain('data-slot="scrapbook-decor-left"');
    expect(html).not.toContain('data-slot="scrapbook-decor-right"');
    expect(html).toContain("min-h-11");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("renders duo tab with name input, create button, and created room card (Copy + QR)", () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <ArchiveLobbyHubView
          userId="user-1"
          defaultMode="duo"
          origin="https://potoo.app"
          initialCreatedRoom={{
            roomId: "room-duo-1",
            pin: "482910",
            mode: "duo",
            displayName: "Quân",
            source: "api",
          }}
        />
      </ToastProvider>,
    );

    expect(html).toContain("Nhập tên");
    expect(html).toContain("Tạo phòng");
    expect(html).toContain('data-slot="created-room-card-duo"');
    expect(html).toContain("482 910");
    expect(html).toContain('data-slot="copy-room-code-button"');
    expect(html).toContain('data-slot="open-qr-dialog-button"');
    expect(html).toContain("https://potoo.app/room?pin=482910");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("renders group tab with 8-person capacity caption", () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <ArchiveLobbyHubView userId="user-1" defaultMode="group" />
      </ToastProvider>,
    );

    expect(html).toContain("Tạo phòng tối đa 8 người");
    expect(html).toContain('data-slot="group-capacity-note"');
    expect(html).toContain('data-slot="create-room-button-group"');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("hides create and join action buttons when can() denies access (signed out)", () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <ArchiveLobbyHubView userId={null} defaultMode="solo" currentPath="/room" />
      </ToastProvider>,
    );

    expect(html).not.toContain('data-slot="solo-enter-button"');
    expect(html).not.toContain('data-slot="join-room-button-solo"');
    expect(html).toContain('data-slot="create-room-auth-gate"');
    expect(html).toContain('data-slot="join-room-permission-gate"');
    expect(html).toContain('href="/login?next=%2Froom"');
  });

  test("renders StepBar and active room banner when entering a room", () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <ArchiveLobbyHubView
          userId="user-1"
          activeRoom={{
            roomId: "room-solo-1",
            pin: "123456",
            mode: "solo",
            displayName: "Quân",
          }}
        />
      </ToastProvider>,
    );

    expect(html).toContain('data-slot="active-room-banner"');
    expect(html).toContain('data-slot="step-bar"');
    expect(html).toContain("Chọn khung ảnh");
    expect(html).toContain("123 456");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
