// K4-05: room API against local Supabase and LiveKit, replacing the Postman checklist.
// Needs: npx supabase start, npm run db:reset (seed users), npm run livekit.
// Run: node tests/room-api-local.mjs
import { createHash } from "node:crypto";
import { AccessToken } from "livekit-server-sdk";
import {
  admin,
  api,
  check,
  deleteRooms,
  passedCount,
  seed,
  env,
  signIn,
  startApp,
} from "./local-app.mjs";

const rooms = [];
let app;
let exitCode = 0;
try {
  const [an, binh, chi, duy] = await Promise.all(
    [seed.an, seed.binh, seed.chi, seed.duy].map(signIn),
  );
  app = await startApp();
  const call = api(app.base);

  // Create and join.
  const created = await call(an, "POST", "/api/rooms", {});
  check("An creates a room", created.status === 201, JSON.stringify(created));
  const { roomId, pin } = created.json;
  rooms.push(roomId);
  check("PIN has 6 digits", /^\d{6}$/.test(pin));
  const base = `/api/rooms/${roomId}`;

  check(
    "Bad request body is rejected",
    (await call(an, "POST", "/api/rooms", { x: 1 })).status === 400,
  );
  const noAuth = await fetch(`${app.base}/api/rooms`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer invalid" },
    body: "{}",
  });
  check("Invalid bearer token is rejected", noAuth.status === 401, String(noAuth.status));

  for (const user of [binh, chi]) {
    const joined = await call(user, "POST", "/api/rooms/join", { pin });
    check(`${user.email} joins by PIN`, joined.status === 200 && joined.json.roomId === roomId);
  }
  check(
    "Wrong PIN is not found",
    (await call(duy, "POST", "/api/rooms/join", { pin: pin === "000000" ? "000001" : "000000" }))
      .status === 404,
  );

  // Host-only commands.
  check("Member cannot lock", (await call(binh, "PATCH", base, { locked: true })).status === 403);
  check(
    "Member cannot kick",
    (await call(binh, "POST", `${base}/kick`, { userId: chi.id })).status === 403,
  );
  check(
    "Member cannot transfer host",
    (await call(binh, "POST", `${base}/host`, { userId: binh.id })).status === 403,
  );
  const locked = await call(an, "PATCH", base, { locked: true });
  check("Host locks the room", locked.status === 200 && locked.json.status === "locked");
  const lockedJoin = await call(duy, "POST", "/api/rooms/join", { pin });
  check(
    "Join by PIN is refused while locked",
    lockedJoin.status === 409,
    String(lockedJoin.status),
  );
  const unlocked = await call(an, "PATCH", base, { locked: false });
  check("Host unlocks the room", unlocked.status === 200 && unlocked.json.status === "open");

  const settings = { countdownSeconds: 5, shots: 4 };
  const patched = await call(an, "PATCH", base, { settings });
  check(
    "Host changes settings",
    patched.status === 200 &&
      patched.json.settings.countdownSeconds === 5 &&
      patched.json.settings.shots === 4,
    JSON.stringify(patched),
  );
  check(
    "Settings with __proto__ are rejected",
    (await call(an, "PATCH", base, { settings: JSON.parse('{"__proto__":{"a":1}}') })).status ===
      400,
  );
  check(
    "Unknown field is rejected",
    (await call(an, "PATCH", base, { status: "ended" })).status === 400,
  );

  // Tokens before kick.
  const hostToken = await call(an, "POST", `${base}/livekit-token`, {});
  check(
    "Host gets a token with role host",
    hostToken.status === 200 && hostToken.json.role === "host",
  );
  const memberToken = await call(chi, "POST", `${base}/livekit-token`, {});
  check(
    "Member gets a token with role member",
    memberToken.status === 200 && memberToken.json.role === "member",
  );
  check(
    "Non-member cannot get a token",
    (await call(duy, "POST", `${base}/livekit-token`, {})).status === 403,
  );

  // Kick.
  const kicked = await call(an, "POST", `${base}/kick`, { userId: chi.id });
  check(
    "Host kicks Chi",
    kicked.status === 200 && kicked.json.kicked === true,
    JSON.stringify(kicked),
  );
  check(
    "Kick is idempotent",
    (await call(an, "POST", `${base}/kick`, { userId: chi.id })).status === 200,
  );
  check(
    "Kicked user cannot get a token",
    (await call(chi, "POST", `${base}/livekit-token`, {})).status === 403,
  );
  const rejoin = await call(chi, "POST", "/api/rooms/join", { pin });
  check("Kicked user cannot join again", rejoin.status === 403, String(rejoin.status));
  check(
    "Host cannot kick themself",
    [403, 409].includes((await call(an, "POST", `${base}/kick`, { userId: an.id })).status),
  );

  // Transfer host and leave.
  check(
    "Host leaving before transfer is refused",
    (await call(an, "POST", `${base}/leave`, {})).status === 409,
  );
  check(
    "Cannot transfer host to a kicked user",
    [403, 404, 409].includes((await call(an, "POST", `${base}/host`, { userId: chi.id })).status),
  );
  const transferred = await call(an, "POST", `${base}/host`, { userId: binh.id });
  check(
    "Host transfers to Binh",
    transferred.status === 200 && transferred.json.hostId === binh.id,
  );
  check(
    "Old host can no longer lock",
    (await call(an, "PATCH", base, { locked: true })).status === 403,
  );
  const binhToken = await call(binh, "POST", `${base}/livekit-token`, {});
  check("New host token has role host", binhToken.status === 200 && binhToken.json.role === "host");
  const left = await call(an, "POST", `${base}/leave`, {});
  check("An leaves as a member", left.status === 200 && left.json.left === true);
  check(
    "User who left cannot get a token",
    (await call(an, "POST", `${base}/livekit-token`, {})).status === 403,
  );

  // K4-07: end session and end room (host only).
  const session = await admin
    .from("sessions")
    .insert({ room_id: roomId, started_at: new Date().toISOString() })
    .select("id")
    .single();
  if (session.error) throw new Error("Could not create test session");
  const sessionEnd = `/api/sessions/${session.data.id}/end`;
  check("Non-host cannot end a session", (await call(chi, "POST", sessionEnd, {})).status === 403);
  const ended = await call(binh, "POST", sessionEnd, {});
  check("Host ends the session", ended.status === 200 && typeof ended.json.endedAt === "string");
  const endedAgain = await call(binh, "POST", sessionEnd, {});
  check(
    "Ending a session again keeps ended_at",
    endedAgain.status === 200 && endedAgain.json.endedAt === ended.json.endedAt,
  );
  check("Non-host cannot end the room", (await call(an, "POST", `${base}/end`, {})).status === 403);
  const roomEnded = await call(binh, "POST", `${base}/end`, {});
  check("Host ends the room", roomEnded.status === 200 && roomEnded.json.status === "ended");
  check(
    "No token for an ended room",
    (await call(binh, "POST", `${base}/livekit-token`, {})).status === 409,
  );
  check(
    "PIN of an ended room no longer joins",
    [404, 409].includes((await call(duy, "POST", "/api/rooms/join", { pin })).status),
  );

  // K4-07: LiveKit room_finished webhook ends the DB room. Signed like LiveKit does (JWT with the
  // body's SHA-256), because local LiveKit posts its webhooks to port 3000, not to this app.
  const second = await call(an, "POST", "/api/rooms", {});
  rooms.push(second.json.roomId);
  const body = JSON.stringify({
    event: "room_finished",
    room: { name: second.json.roomId },
    id: "EV_test",
    createdAt: Math.floor(Date.now() / 1000),
  });
  const signer = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET);
  signer.sha256 = createHash("sha256").update(body).digest("base64");
  const webhook = await fetch(`${app.base}/api/livekit/webhook`, {
    method: "POST",
    headers: { "content-type": "application/webhook+json", authorization: await signer.toJwt() },
    body,
  });
  const finished = await admin.from("rooms").select("status").eq("id", second.json.roomId).single();
  check(
    "room_finished webhook ends the room",
    webhook.status === 200 && finished.data?.status === "ended",
    String(webhook.status),
  );
  const unsigned = await fetch(`${app.base}/api/livekit/webhook`, {
    method: "POST",
    headers: { "content-type": "application/webhook+json", authorization: "bad" },
    body,
  });
  check("Unsigned webhook is rejected", unsigned.status === 401);

  console.log(`PASS: ${passedCount()} checks, room API on local Supabase and LiveKit`);
} catch (error) {
  exitCode = 1;
  console.error(error instanceof Error ? error.message : "Test failed");
} finally {
  await app?.stop();
  if (!(await deleteRooms(rooms))) exitCode = 1;
  else if (rooms.length) console.log(`Cleanup: deleted ${rooms.length} test room(s)`);
}
process.exit(exitCode);
