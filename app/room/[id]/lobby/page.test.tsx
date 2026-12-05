import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { ToastProvider } from "@/core/ui";
import RoomLobbyPage from "./page";

// Next.js supplies the server-only marker. Vitest runs these tests in Node.
vi.mock("server-only", () => ({}));

describe("app/room/[id]/lobby/page.tsx", () => {
  test("renders Suspense shell cleanly with semantic tokens and zero hardcoded hex colors", () => {
    const element = RoomLobbyPage({
      params: Promise.resolve({ id: "12345678-1234-4234-8234-123456789abc" }),
      searchParams: Promise.resolve({ mode: "group", step: "frame" }),
    });
    const html = renderToStaticMarkup(<ToastProvider>{element}</ToastProvider>);

    expect(html).toContain('data-slot="room-lobby-skeleton"');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
