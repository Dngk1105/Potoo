// K4-08: sign in -> create room -> token from the route -> join LiveKit, with the real adapter
// factories (createRealAdapterFactories) running in two headless Edge browsers.
// Needs: npx supabase start, npm run db:reset (seed users), npm run livekit.
// Run: node tests/login-room-livekit-local.mjs
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import ts from "typescript";
import { RoomServiceClient } from "livekit-server-sdk";
import {
  api,
  check,
  deleteRooms,
  env,
  passedCount,
  root,
  seed,
  signIn,
  startApp,
} from "./local-app.mjs";

const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
if (!fs.existsSync(edge)) throw new Error("Microsoft Edge was not found");
if (!env.LIVEKIT_API_KEY || !env.LIVEKIT_API_SECRET)
  throw new Error("Missing LiveKit configuration");
const liveKitHttp = "http://127.0.0.1:7880";

const compile = (file) =>
  ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
  }).outputText;
const modules = {
  "/realtime.js": compile("core/adapters/real/realtime.ts").replace(
    '"./room-packet"',
    '"./room-packet.js"',
  ),
  "/room-packet.js": compile("core/adapters/real/room-packet.ts"),
  "/start-shot-http.js": compile("core/adapters/real/start-shot-http.ts"),
  "/media-source.js": compile("core/adapters/real/media-source.ts"),
  "/factories.js": compile("core/adapters/real/factories.ts")
    .replace('"./media-source"', '"./media-source.js"')
    .replace('"./realtime"', '"./realtime.js"')
    .replace('"./start-shot-http"', '"./start-shot-http.js"'),
  "/livekit-shim.js": "export const {Room,RoomEvent}=window.LivekitClient;",
  "/test.js": `
import {createRealAdapterFactories} from '/factories.js';
const role = new URL(location.href).searchParams.get('role');
const post = (p, body) => fetch(p, {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify(body)});
const wait = async (predicate, message) => { const end=Date.now()+30000; while(Date.now()<end){ if(await predicate()) return; await new Promise(r=>setTimeout(r,100)); } throw Error(message); };
async function main(){
  const fixture = await (await fetch('/fixture?role='+role)).json();
  const authed = (input, init={}) => { const headers=new Headers(init.headers); headers.set('Authorization','Bearer '+fixture.access); return fetch(input,{...init,headers}); };
  const {room} = createRealAdapterFactories(authed).realRealtime();
  await room.join({roomId: fixture.room});
  await wait(() => room.participants().length === 2, 'participants');
  const seen = room.participants().map(p => ({identity: p.identity, role: p.attributes?.role ?? p.role}));
  await post('/result', {role, ok:true, seen});
  await wait(async () => (await (await fetch('/state')).json()).release, 'release');
  await room.leave();
  await post('/left', {role});
}
main().catch(e => post('/result', {role, ok:false, message: String(e && e.message || e)}));
`,
};
const umd = fs.readFileSync(
  path.join(root, "node_modules/livekit-client/dist/livekit-client.umd.js"),
);

