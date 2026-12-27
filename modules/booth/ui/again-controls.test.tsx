import * as React from "react";
import { describe, expect, test, vi } from "vitest";
import { renderWithIntl, tr } from "@/core/i18n/test-utils";
import { createDraft } from "@/modules/strip";

const mocks = vi.hoisted(() => ({ room: null as unknown }));

vi.mock("@/modules/room", async () => {
  const actual = await vi.importActual<typeof import("@/modules/room")>("@/modules/room");
  return { ...actual, useRoom: () => mocks.room };
});

import { AgainControls } from "./again-controls";

const frame6 = {
  version: 1 as const,
  width: 600,
  height: 1800,
  overlay: "",
  slots: Array.from({ length: 6 }, () => ({ x: 0, y: 0, width: 200, height: 300, radius: 0 })),
};

function makeRoom(overrides: Record<string, unknown> = {}) {
  return {
    status: "connected",
    devices: { camera: "on", mic: "on" },
    userId: "a",
    isHost: true,
    online: new Set(["a", "b"]),
    presence: {
      a: { place: "booth", readyVersion: null },
      b: { place: "booth", readyVersion: null },
    },
    info: {
      id: "room-1",
      hostId: "a",
      boothVersion: 1,
      mode: "per-person" as const,
      finishedSessions: 1,
      settings: { maxSessions: null },
      session: null,
      stripDraft: createDraft(frame6, ["a", "b"], "per-person"),
      members: [
        { userId: "a", name: "An" },
        { userId: "b", name: "Binh" },
      ],
    },
    connection: { setAgain: vi.fn(), roomChanged: vi.fn(async () => {}) },
    ...overrides,
  };
}

describe("AgainControls rendering", () => {
  test("no Chụp lại with the camera off or the call lost, and it says why (G15)", () => {
    mocks.room = makeRoom({ devices: { camera: "off", mic: "on" } });
    const htmlOff = renderWithIntl(<AgainControls onLeave={vi.fn()} />);
    expect(htmlOff).toContain(tr("booth.againControls.cameraOnButton"));

    mocks.room = makeRoom({ status: "lost" });
    const htmlLost = renderWithIntl(<AgainControls onLeave={vi.fn()} />);
    expect(htmlLost).toContain('disabled=""');
  });

  test("shows 'Chờ host bắt đầu' when everyone is ready and host is in lobby (G14)", () => {
    mocks.room = makeRoom({
      userId: "b",
      isHost: false,
      presence: {
        a: { place: "lobby", readyVersion: 1 },
        b: { place: "booth", readyVersion: 1 },
      },
    });
    const html = renderWithIntl(<AgainControls onLeave={vi.fn()} />);
    // Kept as a literal: this text is hardcoded in modules/booth/logic/again.ts, not in core/i18n/messages.
    expect(html).toContain("Chờ host bắt đầu");
  });
});
