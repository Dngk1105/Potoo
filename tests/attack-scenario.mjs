// Attack scenario of report section 6.8: a stranger and a dishonest member go after the photos and the
// START_SHOT command of one room. Every attack has a control: a call that must succeed (or fail) the
// other way, so that a refusal cannot come from a broken request.
// Needs: npx supabase start, seed users, npm run livekit. Local only (local-app.mjs refuses the rest).
// Run: node tests/attack-scenario.mjs [result.json]
import { createClient } from "@supabase/supabase-js";
import { AccessToken } from "livekit-server-sdk";
import { createHash, randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { admin, api, deleteRooms, env, seed, signIn, startApp } from "./local-app.mjs";

const results = [];
const rooms = [];
let app;
let exitCode = 0;

/** `risk`: the attack is expected to work; it is a known limit, not a failure of the run. */
function record(id, attack, { expected, actual, control, risk = false }) {
  const pass = expected === actual && control.expected === control.actual;
  results.push({ id, attack, expected, actual, control, risk, pass });
  const verdict = risk ? "RISK" : "BLOCKED";
  console.log(
    `${pass ? verdict : "UNEXPECTED"} ${id} ${attack}: ${actual} (control ${control.actual})`,
  );
}

function need(condition, message, detail) {
  if (!condition) throw new Error(`Setup: ${message} ${JSON.stringify(detail)}`);
}

/** A Supabase client holding only what any browser has: the public key and the user's own token. */
const direct = (user) =>
  createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${user.access}` } },
  });

const rowCount = async (query) => {
  const { data, error } = await query;
  return error ? "refused" : `${data.length} rows`;
};

// A JPEG header is enough: the bucket checks the declared type.
const jpeg = () =>
  new Blob([Buffer.from("ffd8ffe000104a46494600ffd9", "hex")], { type: "image/jpeg" });

const wrongPin = (pin, step) => String((Number(pin) + step) % 1_000_000).padStart(6, "0");

/** One slot per person, one round. Same shape as createDraft in modules/strip/logic/doc.ts. */
const draftFor = (members) => ({
  version: 1,
  mode: "per-person",
  decor: [],
  slots: members.map((user, index) => ({
    index,
    layers: [{ id: `l${index}`, filter: "warm", shot: { userId: user.id, round: 1 } }],
  })),
});

async function twoSlotFrame() {
  const { data } = await admin
    .from("assets")
    .select("id,manifest")
    .eq("kind", "frame")
    .eq("visibility", "public")
    .is("deleted_at", null);
  return data?.find((asset) => asset.manifest?.slots?.length === 2)?.id;
}

async function enterRoom({ call, an, binh, duy, roomId, pin }) {
  const base = `/api/rooms/${roomId}`;
  const guesses = [];
  for (let step = 1; step <= 11; step++)
    guesses.push((await call(duy, "POST", "/api/rooms/join", { pin: wrongPin(pin, step) })).status);
  const binhAsks = await call(binh, "POST", "/api/rooms/join", { pin });
  need(
    guesses.slice(0, 10).every((status) => status === 404),
    "first ten guesses",
    guesses,
  );
  record("A1", "Duy guesses the PIN, 11th try", {
    expected: 429,
    actual: guesses[10],
    control: { who: "Binh, right PIN", expected: 202, actual: binhAsks.status },
  });

  const duyAsks = await call(duy, "POST", "/api/rooms/join", { roomId });
  need(duyAsks.status === 202, "Duy waits for approval", duyAsks);
  const selfAdmit = await call(duy, "POST", `${base}/requests`, { userId: duy.id, admit: true });
  const admit = await call(an, "POST", `${base}/requests`, { userId: binh.id, admit: true });
  record("A2", "Duy has the link and admits himself", {
    expected: 403,
    actual: selfAdmit.status,
    control: { who: "An admits Binh", expected: 200, actual: admit.status },
  });

  const duyToken = await call(duy, "POST", `${base}/livekit-token`, {});
  const binhToken = await call(binh, "POST", `${base}/livekit-token`, {});
  record("A3", "Duy, still waiting, asks for a video token", {
    expected: 403,
    actual: duyToken.status,
    control: { who: "Binh, admitted", expected: 200, actual: binhToken.status },
  });
}

async function startSession({ call, an, binh, roomId }) {
  const base = `/api/rooms/${roomId}`;
  const frameId = await twoSlotFrame();
  need(frameId, "public frame with two slots", null);
  const booth = await call(an, "PATCH", base, { frameId, mode: "per-person" });
  need(booth.status === 200, "frame", booth);
  const drafted = await call(an, "PATCH", base, { stripDraft: draftFor([an, binh]) });
  need(drafted.status === 200, "draft", drafted);
  const room = await admin.from("rooms").select("booth_version").eq("id", roomId).single();
  const start = { boothVersion: room.data.booth_version, memberIds: [an.id, binh.id] };

  const binhStarts = await call(binh, "POST", `${base}/sessions`, start);
  const anStarts = await call(an, "POST", `${base}/sessions`, start);
  record("B1", "Binh starts a session", {
    expected: 403,
    actual: binhStarts.status,
    control: { who: "An (host)", expected: 201, actual: anStarts.status },
  });
  return anStarts.json.sessionId;
}

async function hijackShot({ call, an, binh, roomId, sessionId }) {
  const base = `/api/rooms/${roomId}`;
  await direct(binh).from("rooms").update({ host_id: binh.id }).eq("id", roomId);
  const host = await admin.from("rooms").select("host_id").eq("id", roomId).single();
  record("B2", "Binh writes himself in as host, straight to the database", {
    expected: "host unchanged",
    actual: host.data.host_id === an.id ? "host unchanged" : "host changed",
    control: {
      who: "Binh reads the same room",
      expected: "1 rows",
      actual: await rowCount(direct(binh).from("rooms").select("id").eq("id", roomId)),
    },
  });

  const shot = { sessionId, requestId: randomUUID(), round: 1, delayMs: 0 };
  const binhShoots = await call(binh, "POST", `${base}/start-shot`, shot);
  const anShoots = await call(an, "POST", `${base}/start-shot`, shot);
  record("B3", "Binh issues START_SHOT", {
    expected: 403,
    actual: binhShoots.status,
    control: { who: "An (host)", expected: 200, actual: anShoots.status },
  });

  const { envelope } = anShoots.json;
  const parts = envelope.split(".");
  const middle = Math.floor(parts[2].length / 2);
  const swapped = parts[2][middle] === "A" ? "B" : "A";
  parts[2] = parts[2].slice(0, middle) + swapped + parts[2].slice(middle + 1);
  const verify = async (token) => {
    const body = { envelope: token, claimRequestId: randomUUID() };
    return (await call(binh, "POST", `${base}/start-shot/verify`, body)).status;
  };
  const tampered = await verify(parts.join("."));
  const genuine = await verify(envelope);
  record("B4", "Binh changes one character of a signed command", {
    expected: 400,
    actual: tampered,
    control: { who: "Same command, untouched", expected: 200, actual: genuine },
  });
  record("B5", "Binh replays a command already used", {
    expected: 409,
    actual: await verify(envelope),
    control: { who: "First use", expected: 200, actual: genuine },
  });
}

const shotPath = (sessionId, user) => `sessions/${sessionId}/1-1/${user.id}.jpg`;

async function takeStrip({ call, an, binh, duy, sessionId }) {
  const upload = async (user, path) => {
    const { error } = await direct(user).storage.from("media").upload(path, jpeg());
    return error ? "refused" : "stored";
  };
  const forged = await upload(duy, shotPath(sessionId, binh));
  record("C1", "Duy uploads a photo in Binh's place", {
    expected: "refused",
    actual: forged,
    control: {
      who: "Binh, own photo",
      expected: "stored",
      actual: await upload(binh, shotPath(sessionId, binh)),
    },
  });
  need((await upload(an, shotPath(sessionId, an))) === "stored", "An uploads", null);
  for (const user of [an, binh]) {
    const body = { round: 1, attempt: 1 };
    const saved = await call(user, "POST", `/api/sessions/${sessionId}/shots`, body);
    need(saved.status === 201, "shot", saved);
  }
  const strip = await admin.from("strips").select("id").eq("session_id", sessionId).single();
  need(strip.data, "strip of the session", strip.error);
  return strip.data.id;
}

async function stealPhotos({ call, binh, duy, roomId, sessionId, stripId }) {
  const list = `/api/strips?roomId=${roomId}&stripId=${stripId}&size=full`;
  const duyLists = await call(duy, "GET", list);
  const binhLists = await call(binh, "GET", list);
  record("C2", "Duy swaps in the ids of the room and the strip", {
    expected: 403,
    actual: duyLists.status,
    control: { who: "Binh, in the strip", expected: 200, actual: binhLists.status },
  });

  const rows = (user) =>
    rowCount(direct(user).from("shots").select("id,storage_path").eq("session_id", sessionId));
  record("C3", "Duy skips the API and queries the shots table", {
    expected: "0 rows",
    actual: await rows(duy),
    control: { who: "Binh", expected: "2 rows", actual: await rows(binh) },
  });

  const download = async (user) => {
    const path = shotPath(sessionId, binh);
    const { error } = await direct(user).storage.from("media").download(path);
    return error ? "refused" : "downloaded";
  };
  record("C4", "Duy knows the file path and downloads it", {
    expected: "refused",
    actual: await download(duy),
    control: { who: "Binh", expected: "downloaded", actual: await download(binh) },
  });

  const save = async (user) =>
    (await call(user, "POST", `/api/strips/${stripId}/save`, {})).status < 300;
  record("C5", "Duy saves the strip as his own", {
    expected: "refused",
    actual: (await save(duy)) ? "saved" : "refused",
    control: {
      who: "Binh",
      expected: "saved",
      actual: (await save(binh)) ? "saved" : "refused",
    },
  });
  return Object.values(binhLists.json.strips[0].shotUrls)[0];
}

async function leakLink(signedUrl) {
  const url = new URL(signedUrl);
  const payload = url.searchParams.get("token").split(".")[1];
  const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  const other = new URL(url);
  other.pathname = other.pathname.replace(/[0-9a-f-]{36}\.jpg$/, `${randomUUID()}.jpg`);
  record("D1", "Binh passes on a signed link, opened with no account", {
    expected: 200,
    actual: (await fetch(url)).status,
    risk: true,
    control: {
      who: "Same token on another file",
      expected: "refused",
      actual: (await fetch(other)).ok ? "opened" : "refused",
    },
  });
  results.at(-1).linkSeconds = claims.exp - claims.iat;
}

/** The body LiveKit posts, signed the way LiveKit does: a JWT carrying the body's SHA-256. */
async function sendWebhook(base, roomId, secret) {
  const body = JSON.stringify({
    event: "room_finished",
    room: { name: roomId },
    id: "EV_attack",
    createdAt: Math.floor(Date.now() / 1000),
  });
  const signer = new AccessToken(env.LIVEKIT_API_KEY, secret);
  signer.sha256 = createHash("sha256").update(body).digest("base64");
  const authorization = await signer.toJwt();
  const headers = { "content-type": "application/webhook+json", authorization };
  return (await fetch(`${base}/api/livekit/webhook`, { method: "POST", headers, body })).status;
}

async function fakeSources({ base, an, call, roomId }) {
  const post = async (origin) => {
    const headers = { "content-type": "application/json", origin };
    return (await fetch(`${base}/api/rooms`, { method: "POST", headers, body: "{}" })).status;
  };
  // Next.js calls itself localhost, whatever address the request came in on.
  const own = base.replace("127.0.0.1", "localhost");
  record("E1", "Another site sends a write request", {
    expected: 403,
    actual: await post("https://evil.example"),
    control: { who: "Our own origin, not signed in", expected: 401, actual: await post(own) },
  });

  const forged = await sendWebhook(base, roomId, "not-the-real-secret-not-the-real-secret");
  const stillOpen = await call(an, "POST", `/api/rooms/${roomId}/livekit-token`, {});
  need(stillOpen.status === 200, "room survives the forged webhook", stillOpen);
  record("E2", "Forged LiveKit webhook closes the room", {
    expected: 401,
    actual: forged,
    control: {
      who: "Signed with the real key",
      expected: 200,
      actual: await sendWebhook(base, roomId, env.LIVEKIT_API_SECRET),
    },
  });
}

async function cleanUp() {
  if (!rooms.length) return true;
  const { data } = await admin.from("sessions").select("id").in("room_id", rooms);
  const ids = (data ?? []).map(({ id }) => id);
  const files = ids.flatMap((id) => [seed.an, seed.binh].map((user) => shotPath(id, user)));
  if (files.length) await admin.storage.from("media").remove(files);
  // Strips outlive their room: first Binh's saved copy, then the strip it came from.
  const shared = await admin.from("strips").select("id").in("session_id", ids);
  const stripIds = (shared.data ?? []).map(({ id }) => id);
  if (stripIds.length) {
    await admin.from("strips").delete().in("source_strip_id", stripIds);
    await admin.from("strips").delete().in("id", stripIds);
  }
  return deleteRooms(rooms);
}

try {
  const [an, binh, duy] = await Promise.all([seed.an, seed.binh, seed.duy].map(signIn));
  // Wrong PINs of a run less than a minute ago still count.
  await admin.from("k405_pin_failures").delete().eq("user_id", duy.id);
  app = await startApp();
  const call = api(app.base);
  const created = await call(an, "POST", "/api/rooms", {});
  need(created.status === 201, "room", created);
  const { roomId, pin } = created.json;
  rooms.push(roomId);
  const scene = { base: app.base, call, an, binh, duy, roomId, pin };

  await enterRoom(scene);
  const sessionId = await startSession(scene);
  await hijackShot({ ...scene, sessionId });
  const stripId = await takeStrip({ ...scene, sessionId });
  await leakLink(await stealPhotos({ ...scene, sessionId, stripId }));
  await fakeSources(scene);

  const failed = results.filter((row) => !row.pass).length;
  const risks = results.filter((row) => row.risk && row.pass).length;
  if (failed) exitCode = 1;
  console.log(
    `${results.length} attacks: ${results.length - risks - failed} blocked, ${risks} known risk, ${failed} unexpected`,
  );
  if (process.argv[2]) {
    const report = { ranAt: new Date().toISOString(), results };
    writeFileSync(process.argv[2], JSON.stringify(report, null, 2));
  }
} catch (error) {
  exitCode = 1;
  console.error(error instanceof Error ? error.message : "Scenario failed");
} finally {
  await app?.stop();
  if (!(await cleanUp())) exitCode = 1;
}
process.exit(exitCode);
