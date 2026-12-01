// Starts local Supabase, LiveKit, and Next.js in one terminal, and stops them cleanly on Ctrl+C.
// Usage: npm run dev:all | npm run infra:stop
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const LIVEKIT_CONTAINER = "potoo-livekit";
const NEXT_STOP_TIMEOUT_MS = 5000;

function getNpmInvocation(script) {
  if (process.env.npm_execpath) {
    return {
      command: process.execPath,
      args: [process.env.npm_execpath, "run", script],
      shell: false,
    };
  }
  return {
    command: process.platform === "win32" ? "npm.cmd" : "npm",
    args: ["run", script],
    shell: process.platform === "win32",
  };
}

function runNpmSync(script) {
  const { command, args, shell } = getNpmInvocation(script);
  return spawnSync(command, args, { stdio: "inherit", shell });
}

function ensureDockerRunning() {
  const check = spawnSync("docker", ["info"], { stdio: "ignore" });
  if (check.status !== 0) {
    console.error("[dev:all] Docker is not running. Start Docker Desktop and try again.");
    process.exit(1);
  }
}

function getLivekitState() {
  const inspect = spawnSync("docker", ["inspect", "-f", "{{.State.Running}}", LIVEKIT_CONTAINER], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  if (inspect.status !== 0) return "missing";
  return inspect.stdout.trim() === "true" ? "running" : "stopped";
}

function startLivekit() {
  const state = getLivekitState();
  if (state === "running") {
    console.log(`[dev:all] ${LIVEKIT_CONTAINER} is already running.`);
    return;
  }
  if (state === "stopped") {
    spawnSync("docker", ["rm", LIVEKIT_CONTAINER], { stdio: "ignore" });
  }
  console.log("[dev:all] Starting LiveKit...");
  const res = runNpmSync("livekit");
  if (res.status !== 0) {
    throw new Error(`npm run livekit failed with exit code ${res.status ?? 1}`);
  }
}

function stopLivekit() {
  const state = getLivekitState();
  if (state === "running") {
    console.log("[dev:all] Stopping LiveKit...");
    runNpmSync("livekit:stop");
  } else if (state === "stopped") {
    spawnSync("docker", ["rm", LIVEKIT_CONTAINER], { stdio: "ignore" });
  }
}

function startSupabase() {
  console.log("[dev:all] Starting Supabase...");
  const res = runNpmSync("db:start");
  if (res.status !== 0) {
    throw new Error(`npm run db:start failed with exit code ${res.status ?? 1}`);
  }
}

function stopSupabase() {
  console.log("[dev:all] Stopping Supabase...");
  const res = runNpmSync("db:stop");
  if (res.status !== 0) {
    console.error(`[dev:all] npm run db:stop exited with code ${res.status ?? 1}`);
  }
}

function stopInfra() {
  stopLivekit();
  stopSupabase();
}

if (process.argv.includes("--stop")) {
  ensureDockerRunning();
  stopInfra();
  process.exit(0);
}

ensureDockerRunning();

try {
  startSupabase();
  startLivekit();
} catch (err) {
  console.error(`[dev:all] ${err instanceof Error ? err.message : String(err)}`);
  stopInfra();
  process.exit(1);
}

console.log("[dev:all] Starting Next.js (Ctrl+C to stop web, LiveKit, and Supabase)...");
const nextBin = require.resolve("next/dist/bin/next");
const nextChild = spawn(process.execPath, [nextBin, "dev"], {
  stdio: "inherit",
});

let shuttingDown = false;
let cleanupDone = false;

function finishCleanup(exitCode) {
  if (!cleanupDone) {
    cleanupDone = true;
    stopInfra();
  }
  process.exit(exitCode);
}

function handleSignal(signal) {
  if (shuttingDown) {
    console.log("[dev:all] Still stopping LiveKit and Supabase, please wait...");
    return;
  }
  shuttingDown = true;
  console.log(`\n[dev:all] Received ${signal}, shutting down...`);

  if (nextChild.exitCode !== null || nextChild.signalCode !== null) {
    finishCleanup(0);
    return;
  }

  // On Windows, Ctrl+C is already delivered to console children; avoid killing immediately
  // unless Next.js does not exit within the grace period.
  if (process.platform !== "win32") {
    nextChild.kill(signal);
  }

  const timer = setTimeout(() => {
    if (nextChild.exitCode === null && nextChild.signalCode === null) {
      nextChild.kill("SIGKILL");
    }
  }, NEXT_STOP_TIMEOUT_MS);

  nextChild.once("exit", () => {
    clearTimeout(timer);
    finishCleanup(0);
  });
}

process.on("SIGINT", () => handleSignal("SIGINT"));
process.on("SIGTERM", () => handleSignal("SIGTERM"));
if (process.platform === "win32") {
  process.on("SIGBREAK", () => handleSignal("SIGBREAK"));
}

nextChild.once("exit", (code) => {
  if (!shuttingDown) {
    shuttingDown = true;
    finishCleanup(code ?? 0);
  }
});
