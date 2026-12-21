// Runs the actual session metrics query against transactional fixture data; no rows are retained.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const query = readFileSync(new URL("./session-metrics.sql", import.meta.url), "utf8")
  .trim()
  .replace(/;$/, "");
function makeSql(candidate) {
  return `
begin;
create temporary table metric_before as ${candidate};
create temporary table metric_fixture as
  select gen_random_uuid() as user_id, gen_random_uuid() as room_id,
    now() - interval '6 days' as started_at;
insert into auth.users (id, email)
  select user_id, 'metric-test-' || user_id::text || '@example.invalid' from metric_fixture;
insert into public.rooms (id, host_id, pin, status)
  select room_id, user_id, '99000001', 'ended' from metric_fixture;
insert into public.sessions (room_id, started_at, mode, status, ended_at, strip_draft)
  select room_id, started_at, 'shared', state,
    case when state = 'running' then null else now() end, '{"version":1}'::jsonb
  from metric_fixture cross join (values ('running'), ('done'), ('cancelled')) as s(state);
create temporary table metric_after as ${candidate};
do $$
declare before_count record; after_count record; cohort date;
begin
  select (started_at at time zone 'UTC')::date into cohort from metric_fixture;
  select coalesce(max(started), 0) as started, coalesce(max(completed), 0) as completed,
    coalesce(max(cancelled), 0) as cancelled, coalesce(max(ongoing), 0) as ongoing
    into before_count from metric_before where started_day = cohort and mode = 'shared';
  select * into after_count from metric_after where started_day = cohort and mode = 'shared';
  if not found then raise exception 'Session cohort missing'; end if;
  if after_count.started <> before_count.started + 3
     or after_count.completed <> before_count.completed + 1
     or after_count.cancelled <> before_count.cancelled + 1
     or after_count.ongoing <> before_count.ongoing + 1
     or after_count.completed_percent <> round(100.0 * after_count.completed / after_count.started, 2) then
    raise exception 'Session cohort totals did not match the fixture';
  end if;
end $$;
rollback;
`;
}

const container = process.env.SUPABASE_DB_CONTAINER ?? "supabase_db_potoo";
function execute(candidate) {
  return spawnSync(
    "docker",
    [
      "exec",
      "-i",
      container,
      "psql",
      "-X",
      "-q",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input: makeSql(candidate), encoding: "utf8" },
  );
}
const result = execute(query);
if (result.error || result.status !== 0) {
  console.error(result.error?.message ?? result.stderr);
  process.exit(1);
}
const missing = execute(`select * from (${query}) as metrics where mode <> 'shared'`);
if (missing.error || missing.status === 0 || !missing.stderr.includes("Session cohort missing")) {
  console.error("Session metrics test did not reject a missing cohort.");
  process.exit(1);
}
console.log("Session metrics: transactional fixture and missing-cohort check passed.");
