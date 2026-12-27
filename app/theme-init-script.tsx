"use client";

import { THEME_INIT_SCRIPT } from "@/core/ui";

/**
 * Sets the theme before the first paint. A client component because THEME_INIT_SCRIPT comes from a
 * client module: read in the server layout, it makes the <script> itself wait for that module's
 * chunk inside <head>, and React then loses its place in the page and fails to hydrate (error 418).
 */
export function ThemeInitScript() {
  return <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />;
}
