import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { ToastProvider } from "@/core/ui";
import RoomLobbyPage from "./page";

describe("app/room/[id]/lobby/page.tsx", () => {
  test("renders Suspense shell cleanly with semantic tokens and zero hardcoded hex colors", () => {
    const element = RoomLobbyPage({
      params: Promise.resolve({ id: "ABCxyz" }),
      searchParams: Promise.resolve({ mode: "group", role: "host", step: "frame" }),
    });
    const html = renderToStaticMarkup(<ToastProvider>{element}</ToastProvider>);

    expect(html).toContain('data-slot="room-lobby-skeleton"');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
