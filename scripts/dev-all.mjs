// Starts local Supabase, LiveKit, and Next.js in one terminal, and stops them cleanly on Ctrl+C.
// Usage: npm run dev:all | npm run dev:phone (also for phones on the same Wi-Fi) | npm run infra:stop
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import "./copy-vision.mjs";
import {
  findLanAddress,
  GATEWAY_PORT,
  prepareCertificate,
  printInstructions,
  startGateway,
} from "./phone-gateway.mjs";

const require = createRequire(import.meta.url);
const LIVEKIT_CONTAINER = "potoo-livekit";
const NEXT_STOP_TIMEOUT_MS = 5000;
const FOR_PHONE = process.argv.includes("--phone");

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

const docker = (args, options) => spawnSync("docker", args, options);

function ensureDockerRunning() {
  const check = docker(["info"], { stdio: "ignore" });
  if (check.status !== 0) {
    console.error("[dev:all] Docker is not running. Start Docker Desktop and try again.");
    process.exit(1);
  }
}

function inspectLivekit(format) {
  const inspect = docker(["inspect", "-f", format, LIVEKIT_CONTAINER], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  return inspect.status === 0 ? inspect.stdout.trim() : null;
}

function getLivekitState() {
  const running = inspectLivekit("{{.State.Running}}");
  if (running === null) return "missing";
  return running === "true" ? "running" : "stopped";
}

/** `address` is where browsers send their pictures; a phone cannot reach 127.0.0.1. */
function startLivekit(address) {
  const state = getLivekitState();
  if (state === "running") {
    if (inspectLivekit("{{json .Config.Cmd}}").includes(`"${address}"`)) {
      console.log(`[dev:all] ${LIVEKIT_CONTAINER} is already running.`);
      return;
    }
    docker(["rm", "-f", LIVEKIT_CONTAINER], { stdio: "ignore" });
  }
  if (state === "stopped") {
    docker(["rm", LIVEKIT_CONTAINER], { stdio: "ignore" });
  }
  console.log("[dev:all] Starting LiveKit...");
  const { livekit } = require("../package.json").scripts;
  const command = livekit.replace("--node-ip 127.0.0.1", `--node-ip ${address}`);
  const res = spawnSync(command, { stdio: "inherit", shell: true });
  if (res.status !== 0) {
    throw new Error(`Starting LiveKit failed with exit code ${res.status ?? 1}`);
  }
}

function stopLivekit() {
  const state = getLivekitState();
  if (state === "running") {
    console.log("[dev:all] Stopping LiveKit...");
    runNpmSync("livekit:stop");
  } else if (state === "stopped") {
    docker(["rm", LIVEKIT_CONTAINER], { stdio: "ignore" });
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

/** Everything a browser connects to, at the one address phones can reach. */
async function openForPhones(address) {
  const certificate = prepareCertificate(address);
  await startGateway(certificate);
  return {
    NEXT_PUBLIC_SUPABASE_URL: `https://${address}:${GATEWAY_PORT}`,
    NEXT_PUBLIC_LIVEKIT_URL: `wss://${address}:${GATEWAY_PORT}`,
    NEXT_PUBLIC_SAMPLE_LOGIN: "1",
    // The Next.js server calls the same addresses.
    NODE_EXTRA_CA_CERTS: certificate.ca,
  };
}

let phoneAddress = null;
let phoneEnv = {};
try {
  if (FOR_PHONE) {
    phoneAddress = findLanAddress();
    phoneEnv = await openForPhones(phoneAddress);
  }
  startSupabase();
  startLivekit(phoneAddress ?? "127.0.0.1");
} catch (err) {
  console.error(`[dev:all] ${err instanceof Error ? err.message : String(err)}`);
  stopInfra();
  process.exit(1);
}

console.log("[dev:all] Starting Next.js (Ctrl+C to stop web, LiveKit, and Supabase)...");
const nextBin = require.resolve("next/dist/bin/next");
if (FOR_PHONE) {
  // A phone is too slow for the development version.
  const built = spawnSync(process.execPath, [nextBin, "build"], {
    stdio: "inherit",
    env: { ...process.env, ...phoneEnv },
  });
  if (built.status !== 0) {
    stopInfra();
    process.exit(1);
  }
}
const nextChild = spawn(process.execPath, [nextBin, FOR_PHONE ? "start" : "dev"], {
  stdio: "inherit",
  env: { ...process.env, ...phoneEnv },
});
if (phoneAddress) printInstructions(phoneAddress);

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
