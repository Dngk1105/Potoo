// Measures local sessions: average size of a shot file and time of each round.
// Read only: every query runs with default_transaction_read_only=on.
// Usage: node scripts/measure-session.mjs   (needs the local Supabase container running)
import { execFileSync } from "node:child_process";

const container = process.env.SUPABASE_DB_CONTAINER ?? "supabase_db_potoo";
const docker = process.env.DOCKER_BIN ?? "docker";

function query(sql) {
  const out = execFileSync(
    docker,
    [
      "exec",
      "-e",
      "PGOPTIONS=-c default_transaction_read_only=on",
      container,
      "psql",
      "-U",
      "postgres",
      "-At",
      "-F",
      "|",
      "-c",
      sql,
    ],
    { encoding: "utf8" },
  );
  return out
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split("|"));
}

const num = (text) => (text === "" || text === undefined ? null : Number(text));
const fmt = (value, unit, digits = 1) =>
  value === null || Number.isNaN(value) ? "chưa có dữ liệu" : `${value.toFixed(digits)} ${unit}`;

function percentile(sorted, p) {
  if (sorted.length === 0) return null;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

// Size of each shot file in Storage. Shots whose file is gone are skipped.
const sizes = query(
  `select (o.metadata->>'size')::bigint from public.shots s
   join storage.objects o on o.bucket_id = 'media' and o.name = s.storage_path
   where s.storage_path is not null`,
)
  .map(([size]) => num(size))
  .filter((size) => size !== null)
  .sort((a, b) => a - b);
const totalShots = Number(query("select count(*) from public.shots")[0][0]);

// One round = from the moment the command was issued (event row) to the last shot of that attempt.
// `elapsed` includes the countdown (delay_ms); `afterCountdown` takes it out.
const rounds = query(
  `select extract(epoch from (max(s.created_at) - e.created_at)) * 1000, e.delay_ms
   from public.k407_shot_events e
   join public.shots s on s.session_id = e.session_id and s.round = e.round and s.attempt = e.attempt
   group by e.id, e.created_at, e.delay_ms`,
).map(([elapsed, delay]) => ({ elapsed: num(elapsed), delay: num(delay) }));
const elapsed = rounds.map((r) => r.elapsed).sort((a, b) => a - b);
const afterCountdown = rounds.map((r) => r.elapsed - r.delay).sort((a, b) => a - b);

const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const kb = (bytes) => (bytes === null ? null : bytes / 1024);

console.log("Đo trên database local (chỉ đọc)");
console.log(`- Shot trong database: ${totalShots}, có file trong Storage: ${sizes.length}`);
console.log(`- Dung lượng một shot, trung bình: ${fmt(kb(mean(sizes)), "KB")}`);
console.log(
  `- Dung lượng một shot, p50 / p95: ${fmt(kb(percentile(sizes, 50)), "KB")} / ${fmt(kb(percentile(sizes, 95)), "KB")}`,
);
console.log(`- Số round đo được: ${rounds.length}`);
console.log(
  `- Thời gian một round (kể cả đếm ngược), trung bình: ${fmt(mean(elapsed) / 1000, "giây")}`,
);
console.log(
  `- Thời gian một round, p50 / p95: ${fmt(percentile(elapsed, 50) / 1000, "giây")} / ${fmt(percentile(elapsed, 95) / 1000, "giây")}`,
);
console.log(
  `- Sau đếm ngược (chờ đủ shot), trung bình: ${fmt(mean(afterCountdown) / 1000, "giây")}`,
);
console.log("Lưu ý: dữ liệu local là test tự động, không phải người thật chụp qua mạng.");