const rooms = [];
const browsers = [];
const profiles = [];
let app;
let harness;
let exitCode = 0;
try {
  // 1. Sign in with Supabase Auth (seed users).
  const host = await signIn(seed.an);
  const member = await signIn(seed.binh);
  check("An and Binh sign in with email and password", Boolean(host.access && member.access));
  app = await startApp();
  const call = api(app.base);

  // 2. Create the room and join by PIN through the routes.
  const created = await call(host, "POST", "/api/rooms", {});
  check("POST /api/rooms returns 201", created.status === 201);
  const roomId = created.json.roomId;
  rooms.push(roomId);
  const joined = await call(member, "POST", "/api/rooms/join", { pin: created.json.pin });
  check("Binh joins by PIN", joined.status === 200 && joined.json.roomId === roomId);

  // 3. Browsers get tokens from the route through createRealAdapterFactories and join LiveKit.
  const results = new Map();
  const left = new Set();
  let release = false;
  let settle;
  const finished = new Promise((resolve, reject) => (settle = { resolve, reject }));
  const readBody = (req) =>
    new Promise((resolve) => {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => resolve(body ? JSON.parse(body) : {}));
    });
  harness = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const role = url.searchParams.get("role");
    const js = (text) => {
      res.writeHead(200, { "content-type": "text/javascript" });
      res.end(text);
    };
    if (url.pathname === "/livekit.js") return js(umd);
    if (modules[url.pathname]) return js(modules[url.pathname]);
    if (url.pathname === "/fixture" && (role === "host" || role === "member")) {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(
        JSON.stringify({ room: roomId, access: (role === "host" ? host : member).access }),
      );
    }
    if (url.pathname === "/state") return res.end(JSON.stringify({ release }));
    if (url.pathname === "/result" && req.method === "POST") {
      const value = await readBody(req);
      res.end("ok");
      if (!value.ok) return settle.reject(new Error(`Browser ${value.role}: ${value.message}`));
      results.set(value.role, value.seen);
      if (results.size === 2) settle.resolve();
      return;
    }
    if (url.pathname === "/left" && req.method === "POST") {
      left.add((await readBody(req)).role);
      return res.end("ok");
    }
    if (url.pathname === `/api/rooms/${roomId}/livekit-token`) {
      // Same-origin proxy to the app, as in production.
      const upstream = await fetch(`${app.base}${url.pathname}`, {
        method: "POST",
        headers: {
          authorization: req.headers.authorization ?? "",
          "content-type": req.headers["content-type"] ?? "",
        },
        body: JSON.stringify(await readBody(req)),
      });
      res.writeHead(upstream.status, { "content-type": "application/json" });
      return res.end(Buffer.from(await upstream.arrayBuffer()));
    }
    res.writeHead(200, { "content-type": "text/html" });
    res.end(
      '<!doctype html><script src="/livekit.js"></script><script type="importmap">{"imports":{"livekit-client":"/livekit-shim.js"}}</script><script type="module" src="/test.js"></script>',
    );
  });
  await new Promise((resolve) => harness.listen(0, "127.0.0.1", resolve));
  for (const role of ["host", "member"]) {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), `potoo-k408-${role}-`));
    profiles.push(profile);
    browsers.push(
      spawn(
        edge,
        [
          "--headless=new",
          "--disable-gpu",
          "--no-first-run",
          `--user-data-dir=${profile}`,
          `http://127.0.0.1:${harness.address().port}/?role=${role}`,
        ],
        { stdio: "ignore" },
      ),
    );
  }
  let timer;
  await Promise.race([
    finished,
    new Promise((_, reject) => (timer = setTimeout(() => reject(new Error("Timed out")), 90000))),
  ]).finally(() => clearTimeout(timer));

  const roleOf = (seen, id) => seen.find((p) => p.identity === id)?.role;
  for (const [role, seen] of results) {
    check(`${role} browser sees both participants`, seen.length === 2, JSON.stringify(seen));
    check(
      `${role} browser sees An as host and Binh as member`,
      roleOf(seen, host.id) === "host" && roleOf(seen, member.id) === "member",
      JSON.stringify(seen),
    );
  }

  // 4. LiveKit server agrees with the DB.
  const service = new RoomServiceClient(liveKitHttp, env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET);
  const listed = await service.listParticipants(roomId);
  check(
    "LiveKit server lists both identities with role attributes",
    listed.length === 2 &&
      listed.find((p) => p.identity === host.id)?.attributes.role === "host" &&
      listed.find((p) => p.identity === member.id)?.attributes.role === "member",
  );

  release = true;
  const end = Date.now() + 15000;
  while (left.size < 2 && Date.now() < end) await new Promise((r) => setTimeout(r, 100));
  check("Both browsers leave the room", left.size === 2);
  console.log(`PASS: ${passedCount()} checks, sign-in -> room -> token route -> LiveKit local`);
} catch (error) {
  exitCode = 1;
  console.error(error instanceof Error ? error.message : "Test failed");
} finally {
  await Promise.all(
    browsers.map(
      (browser) =>
        new Promise((resolve) => {
          if (browser.exitCode !== null || browser.signalCode !== null) return resolve();
          browser.once("exit", resolve);
          browser.kill();
        }),
    ),
  );
  if (harness) await new Promise((resolve) => harness.close(resolve));
  await app?.stop();
  for (const profile of profiles) {
    try {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    } catch {
      console.error("Could not remove a test browser profile");
    }
  }
  if (!(await deleteRooms(rooms))) exitCode = 1;
  else if (rooms.length) console.log(`Cleanup: deleted ${rooms.length} test room(s)`);
}
process.exit(exitCode);
