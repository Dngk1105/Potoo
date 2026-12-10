import { defineConfig } from "@playwright/test";

// Needs: Docker running, `npm run dev:all` (Supabase, LiveKit, Next.js), seeded users.
// Uses the Edge/Chrome already installed on the machine, so no browser download.
export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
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
