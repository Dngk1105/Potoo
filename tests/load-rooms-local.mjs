// Load test of the API: N rooms of 4 people go from an empty room to a finished strip, over and over,
// all rooms at once. Prints p50 and p95 of every step. No video: nobody connects to LiveKit.
// The countdown is 0 and nobody pauses, so one room here is busier than a room of real people.
// Needs: npx supabase start, npm run livekit, npx next build. Local only (local-app.mjs refuses the rest).
// Run: node tests/load-rooms-local.mjs [--rooms 1,5,10,20] [--seconds 10] [--kb 200]
import { createClient } from "@supabase/supabase-js";
import { randomBytes, randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { admin, api, env, SEED_PASSWORD, signIn, startApp } from "./local-app.mjs";

const PEOPLE = 4;
const ROUNDS = 2;
const FRAME_8_SLOTS = "f4a30000-0000-4000-8000-000000000005";
// Under this many samples the p95 is just the slowest one or two.
const ENOUGH_SAMPLES = 20;
const BATCH = 50;

const { values } = parseArgs({
  options: {
    rooms: { type: "string", default: "1,5,10,20" },
    seconds: { type: "string", default: "10" },
    kb: { type: "string", default: "200" },
  },
});

function wholeNumber(text, name, max) {
  const value = Number(text);
  if (!Number.isInteger(value) || value < 1 || value > max)
    throw new Error(`--${name} takes whole numbers from 1 to ${max}, got "${text}"`);
  return value;
}

const levels = values.rooms.split(",").map((text) => wholeNumber(text, "rooms", 100));
const seconds = wholeNumber(values.seconds, "seconds", 600);
// Storage checks the declared type, not the picture, so a header and random bytes will do.
const photo = new Blob(
  [
    Buffer.from("ffd8ffe000104a464946", "hex"),
    randomBytes(wholeNumber(values.kb, "kb", 5000) * 1024),
  ],
  { type: "image/jpeg" },
);

const users = [];
const roomIds = [];
const files = [];

/** Runs `work` on every item, a few at a time: setup and cleanup must not be a load test too. */
async function inBatches(items, size, work) {
  const results = [];
  for (let i = 0; i < items.length; i += size)
    results.push(...(await Promise.all(items.slice(i, i + size).map(work))));
  return results;
}

async function createUser() {
  const email = `load-${randomUUID()}@potoo.test`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: SEED_PASSWORD,
    email_confirm: true,
  });
  if (error) throw new Error(`Could not create a user: ${error.message}`);
  const user = { id: data.user.id, email };
  users.push(user);
  const signedIn = await signIn(user);
  const client = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${signedIn.access}` } },
    },
  );
  return { ...signedIn, media: client.storage.from("media") };
}

/** Times and errors of one level, by step. */
class Recorder {
  steps = new Map();
  errors = new Map();
  sessions = [];

  async time(step, work) {
    const started = performance.now();
    const failure = await work().catch((error) => error.cause?.code ?? error.message);
    const elapsed = performance.now() - started;
    if (!this.steps.has(step)) this.steps.set(step, []);
    if (!failure) return this.steps.get(step).push(elapsed);
    const key = `${step}: ${failure}`;
    this.errors.set(key, (this.errors.get(key) ?? 0) + 1);
    throw new StepFailed(key);
  }
}

class StepFailed extends Error {}

/** One API call that must answer `status`; resolves to the body. */
async function step(recorder, call, name, status, ...request) {
  let answer;
  await recorder.time(name, async () => {
    answer = await call(...request);
    return answer.status === status ? null : `${answer.status} ${answer.json?.error?.code ?? ""}`;
  });
  return answer.json;
}

/** Everyone in the room at once, as in the app. Waits for all of them, also when one fails. */
async function everyone(people, work) {
  const results = await Promise.allSettled(people.map(work));
  const failed = results.find(({ status }) => status === "rejected");
  if (failed) throw failed.reason;
}

/** Slot by slot: each person fills one slot per round. */
function draftFor(people) {
  const slots = Array.from({ length: PEOPLE * ROUNDS }, (_, i) => ({
    layers: [{ shot: { userId: people[i % PEOPLE].id, round: Math.floor(i / PEOPLE) + 1 } }],
  }));
  return { version: 1, mode: "per-person", slots };
}

async function takeRound({ recorder, call, people, base, sessionId, round }) {
  const { envelope } = await step(
    recorder,
    call,
    "start-shot",
    200,
    people[0],
    "POST",
    `${base}/start-shot`,
    {
      sessionId,
      requestId: randomUUID(),
      round,
      delayMs: 0,
    },
  );
  await everyone(people, async (person) => {
    await step(
      recorder,
      call,
      "start-shot/verify",
      200,
      person,
      "POST",
      `${base}/start-shot/verify`,
      {
        envelope,
        claimRequestId: randomUUID(),
      },
    );
    const path = `sessions/${sessionId}/${round}-1/${person.id}.jpg`;
    files.push(path);
    await recorder.time("upload (Storage)", async () => {
      const { error } = await person.media.upload(path, photo, { contentType: "image/jpeg" });
      return error ? error.message : null;
    });
    await step(
      recorder,
      call,
      "record shot",
      201,
      person,
      "POST",
      `/api/sessions/${sessionId}/shots`,
      {
        round,
        attempt: 1,
      },
    );
  });
}

async function playRoom(recorder, call, people) {
  const [host, ...members] = people;
  const started = performance.now();
  const { roomId, pin } = await step(
    recorder,
    call,
    "create room",
    201,
    host,
    "POST",
    "/api/rooms",
    {
      settings: { approveJoins: false, maxSessions: null, countdownSeconds: 3 },
    },
  );
  roomIds.push(roomId);
  const base = `/api/rooms/${roomId}`;
  await everyone(members, (person) =>
    step(recorder, call, "join by PIN", 200, person, "POST", "/api/rooms/join", { pin }),
  );
  await everyone(people, (person) =>
    step(recorder, call, "livekit-token", 200, person, "POST", `${base}/livekit-token`, {}),
  );
  await step(recorder, call, "choose frame", 200, host, "PATCH", base, {
    frameId: FRAME_8_SLOTS,
    stripDraft: draftFor(people),
  });
  // A new room has booth version 0, and choosing the frame made it 1.
  const { sessionId } = await step(
    recorder,
    call,
    "start session",
    201,
    host,
    "POST",
    `${base}/sessions`,
    {
      boothVersion: 1,
      memberIds: people.map(({ id }) => id),
    },
  );
  for (let round = 1; round <= ROUNDS; round++)
    await takeRound({ recorder, call, people, base, sessionId, round });
  await everyone(people, (person) =>
    recorder.time("read strip", async () => {
      const { status, json } = await call(person, "GET", `/api/strips?roomId=${roomId}`);
      if (status !== 200) return `${status}`;
      return json.strips.length === 1 ? null : `${json.strips.length} strips instead of 1`;
    }),
  );
  await step(recorder, call, "end room", 200, host, "POST", `${base}/end`, {});
  recorder.sessions.push(performance.now() - started);
}

/** A room that failed starts over with a new one, after a moment, until the time is up. */
async function keepPlaying(recorder, call, people, deadline) {
  while (performance.now() < deadline) {
    try {
      await playRoom(recorder, call, people);
    } catch (error) {
      if (!(error instanceof StepFailed)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
}

/** Nearest rank. */
function percentile(list, p) {
  const sorted = list.toSorted((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)];
}

function row(name, list) {
  const ms = (value) => (list.length ? String(Math.round(value)) : "-").padStart(8);
  const note = list.length < ENOUGH_SAMPLES ? "  few samples" : "";
  const cells = [percentile(list, 50), percentile(list, 95), Math.max(...list)].map(ms).join("");
  console.log(`${name.padEnd(20)}${String(list.length).padStart(7)}${cells}${note}`);
}

function report(rooms, recorder, elapsed) {
  const requests = [...recorder.steps.values()].reduce((sum, list) => sum + list.length, 0);
  const failed = [...recorder.errors.values()].reduce((sum, count) => sum + count, 0);
  console.log(
    `\n=== ${rooms} rooms, ${rooms * PEOPLE} people: ${(requests / elapsed).toFixed(0)} good requests/s, ${failed} failed`,
  );
  console.log(
    `${"ms".padEnd(20)}${["count", "p50", "p95", "max"].map((t, i) => t.padStart(i ? 8 : 7)).join("")}`,
  );
  for (const [name, list] of recorder.steps) row(name, list);
  row("room, start to end", recorder.sessions);
  for (const [key, count] of recorder.errors) console.log(`FAILED ${count}x ${key}`);
  return failed;
}

async function runLevel(call, rooms) {
  const recorder = new Recorder();
  const started = performance.now();
  const deadline = started + seconds * 1000;
  await Promise.all(
    Array.from({ length: rooms }, (_, i) =>
      keepPlaying(recorder, call, users.slice(i * PEOPLE, (i + 1) * PEOPLE), deadline),
    ),
  );
  return report(rooms, recorder, (performance.now() - started) / 1000);
}

/** Deletes only what this run made: its files, its rooms with their sessions, its users. */
async function cleanUp() {
  const problems = new Set();
  const attempt = async (request) => {
    const { data, error } = await request;
    if (error) problems.add(error.message);
    return data ?? [];
  };
  const chunks = (list) =>
    Array.from({ length: Math.ceil(list.length / BATCH) }, (_, i) =>
      list.slice(i * BATCH, (i + 1) * BATCH),
    );
  await inBatches(chunks(files), 4, (paths) => attempt(admin.storage.from("media").remove(paths)));
  await inBatches(chunks(roomIds), 1, async (ids) => {
    const sessions = await attempt(admin.from("sessions").select("id").in("room_id", ids));
    const sessionIds = sessions.map(({ id }) => id);
    await attempt(admin.from("strips").delete().in("session_id", sessionIds));
    await attempt(admin.from("shots").delete().in("session_id", sessionIds));
    await attempt(admin.from("rooms").delete().in("id", ids));
  });
  await inBatches(users, 8, ({ id }) => attempt(admin.auth.admin.deleteUser(id)));
  for (const problem of problems) console.error(`Cleanup: ${problem}`);
  if (problems.size === 0)
    console.log(
      `\nCleanup: deleted ${roomIds.length} rooms, ${files.length} files, ${users.length} users`,
    );
  return problems.size === 0;
}

let app;
let exitCode = 0;
try {
  console.log(`Creating ${Math.max(...levels) * PEOPLE} users...`);
  const ready = await inBatches(
    Array.from({ length: Math.max(...levels) * PEOPLE }),
    8,
    createUser,
  );
  users.splice(0, users.length, ...ready);
  // Without a limit of rooms, or people would wait in line instead of loading the server.
  app = await startApp({ ROOM_CAPACITY: "" }, "start");
  const call = api(app.base);
  for (const rooms of levels) if ((await runLevel(call, rooms)) > 0) exitCode = 1;
} catch (error) {
  exitCode = 1;
  console.error(error instanceof Error ? error.message : "Load test failed");
} finally {
  await app?.stop();
  if (!(await cleanUp())) exitCode = 1;
}
process.exit(exitCode);
