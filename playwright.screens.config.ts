import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// `npm run screens`: before/after screenshots for a UI change, not a test suite.
// Pictures go to SCREENS_OUT (default: the system temp folder) and are never committed.
export default defineConfig({
  ...base,
  testDir: "./scripts/screens",
  projects: [
    { name: "mobile", use: { ...base.use, viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: "desktop", use: { ...base.use, viewport: { width: 1440, height: 900 } } },
  ],
});
