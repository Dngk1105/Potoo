"use client";

import type * as React from "react";
import { useRoom } from "@/modules/room";
import { ThemeProvider } from "@/modules/theme";

/** The room's pages in the colors of the theme the host chose. */
export function RoomTheme({ children }: { children: React.ReactNode }) {
  return <ThemeProvider themeId={useRoom().info.themeId}>{children}</ThemeProvider>;
}
