// Runs Playwright against a production build of this checkout, on port 3000: LiveKit's webhook
// (`npm run livekit`) points there, so tests about leaving a room fail on any other port.
//
//   npm run e2e:local                       the specs that matter for what you changed
//   npm run e2e:local -- e2e/lobby.spec.ts  those specs
//   npm run e2e:local -- --all              every spec
//   --since <ref>   what changed since a commit, branch or tag; the default is the working tree
//   --no-build      use the build that is there
//   --reuse         use the server that already answers on port 3000 (yours, on this branch)
//
// It needs Docker, Supabase and LiveKit, and says so when they are not there. It never starts Docker.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const PORT = 3000;
const BASE = `http://localhost:${PORT}`;
const SOURCES = ["app", "core", "modules", "server", "public", "package.json", "next.config.ts"];
const SMOKE = ["e2e/entry.spec.ts", "e2e/lobby.spec.ts", "e2e/booth.spec.ts"];

/** First match decides which specs cover a changed file. */
const COVERS = [
  [/^e2e\/(helpers|page-health)\.ts$/, "all"],
  [/^e2e\/.+\.spec\.ts$/, "self"],
  [/^modules\/booth\//, ["booth", "turns", "phone", "shared", "late-joiner"]],
  [/^modules\/lobby\//, ["lobby", "turns", "shared", "theme", "frame-upload", "phone"]],
  [/^modules\/(room|effects)\//, ["entry", "call", "leave", "lobby", "look", "room-queue"]],
  [/^modules\/(gallery|studio|strip)\//, ["studio", "booth", "phone", "states"]],
  [/^modules\/(group-slot)\//, ["shared", "worker"]],
  [/^modules\/theme\//, ["theme", "frame-upload", "shared"]],
  [/^(app\/api|server|supabase)\//, ["entry", "lobby", "booth", "leave", "room-queue"]],
  [/^(core\/ui|app\/)/, ["entry", "lobby", "booth", "call", "phone", "states"]],
];

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const valueOf = (name) => argv[argv.indexOf(name) + 1];

function sh(command, args, options = {}) {
  return spawnSync(command, args, {
    encoding: "utf8",
    shell: process.platform === "win32",
    ...options,
  });
}

async function answers(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
    return response.status < 500;
  } catch {
    return false;
  }
}

function stop(message) {
  console.error(`[e2e:local] ${message}`);
  process.exit(1);
}

async function waitFor(url, seconds) {
  for (let i = 0; i < seconds; i++) {
    if (await answers(url)) return true;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
}

async function ensureServices() {
  if (sh("docker", ["info"], { stdio: "ignore" }).status !== 0)
    stop("Docker is not running. Start Docker Desktop, wait for it, then run this again.");
  if (!(await answers("http://127.0.0.1:54321/auth/v1/health")))
    stop("Supabase does not answer on 54321. Run `npm run db:start`.");
  if (await answers("http://localhost:7880")) return;
  console.log("[e2e:local] Starting LiveKit...");
  // A container of an earlier run may be left over, stopped.
  sh("docker", ["rm", "-f", "potoo-livekit"], { stdio: "ignore" });
  sh("npm", ["run", "livekit"], { stdio: "inherit" });
  if (!(await waitFor("http://localhost:7880", 30))) stop("LiveKit did not come up.");
}

/** Who holds the port, as text; empty when nobody does. */
function holderOfPort() {
  if (process.platform !== "win32")
    return sh("lsof", ["-i", `:${PORT}`, "-sTCP:LISTEN", "-t"]).stdout.trim();
  const script = `Get-NetTCPConnection -LocalPort ${PORT} -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty OwningProcess | ForEach-Object { (Get-CimInstance Win32_Process -Filter "ProcessId=$_").CommandLine }`;
  return sh("powershell", ["-NoProfile", "-Command", script]).stdout.trim();
}

function newestMtime(entry) {
  if (!existsSync(entry)) return 0;
  const info = statSync(entry);
  if (!info.isDirectory()) return info.mtimeMs;
  return Math.max(0, ...readdirSync(entry).map((name) => newestMtime(path.join(entry, name))));
}

function needsBuild() {
  const marker = ".next/BUILD_ID";
  if (!existsSync(marker)) return true;
  return Math.max(...SOURCES.map(newestMtime)) > statSync(marker).mtimeMs;
}

function build() {
  if (flag("--no-build") || !needsBuild()) return console.log("[e2e:local] Build is current.");
  console.log("[e2e:local] Building (with the sample sign-in)...");
  const env = { ...process.env, NEXT_PUBLIC_SAMPLE_LOGIN: "1" };
  const result = sh("npx", ["next", "build"], { stdio: "inherit", env });
  if (result.status !== 0) stop("The build failed.");
}

function changedFiles() {
  const since = valueOf("--since");
  const names = since
    ? sh("git", ["diff", "--name-only", since])
    : sh("git", ["diff", "--name-only", "HEAD"]);
  const added = sh("git", ["ls-files", "-o", "--exclude-standard"]);
  return `${names.stdout}\n${added.stdout}`.split("\n").filter(Boolean);
}

function specsFor(files) {
  const found = new Set();
  for (const file of files) {
    const rule = COVERS.find(([pattern]) => pattern.test(file));
    if (!rule) continue;
    if (rule[1] === "all") return "all";
    if (rule[1] === "self") found.add(file);
    else for (const name of rule[1]) found.add(`e2e/${name}.spec.ts`);
  }
  return found.size > 0 ? [...found] : SMOKE;
}

function chooseSpecs() {
  if (flag("--all")) return [];
  const given = argv.filter((one) => one.endsWith(".spec.ts"));
  if (given.length > 0) return given;
  const chosen = specsFor(changedFiles());
  return chosen === "all" ? [] : chosen.filter((spec) => existsSync(spec));
}

function startServer() {
  const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
  return spawn(process.execPath, [next, "start", "-p", String(PORT)], { stdio: "ignore" });
}

function killTree(child) {
  if (process.platform === "win32")
    sh("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  else child.kill();
}

async function main() {
  await ensureServices();
  const holder = holderOfPort();
  if (holder && !flag("--reuse"))
    stop(`Port ${PORT} is taken by: ${holder}\nStop it, or use --reuse if it is this branch.`);
  build();
  const specs = chooseSpecs();
  console.log(`[e2e:local] ${specs.length > 0 ? specs.join(" ") : "every spec"}`);
  const server = holder ? null : startServer();
  try {
    if (!(await waitFor(`${BASE}/login`, 60))) stop("The server did not come up.");
    const run = sh("npx", ["playwright", "test", ...specs, "--reporter=line"], {
      stdio: "inherit",
      env: { ...process.env, E2E_BASE_URL: BASE },
    });
    process.exitCode = run.status ?? 1;
  } finally {
    if (server) killTree(server);
  }
}

await main();
