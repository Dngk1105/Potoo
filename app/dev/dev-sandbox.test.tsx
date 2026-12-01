import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createMockRealtime } from "@/core/adapters";
import { can } from "@/core/auth";
import { ThemeProvider, ToastProvider } from "@/core/ui";

const mockNotFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
);
const mockConnection = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock("next/navigation", () => ({
  notFound: mockNotFound,
  usePathname: () => "/dev/ui",
}));

vi.mock("next/server", () => ({
  connection: mockConnection,
}));

import DevLayout from "./layout";
import DevIndexPage from "./page";
import DevModulePage from "./[module]/page";
import { CanvasSandbox } from "./_components/canvas-sandbox";
import { FilterSandbox } from "./_components/filter-sandbox";
import { RoomSandbox } from "./_components/room-sandbox";
import { UiSandbox } from "./_components/ui-sandbox";
import { assertDevSandboxEnabled, isDevSandboxEnabled } from "./_lib/dev-guard";
import { DEV_MODULE_CATALOG, isDevModuleId } from "./_lib/dev-modules";
import {
  getDevRoomHostIdentity,
  resetDevRoomHostMemory,
  setDevRoomHostIdentity,
  subscribeDevRoomHost,
} from "./_lib/room-sandbox-store";

const activePeers: ReturnType<typeof createMockRealtime>[] = [];

afterEach(async () => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  resetDevRoomHostMemory();
  await Promise.all(activePeers.splice(0).map(({ room }) => room.leave()));
});

