// E6: two machines ask for the same single job at the same moment; exactly one gets it.
// The first holds its transaction open, so the second meets a locked row and must skip it.
import { spawn } from "node:child_process";

const container = process.env.SUPABASE_DB_CONTAINER ?? "supabase_db_potoo";
const user = "e6700000-0000-4000-8000-000000000001";
const room = "e6710000-0000-4000-8000-000000000001";
const machine = (n) => `e6720000-0000-4000-8000-00000000000${n}`;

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

const cleanup = `
  delete from public.worker_jobs where room_id = '${room}';
  delete from public.rooms where id = '${room}';
  delete from public.worker_machines where id::text like 'e6720000-%';
  delete from auth.users where id = '${user}';`;

async function main() {
  await sql(`
    insert into auth.users (id, email) values ('${user}', 'e6-race@example.invalid');
    insert into public.rooms (id, host_id, pin) values ('${room}', '${user}', '76543210');
    insert into public.room_members (room_id, user_id) values ('${room}', '${user}');
    insert into public.worker_machines (id, name, key_hash) values
      ('${machine(1)}', 'A', repeat('c', 64)), ('${machine(2)}', 'B', repeat('d', 64));
    select public.k408_set_processing('${room}', '${user}', true, 100);`);
  // Jobs from other rooms on this machine must not be taken by the race.
  await sql(`update public.worker_jobs set machine_id = '${machine(1)}',
    lease_expires_at = now() + interval '1 hour' where room_id <> '${room}'`);
  const claim = (n) => `select public.k408_worker_claim('${machine(n)}', 5)`;
  const first = sql(`begin; ${claim(1)}; select pg_sleep(0.8); commit;`);
  await new Promise((resolve) => setTimeout(resolve, 300));
  const second = await sql(`begin; ${claim(2)}; commit;`);
  const results = [JSON.parse((await first).split("\n")[0]), JSON.parse(second)];
  const got = results.filter((r) => r.code === "OK" && r.roomId === room).length;
  if (got !== 1) throw new Error(`Both or neither got the job: ${JSON.stringify(results)}`);
}

main()
  .finally(() => sql(cleanup))
  .catch((cause) => {
    console.error(cause);
    process.exitCode = 1;
  });
