import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { ToastProvider } from "@/core/ui";
import { normalizeRoomFlowStep, resolveAuthoritativeFlowStep } from "@/modules/room";
import RoomLobbyPage from "./page";

// Next.js supplies the server-only marker. Vitest runs these tests in Node.
vi.mock("server-only", () => ({}));

describe("app/room/[id]/lobby/page.tsx", () => {
  test("renders Suspense shell cleanly with semantic tokens and zero hardcoded hex colors", () => {
    const element = RoomLobbyPage({
      params: Promise.resolve({ id: "12345678-1234-4234-8234-123456789abc" }),
      searchParams: Promise.resolve({ mode: "group", step: "config" }),
    });
    const html = renderToStaticMarkup(<ToastProvider>{element}</ToastProvider>);

    expect(html).toContain('data-slot="room-lobby-skeleton"');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("normalizes legacy and one-way flow steps safely for route query parameters", () => {
    expect(normalizeRoomFlowStep("config")).toBe("config");
    expect(normalizeRoomFlowStep("lobby")).toBe("lobby");
    expect(normalizeRoomFlowStep("capture")).toBe("capture");
    expect(normalizeRoomFlowStep("result")).toBe("result");
    expect(normalizeRoomFlowStep("frame")).toBe("config");
    expect(normalizeRoomFlowStep("download")).toBe("result");

    // Stale ?step=lobby or ?step=config on reload must never regress past synced flowStep.
    expect(
      resolveAuthoritativeFlowStep({
        role: "host",
        syncedFlowStep: "capture",
        configLocked: true,
        requestedStep: "config",
      }),
    ).toBe("capture");
    expect(
      resolveAuthoritativeFlowStep({
        role: "member",
        syncedFlowStep: "capture",
        configLocked: true,
        requestedStep: "lobby",
      }),
    ).toBe("capture");
    expect(
      resolveAuthoritativeFlowStep({
        role: "member",
        syncedFlowStep: "config",
        configLocked: false,
        requestedStep: "config",
      }),
    ).toBe("lobby");
  });
});
