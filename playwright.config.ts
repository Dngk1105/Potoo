import { defineConfig } from "@playwright/test";

// Needs: Docker running, `npm run dev:all` (Supabase, LiveKit, Next.js), seeded users.
// Uses the Edge/Chrome already installed on the machine, so no browser download.
export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  // Each worker signs in as its own hidden copy of the sample accounts (e2e/helpers.ts),
  // at most 8 of them: the four accounts and seven hidden copies in supabase/seed.sql.
  fullyParallel: true,
  workers: Math.min(8, Number(process.env.E2E_WORKERS ?? 4)),
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    // `npm run dev:phone` signs its own certificate.
    ignoreHTTPSErrors: Boolean(process.env.E2E_BASE_URL),
    channel: process.env.E2E_CHANNEL ?? "msedge",
    launchOptions: {
      args: [
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
        // A .mjpeg or .y4m film in place of the green test picture, to try things that need a face.
        ...(process.env.E2E_CAMERA
          ? [`--use-file-for-fake-video-capture=${process.env.E2E_CAMERA}`]
          : []),
        // On some Windows machines the separate capture service crashes and the fake camera is gone.
        "--enable-features=RunVideoCaptureServiceInBrowserProcess",
      ],
    },
    permissions: ["camera", "microphone"],
    trace: "retain-on-failure",
  },
});
