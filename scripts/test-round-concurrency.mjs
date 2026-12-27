// Runs two lock-order scenarios in a disposable database containing schema only.
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

const container = process.env.SUPABASE_DB_CONTAINER ?? "supabase_db_potoo";
const database = `potoo_round_race_${randomUUID().replaceAll("-", "")}`;
const actor = "f8100000-0000-4000-8000-000000000001";
const rooms = ["f8110000-0000-4000-8000-000000000001", "f8110000-0000-4000-8000-000000000002"];
const sessions = ["f8120000-0000-4000-8000-000000000001", "f8120000-0000-4000-8000-000000000002"];
const children = new Set();

function docker(args, input) {
  const result = spawnSync("docker", args, {
    encoding: "utf8",
    input,
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr || `docker exited ${result.status}`);
  return result.stdout;
}

function sql(db, text) {
  return docker(
    [
      "exec",
      "-i",
      container,
      "psql",
      "-X",
      "-qAt",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "postgres",
      "-d",
      db,
    ],
    text,
  ).trim();
}

function interactive() {
  const child = spawn("docker", [
    "exec",
    "-i",
    container,
    "psql",
    "-X",
    "-qAt",
    "-v",
    "ON_ERROR_STOP=1",
    "-U",
    "postgres",
    "-d",
    database,
  ]);
  children.add(child);
  let output = "";
  let error = "";
  let closed = false;
  child.stdout.on("data", (chunk) => {
    output += chunk;
  });
  child.stderr.on("data", (chunk) => {
    error += chunk;
  });
  const done = new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (code) => {
      closed = true;
      children.delete(child);
      if (code === 0) resolve(output);
      else reject(new Error(error || `psql exited ${code}`));
    });
  });
  done.catch(() => {});
  return { child, done, output: () => output, closed: () => closed };
}

async function until(check, description) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (check()) return;
    await delay(25);
  }
  throw new Error(`Timed out waiting for ${description}`);
}

async function held(command) {
  const session = interactive();
  session.child.stdin.write(`begin; ${command}; select 'lock-held';\n`);
  await until(
    () => session.output().includes("lock-held") || session.closed(),
    "the first transaction",
  );
  if (session.closed()) throw new Error("The first transaction ended before holding its lock");
  return session;
}

async function waitForLock(applicationName) {
  const query = `select count(*) from pg_catalog.pg_stat_activity where datname = '${database}' and application_name = '${applicationName}' and wait_event_type = 'Lock';`;
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (sql("postgres", query) === "1") return;
    await delay(25);
  }
  throw new Error(`Timed out waiting for ${applicationName} to block on a lock`);
}

function issueRetry(index) {
  return `select public.k407_retry_start_shot('${actor}', '${rooms[index]}', '${sessions[index]}', gen_random_uuid(), 1, 0)`;
}

function endSession(index) {
  return `select public.k407_end_session('${actor}', '${sessions[index]}')`;
}

async function scenario(index, firstCommand, secondCommand, expectedSecond, expectedRetried) {
  const first = await held(firstCommand);
  const second = interactive();
  const name = `round_race_waiter_${index}`;
  second.child.stdin.write(`set application_name = '${name}'; begin; ${secondCommand}; commit;\n`);
  second.child.stdin.end();
  await waitForLock(name);
  first.child.stdin.end("commit;\n");
  const [firstOutput, secondOutput] = await Promise.all([first.done, second.done]);
  if (
    !firstOutput.includes('"code": "OK"') ||
    !secondOutput.includes(`"code": "${expectedSecond}"`)
  ) {
    throw new Error(`Unexpected result in scenario ${index}: ${firstOutput} ${secondOutput}`);
  }
  const found = sql(
    database,
    `select observed_from_start and verified_at is not null and (retried_at is not null) = ${expectedRetried} from public.performance_rounds where round_key = sha256(convert_to('${sessions[index]}:1', 'UTF8'));`,
  );
  if (found !== "t") throw new Error(`Incorrect verified retry result in scenario ${index}`);
  console.log(`PASS scenario ${index + 1}`);
}

function setupFixtures() {
  sql(
    database,
    `
    insert into auth.users (id, email) values ('${actor}', 'round-race@example.invalid');
    insert into public.rooms (id, host_id, pin) values
      ('${rooms[0]}', '${actor}', '980001'), ('${rooms[1]}', '${actor}', '980002');
    insert into public.room_members (room_id, user_id) values ('${rooms[0]}', '${actor}'), ('${rooms[1]}', '${actor}');
    insert into public.sessions (id, room_id, started_at, rounds, strip_draft) values
      ('${sessions[0]}', '${rooms[0]}', now(), 1, '{"version":1}'),
      ('${sessions[1]}', '${rooms[1]}', now(), 1, '{"version":1}');
    insert into public.k407_shot_state (room_id, session_id) values
      ('${rooms[0]}', '${sessions[0]}'), ('${rooms[1]}', '${sessions[1]}');
    select public.k407_issue_start_shot('${actor}', '${rooms[0]}', '${sessions[0]}', gen_random_uuid(), 1, 0);
    select public.k407_issue_start_shot('${actor}', '${rooms[1]}', '${sessions[1]}', gen_random_uuid(), 1, 0);
  `,
  );
}

function applyMigration() {
  const applied = sql(
    "postgres",
    "select exists (select 1 from supabase_migrations.schema_migrations where version = '20261221071222');",
  );
  const state = sql(
    database,
    `select
    (to_regclass('public.performance_rounds') is not null)::text || ':' ||
    exists(select 1 from information_schema.columns where table_schema = 'public' and table_name = 'k407_shot_events' and column_name = 'performance_origin_known')::text || ':' ||
    exists(select 1 from pg_catalog.pg_trigger where tgname = 'performance_verify_round' and not tgisinternal)::text;`,
  );
  if (applied === "t" && state === "true:true:true") return;
  if (applied !== "f" || state !== "false:false:false")
    throw new Error("Source migration history and schema do not match");
  sql(database, readFileSync("supabase/migrations/20261221071222_performance_rounds.sql", "utf8"));
}

async function cleanup() {
  for (const child of children) child.kill();
  await until(() => children.size === 0, "test processes to close");
  await until(
    () =>
      sql(
        "postgres",
        `select count(*) from pg_catalog.pg_stat_activity where datname = '${database}';`,
      ) === "0",
    "test connections to close",
  );
  sql("postgres", `drop database ${database};`);
}

async function main() {
  let created = false;
  let failure;
  try {
    sql("postgres", `create database ${database} template template0;`);
    created = true;
    // Realtime's privileged logging configuration is unrelated to the room/session race.
    const schema = docker([
      "exec",
      container,
      "pg_dump",
      "--schema-only",
      "--no-owner",
      "--no-acl",
      "--exclude-schema=realtime",
      "-U",
      "postgres",
      "-d",
      "postgres",
    ]);
    sql(database, schema);
    applyMigration();
    setupFixtures();
    await scenario(0, issueRetry(0), endSession(0), "OK", true);
    await scenario(1, endSession(1), issueRetry(1), "CONFLICT", false);
  } catch (error) {
    failure = error;
  } finally {
    if (created) {
      try {
        await cleanup();
      } catch (error) {
        throw new AggregateError(
          [failure, error].filter(Boolean),
          `Failed to clean test database ${database}`,
        );
      }
    }
  }
  if (failure) throw failure;
}

await main();
