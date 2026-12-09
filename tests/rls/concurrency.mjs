// Races that one SQL transaction cannot show: two connections, real commits, then cleanup.
// Each race holds the first transaction open for a moment, so the second must wait on its lock.
import { spawn } from "node:child_process";

const container = process.env.SUPABASE_DB_CONTAINER ?? "supabase_db_potoo";
const HOLD = "select pg_sleep(0.8);";

function sql(text) {
  return new Promise((resolve, reject) => {
    // eslint-disable-next-line sonarjs/no-os-command-from-path -- dev-only test; docker has no fixed path
    const child = spawn("docker", [
      ...["exec", "-i", container, "psql", "-X", "-qAt", "-U", "postgres", "-d", "postgres"],
      ...["-v", "ON_ERROR_STOP=1"],
    ]);
    let out = "";
    let err = "";
    child.stdout.on("data", (chunk) => (out += chunk));
    child.stderr.on("data", (chunk) => (err += chunk));
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve(out.trim()) : reject(new Error(err))));
    child.stdin.end(text);
  });
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

async function race(first, second) {
  const a = sql(`begin; ${first}; ${HOLD} commit;`);
  await new Promise((resolve) => setTimeout(resolve, 300));
  return Promise.all([a, sql(`begin; ${second}; commit;`)]);
}

const user = (n) => `c0c10000-0000-4000-8000-00000000000${n}`;
const room = "c0c20000-0000-4000-8000-000000000001";

const cleanup = `
  delete from public.rooms where id = '${room}';
  delete from auth.users where id::text like 'c0c10000-%';`;

async function lastSeat() {
  await sql(`
    insert into public.rooms (id, host_id, pin) values ('${room}', '${user(1)}', '98765432');
    insert into public.room_members (room_id, user_id)
      select '${room}', x::uuid from unnest(array['${user(1)}','${user(2)}','${user(3)}']) x;`);
  const join = (n) => `select public.k405_join_room('${user(n)}', '${room}', null)`;
  const results = (await race(join(4), join(5))).map((out) => JSON.parse(out));
  const joined = results.filter((r) => r.roomId === room).length;
  const full = results.filter((r) => r.code === "ROOM_FULL").length;
  check(joined === 1 && full === 1, `Last seat: ${JSON.stringify(results)}`);
}

try {
  await sql(`${cleanup}
    insert into auth.users (id, email)
      select ('c0c10000-0000-4000-8000-00000000000' || n)::uuid, 'race-' || n || '@example.invalid'
      from generate_series(1, 5) n;`);
  await lastSeat();
} finally {
  await sql(cleanup);
}