describe("dev sandbox environment guard", () => {
  test("hides /dev/* strictly on Vercel production regardless of other flags", () => {
    expect(isDevSandboxEnabled({ NODE_ENV: "production", VERCEL_ENV: "production" })).toBe(false);
    expect(
      isDevSandboxEnabled({
        NODE_ENV: "development",
        VERCEL_ENV: "production",
        ALLOW_DEV_SANDBOX: "1",
      }),
    ).toBe(false);

    expect(() =>
      assertDevSandboxEnabled({ NODE_ENV: "production", VERCEL_ENV: "production" }),
    ).toThrow("NEXT_NOT_FOUND");
    expect(mockNotFound).toHaveBeenCalledOnce();
  });

  test("allows /dev/* on localhost development, test, and Vercel preview", () => {
    expect(isDevSandboxEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(isDevSandboxEnabled({ NODE_ENV: "test" })).toBe(true);
    expect(isDevSandboxEnabled({ NODE_ENV: "production", VERCEL_ENV: "preview" })).toBe(true);
    expect(isDevSandboxEnabled({ NODE_ENV: "production", VERCEL_ENV: "development" })).toBe(true);
    expect(() =>
      assertDevSandboxEnabled({ NODE_ENV: "production", VERCEL_ENV: "preview" }),
    ).not.toThrow();
    expect(mockNotFound).not.toHaveBeenCalled();
  });

  test("hides /dev/* under non-Vercel production unless ALLOW_DEV_SANDBOX=1 is set", () => {
    expect(isDevSandboxEnabled({ NODE_ENV: "production" })).toBe(false);
    expect(isDevSandboxEnabled({ NODE_ENV: "production", ALLOW_DEV_SANDBOX: "1" })).toBe(true);
  });

  test("DevLayout invokes notFound() when VERCEL_ENV is production", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NODE_ENV", "production");

    await expect(
      DevLayout({ children: <div>sandbox</div>, params: Promise.resolve({}) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mockConnection).toHaveBeenCalledOnce();
    expect(mockNotFound).toHaveBeenCalledOnce();
  });

  test("DevLayout renders children on preview environment", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("NODE_ENV", "production");

    const element = await DevLayout({
      children: <div data-slot="probe-child">ok</div>,
      params: Promise.resolve({}),
    });
    const html = renderToStaticMarkup(<ThemeProvider>{element}</ThemeProvider>);
    expect(html).toContain('data-slot="dev-sandbox-nav"');
    expect(html).toContain('data-slot="probe-child"');
    expect(mockNotFound).not.toHaveBeenCalled();
  });
});

describe("dev module routing and index page", () => {
  test("validates supported module ids and rejects unknown routes via notFound()", async () => {
    expect(DEV_MODULE_CATALOG.map((item) => item.id)).toEqual(["ui", "room", "canvas", "filter"]);
    expect(isDevModuleId("ui")).toBe(true);
    expect(isDevModuleId("room")).toBe(true);
    expect(isDevModuleId("canvas")).toBe(true);
    expect(isDevModuleId("filter")).toBe(true);
    expect(isDevModuleId("unknown")).toBe(false);

    await expect(
      DevModulePage({
        params: Promise.resolve({ module: "unknown" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mockNotFound).toHaveBeenCalledOnce();
  });

  test("renders /dev index page with links to all 4 sandboxes and no hardcoded hex colors", () => {
    const html = renderToStaticMarkup(<DevIndexPage />);
    expect(html).toContain('data-slot="dev-index-page"');
    expect(html).toContain('href="/dev/ui"');
    expect(html).toContain('href="/dev/room"');
    expect(html).toContain('href="/dev/canvas"');
    expect(html).toContain('href="/dev/filter"');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});

describe("mock room sandbox BroadcastChannel synchronization", () => {
  test("syncs participants, READY, START_SHOT, and SHOT_UPLOADED between 2 peers", async () => {
    const roomId = `sandbox-${crypto.randomUUID()}`;
    setDevRoomHostIdentity(roomId, "host-1");

    const host = createMockRealtime({
      identity: "host-1",
      getHostIdentity: getDevRoomHostIdentity,
      onRoomStateChanged: subscribeDevRoomHost,
    });
    const member = createMockRealtime({
      identity: "member-2",
      getHostIdentity: getDevRoomHostIdentity,
      onRoomStateChanged: subscribeDevRoomHost,
    });
    activePeers.push(host, member);

    const hostReceivedReady = vi.fn();
    const hostReceivedUploaded = vi.fn();
    const memberReceivedStart = vi.fn();

    host.bus.on("READY", hostReceivedReady);
    host.bus.on("SHOT_UPLOADED", hostReceivedUploaded);
    member.bus.on("START_SHOT", memberReceivedStart);

    await host.room.join({ roomId });
    await member.room.join({ roomId });

    await vi.waitFor(() => {
      expect(host.room.participants()).toHaveLength(2);
      expect(member.room.participants()).toHaveLength(2);
    });

    // Host permission matches core/auth can() gate.
    const currentHost = getDevRoomHostIdentity(roomId);
    expect(can({ action: "manage-room", userId: "host-1", hostId: currentHost })).toBe(true);
    expect(can({ action: "manage-room", userId: "member-2", hostId: currentHost })).toBe(false);

    await member.bus.send({ type: "READY", payload: { ready: true } });
    await host.bus.send({
      type: "START_SHOT",
      payload: { sessionId: `session-${roomId}`, requestId: "req-1", round: 1, delayMs: 3000 },
    });
    await member.bus.send({ type: "SHOT_UPLOADED", payload: { round: 1 } });

    await vi.waitFor(() => {
      expect(hostReceivedReady).toHaveBeenCalledWith(
        { ready: true },
        { identity: "member-2", role: "member" },
      );
      expect(memberReceivedStart).toHaveBeenCalledWith(
        { sessionId: `session-${roomId}`, requestId: "req-1", round: 1, delayMs: 3000 },
        { identity: "host-1", role: "host" },
      );
      expect(hostReceivedUploaded).toHaveBeenCalledWith(
        { round: 1 },
        { identity: "member-2", role: "member" },
      );
    });
  });
});

describe("sandbox component rendering and design system compliance", () => {
  test("renders /dev/ui with all core/ui primitives and zero hardcoded hex colors", () => {
    const html = renderToStaticMarkup(
      <ThemeProvider>
        <ToastProvider>
          <UiSandbox />
        </ToastProvider>
      </ThemeProvider>,
    );

    expect(html).toContain('data-slot="dev-ui-sandbox"');
    expect(html).toContain('data-variant="pill"');
    expect(html).toContain('data-variant="photoFrame"');
    expect(html).toContain('data-slot="ui-open-dialog"');
    expect(html).toContain('data-slot="ui-open-dropdown"');
    expect(html).toContain('data-slot="ui-toast-default"');
    expect(html).toContain('data-slot="ui-toast-accent"');
    expect(html).toContain('data-slot="ui-toast-destructive"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('data-slot="folder-tabs"');
    expect(html).toContain('data-slot="step-bar"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('data-slot="empty-state"');
    expect(html).toContain('data-slot="offline-banner"');
    expect(html).toContain('data-slot="camera-permission-guide"');
    expect(html).toContain('data-slot="ui-camera-reason-denied"');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("renders /dev/room with mock realtime and media controls and zero hardcoded hex colors", () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <RoomSandbox />
      </ToastProvider>,
    );

    expect(html).toContain('data-slot="dev-room-sandbox"');
    expect(html).toContain('id="dev-room-id"');
    expect(html).toContain('value="demo-room"');
    expect(html).toContain('data-slot="room-join-button"');
    expect(html).toContain('data-slot="room-ready-button"');
    expect(html).toContain('data-slot="room-start-shot-button"');
    expect(html).toContain('data-slot="room-camera-toggle"');
    expect(html).toContain("Bật cam giả");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("renders /dev/canvas and /dev/filter placeholders cleanly with zero hardcoded hex colors", () => {
    const canvasHtml = renderToStaticMarkup(<CanvasSandbox />);
    expect(canvasHtml).toContain('data-slot="dev-canvas-sandbox"');
    expect(canvasHtml).toContain("Strip dọc 4 shot");
    expect(canvasHtml).toContain('data-variant="photoFrame"');
    expect(canvasHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    const filterHtml = renderToStaticMarkup(
      <ToastProvider>
        <FilterSandbox />
      </ToastProvider>,
    );
    expect(filterHtml).toContain('data-slot="dev-filter-sandbox"');
    expect(filterHtml).toContain("Ice Editorial");
    expect(filterHtml).toContain("EffectParams Snapshot");
    expect(filterHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
