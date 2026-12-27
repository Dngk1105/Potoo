#!/usr/bin/env node
// `npm run memory -- <command>`: read and write the decision store in docs/memory/.
// Output stays short on purpose: an agent reads it, and every character costs context.
import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import {
  DECISIONS,
  ENUMS,
  EVENTS_FILE,
  JOURNAL,
  MISTAKES,
  REPO,
  REQUIRED,
  buildGraph,
  cap,
  formatRules,
  loadRecords,
  matches,
  people,
  repoFiles,
  repoRelative,
  section,
} from "./lib.mjs";
import { glossaryHints, movedPath, rewritePath, scanSecrets } from "./scan.mjs";
import { gitStats, markdownReport, suppressionStats, taskEvent } from "./tasks.mjs";
import { exportEvents, mergeEvents } from "./team.mjs";
import { delegationRows, usageReport } from "./usage.mjs";

const HELP = `npm run memory -- <lệnh>
  why <file> [--all]        luật đang hiệu lực của file
  find <từ khoá|tag>        5 kết quả, mỗi cái một dòng
  show <id> [--full]        bản ghi trên cùng; --full in kèm nhật ký
  history <id>              mọi lớp của chủ đề
  check [--staged] [--fix]  kiểm kho, secret, thuật ngữ; --fix: ẩn secret, sửa đường dẫn đã chuyển
  who <file|id>             người chốt và tài khoản GitHub
  add --chu-de x --slug y [--ap-dung a,b] [--tags t] [--do-chac cung|mem] [--loai ...]
  supersede <id> --nhan doi-y|bo-sung|loi-thoi|bo|nhan-nham --slug y
  revert <id-bị-bỏ> --to <id-khôi-phục> --slug y
  mistake --slug y --mo-ta "..."
  event --vai v --model m --muc-ra 0|1|2 --trang-thai xong|bo-cuoc|test-sai [--co a,b]
  log-task --task id --tool claude|codex|antigravity --tier 1|2|3 --check pass|fail
           [--role builder|scout|worker-ui|worker-logic|reviewer] [--model m] [--files a,b]
  export                    ghi sự kiện máy này vào docs/memory/telemetry/<slug>.jsonl để commit
  reindex | report [--csv] | report --md [--out file] [--commits 50] | doctor`;

const FLAGS = new Set(["--fix", "--staged", "--all", "--full", "--csv", "--journal", "--md"]);

function parseArgs(argv) {
  const pos = [];
  const opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) pos.push(a);
    else if (FLAGS.has(a) || argv[i + 1] === undefined || argv[i + 1].startsWith("--"))
      opt[a.slice(2)] = true;
    else opt[a.slice(2)] = argv[++i];
  }
  return { pos, opt };
}

// git user.name, read from the config files: running git from PATH is not allowed by the lint rules.
function gitUserName() {
  const files = [path.join(REPO, ".git/config"), path.join(homedir(), ".gitconfig")];
  for (const file of files.filter((x) => existsSync(x))) {
    let inUser = false;
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const t = line.trim();
      if (t.startsWith("[")) inUser = t === "[user]";
      else if (inUser && t.startsWith("name")) return t.slice(t.indexOf("=") + 1).trim();
    }
  }
  return "";
}

const csv = (v) =>
  typeof v === "string"
    ? v
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
const yamlList = (a) => `[${a.join(", ")}]`;

function ascii(s) {
  return String(s)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replaceAll("đ", "d")
    .replaceAll("Đ", "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "")
    .replace(/-$/, "");
}

function me() {
  const name = gitUserName();
  const person = people().find((p) => [p.ten, p.git, p.github].includes(name));
  return {
    ten: person?.ten ?? name ?? "?",
    slug: person?.slug ?? ascii(person?.ten ?? name ?? "ai"),
  };
}

function stamp(date = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return {
    id: `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}`,
    month: `${date.getFullYear()}-${p(date.getMonth() + 1)}`,
  };
}

function writeRecord(dir, slug, lines, body) {
  const { id: time, month } = stamp();
  const id = `${time}-${me().slug}-${ascii(slug)}`;
  const file = path.join(dir, month, `${id}.md`);
  if (existsSync(file)) throw new Error(`Đã có ${file}`);
  mkdirSync(path.dirname(file), { recursive: true });
  const head = [`id: ${id}`, ...lines.filter(Boolean)].join("\n");
  writeFileSync(file, `---\n${head}\n---\n${body}\n`);
  return path.relative(REPO, file).replaceAll("\\", "/");
}

const NEW_BODY = `Luật hiện giờ: …
Thay đổi: …
Giữ nguyên: …
Vì sao: …
Lời gốc: "…"
Đã thử, bỏ: …`;

function cmdAdd(opt) {
  if (!opt["chu-de"] || !opt.slug) return fail("Cần --chu-de và --slug.");
  const file = writeRecord(
    DECISIONS,
    opt.slug,
    [
      `chu_de: ${opt["chu-de"]}`,
      "trang_thai: de-xuat",
      `loai: ${opt.loai ?? "bat-buoc"}`,
      `do_chac: ${opt["do-chac"] ?? "mem"}`,
      `nguoi_chot: ${opt.nguoi ?? me().ten}`,
      `ap_dung: ${yamlList(csv(opt["ap-dung"]))}`,
      `tags: ${yamlList(csv(opt.tags))}`,
      `test_giu: ${yamlList(csv(opt["test-giu"]))}`,
      opt["nhat-ky"] ? `nhat_ky: ${opt["nhat-ky"]}` : "",
    ],
    NEW_BODY,
  );
  console.log(`Tạo ${file} (de-xuat). Điền các mục, người chốt duyệt rồi đổi thành hieu-luc.`);
}

async function cmdSupersede(id, opt) {
  const g = buildGraph(await loadRecords());
  if (!g.byId.has(id)) return fail(`Không có bản ghi ${id}.`);
  if (g.supersededBy.has(id))
    return fail(
      `${id} đã bị đè bởi ${g.supersededBy.get(id).join(", ")}. Đè lên bản ghi trên cùng.`,
    );
  if (!ENUMS.nhan.includes(opt.nhan)) return fail(`--nhan phải là: ${ENUMS.nhan.join(", ")}.`);
  const file = writeRecord(
    DECISIONS,
    opt.slug ?? opt.nhan,
    [
      "trang_thai: de-xuat",
      `nguoi_chot: ${opt.nguoi ?? me().ten}`,
      `de_len: ${id}`,
      `nhan: ${opt.nhan}`,
    ],
    NEW_BODY,
  );
  console.log(
    `Tạo ${file}, đè ${id}. Trường để trống thì lấy từ lớp dưới. Người chốt ${g.byId.get(id).meta.nguoi_chot} duyệt.`,
  );
}

async function cmdRevert(id, opt) {
  const g = buildGraph(await loadRecords());
  if (!g.byId.has(id) || !g.byId.has(opt.to))
    return fail("Cần id bản ghi bị bỏ và --to <id khôi phục> có thật.");
  if (g.supersededBy.has(id)) return fail(`${id} không phải bản ghi trên cùng.`);
  const file = writeRecord(
    DECISIONS,
    opt.slug ?? "khoi-phuc",
    [
      "trang_thai: de-xuat",
      `nguoi_chot: ${opt.nguoi ?? me().ten}`,
      `de_len: ${id}`,
      "nhan: bo",
      `khoi_phuc: ${opt.to}`,
    ],
    "Vì sao: …",
  );
  console.log(`Tạo ${file}: bỏ ${id}, khôi phục nguyên vẹn ${opt.to}. Chỉ điền "Vì sao".`);
}

function cmdMistake(opt) {
  if (!opt.slug) return fail("Cần --slug.");
  const file = writeRecord(
    MISTAKES,
    opt.slug,
    [
      `nguoi: ${me().ten}`,
      `cong_cu: ${opt["cong-cu"] ?? "?"}`,
      `dau_van_tay: ${opt.dau ?? ascii(opt.slug)}`,
      "muc: chac",
    ],
    `Lỗi: ${opt["mo-ta"] ?? "…"}\nBằng chứng: …\nCách chặn: …`,
  );
  console.log(`Tạo ${file}.`);
}

async function cmdWhy(file, opt) {
  const rel = repoRelative(file);
  if (!rel) return fail("File nằm ngoài repo.");
  const g = buildGraph(await loadRecords());
  const hit = g.active.filter((r) => matches(rel, r.ap_dung));
  if (hit.length === 0) return console.log(`Không có quyết định nào cho ${rel}.`);
  console.log(formatRules(hit, opt.all ? Infinity : 1500));
}

async function cmdFind(query) {
  if (!query) return fail("Cần từ khoá.");
  const q = query.toLowerCase();
  const g = buildGraph(await loadRecords());
  const hit = g.active.filter((r) =>
    [r.id, r.chu_de, r.rule.text, r.why, ...r.tags].join(" ").toLowerCase().includes(q),
  );
  const lines = hit
    .slice(0, 5)
    .map((r) => `${r.id} [${r.do_chac}] ${r.chu_de}: ${r.rule.text.split("\n")[0]}`);
  if (hit.length > 5) lines.push(`… còn ${hit.length - 5}.`);
  console.log(cap(lines.join("\n") || `Không thấy "${query}".`, 800));
}

function findJournal(query) {
  const q = (query ?? "").toLowerCase();
  const files = walkMd(JOURNAL).filter((f) => readFileSync(f, "utf8").toLowerCase().includes(q));
  console.log(
    files
      .slice(0, 5)
      .map((f) => path.relative(REPO, f).replaceAll("\\", "/"))
      .join("\n") || "Không thấy.",
  );
}

function walkMd(dir) {
  return repoFiles()
    .filter(
      (f) =>
        f.startsWith(path.relative(REPO, dir).replaceAll("\\", "/") + "/") && f.endsWith(".md"),
    )
    .map((f) => path.join(REPO, f));
}

async function cmdShow(id, opt) {
  const g = buildGraph(await loadRecords());
  const rec = g.byId.get(id);
  if (!rec) return fail(`Không có ${id}.`);
  const top = g.supersededBy.has(id) ? `\nĐã bị đè bởi: ${g.supersededBy.get(id).join(", ")}` : "";
  const e = g.effective(rec);
  const out = [formatRules([e], Infinity), top, "", rec.body].join("\n");
  const journal = opt.full && rec.meta.nhat_ky ? path.join(REPO, rec.meta.nhat_ky) : null;
  const extra =
    journal && existsSync(journal)
      ? `\n\n--- Nhật ký ${rec.meta.nhat_ky} ---\n${readFileSync(journal, "utf8")}`
      : "";
  console.log(opt.full ? out + extra : cap(out, 1500));
}

async function cmdHistory(id) {
  const g = buildGraph(await loadRecords());
  if (!g.byId.has(id)) return fail(`Không có ${id}.`);
  const layers = g.topics.get(g.topicOf(id)) ?? [];
  const lines = layers.slice(-10).map((r) => {
    const tags = [
      r.meta.trang_thai,
      r.meta.nhan,
      r.meta.khoi_phuc && `khôi phục ${r.meta.khoi_phuc}`,
    ];
    const head = g.supersededBy.has(r.meta.id) ? " " : "*";
    return `${head} ${r.meta.id} (${r.meta.nguoi_chot}) ${tags.filter(Boolean).join(", ")}: ${section(r.body, "Luật hiện giờ").split("\n")[0] || section(r.body, "Vì sao").split("\n")[0]}`;
  });
  if (layers.length > 10) lines.unshift(`… ${layers.length - 10} lớp cũ hơn.`);
  console.log(lines.join("\n"));
}

async function cmdWho(target) {
  const g = buildGraph(await loadRecords());
  const rel = repoRelative(target ?? "");
  const recs = g.byId.has(target)
    ? [g.effective(g.byId.get(target))]
    : g.active.filter((r) => rel && matches(rel, r.ap_dung));
  if (recs.length === 0) return console.log("Không có quyết định. Hỏi người làm ai đã chốt.");
  const all = people();
  for (const r of recs) {
    const p = all.find((x) => x.ten === r.nguoi_chot);
    const account = p?.github ? `(@${p.github})` : "(chưa có trong people.yaml)";
    console.log(`${r.id}: ${r.nguoi_chot} ${account}`);
  }
}

function checkRecord(r, g, errors) {
  const where = r.file;
  if (!r.hasFrontmatter) return errors.push(`${where}: thiếu phần YAML giữa hai dòng ---`);
  const required = r.meta.de_len ? REQUIRED.filter((k) => k !== "chu_de") : REQUIRED;
  for (const k of required) if (!r.meta[k]) errors.push(`${where}: thiếu ${k}`);
  for (const [k, values] of Object.entries(ENUMS)) {
    if (r.meta[k] && !values.includes(r.meta[k]))
      errors.push(`${where}: ${k} = ${r.meta[k]}, phải là ${values.join("|")}`);
  }
  if (r.meta.id && !where.endsWith(`/${r.meta.id}.md`))
    errors.push(`${where}: tên file khác id ${r.meta.id}`);
  const need = r.meta.khoi_phuc ? ["Vì sao"] : ["Luật hiện giờ", "Vì sao"];
  for (const s of need)
    if (!section(r.body, s) || section(r.body, s) === "…")
      errors.push(`${where}: mục "${s}" trống`);
  checkLinks(r, g, errors);
}

function checkLinks(r, g, errors) {
  const where = r.file;
  for (const field of ["de_len", "khoi_phuc"]) {
    const c = g.chain(r.meta.id, field);
    if (c.cycle) errors.push(`${where}: ${field} thành vòng lặp`);
    if (c.missing) errors.push(`${where}: ${field} trỏ tới ${c.missing}, không có`);
  }
  if (r.meta.khoi_phuc && !r.meta.de_len)
    errors.push(`${where}: khoi_phuc cần de_len trỏ bản ghi bị bỏ`);
  if ((g.supersededBy.get(r.meta.id) ?? []).length > 1) {
    errors.push(
      `${where}: bị đè bởi ${g.supersededBy.get(r.meta.id).join(" và ")}. Hỏi cả hai người chốt, quá 1 ngày chuyển Dũng`,
    );
  }
}

// A missing path whose file moved is fixed with --fix; only the path changes, never the rule.
function missingPaths(r, files, exists, fix) {
  const missing = [];
  for (const p of r.ap_dung.filter((x) => !exists(x))) {
    const moved = movedPath(p, files);
    if (moved && fix) rewritePath(r.file, p, moved);
    else
      missing.push(
        moved ? `${p}" đã chuyển tới "${moved}". Chạy check --fix` : `${p}" không khớp file nào`,
      );
  }
  return missing;
}

function checkFiles(g, files, errors, hints, fix) {
  const exists = (p) => files.some((f) => matches(f, [p]));
  for (const r of g.active) {
    const missing = missingPaths(r, files, exists, fix);
    const all = [...r.ap_dung, ...r.test_giu];
    const moved = all.some((p) => !exists(p) && movedPath(p, files));
    if (all.length > 0 && !moved && all.every((p) => !exists(p))) {
      hints.push(
        `${r.file}: mọi file trong ap_dung, test_giu đã mất. Hỏi ${r.nguoi_chot} có gắn loi-thoi không`,
      );
    } else for (const m of missing) errors.push(`${r.file}: ap_dung "${m}`);
  }
  for (const head of g.heads.filter((h) => ["bo", "doi-y"].includes(h.meta.nhan))) {
    const parent = g.byId.get(head.meta.de_len);
    const keep = g.effective(head).test_giu;
    const stale = [parent?.meta.test_giu ?? []]
      .flat()
      .filter((t) => t && !keep.includes(t) && exists(t));
    for (const t of stale)
      errors.push(`${head.file}: ${parent.meta.id} đã bị bỏ nhưng test giữ nó còn: ${t}`);
  }
}

async function cmdCheck(opt, files) {
  const records = await loadRecords();
  const g = buildGraph(records);
  const errors = [];
  const hints = [];
  for (const r of records) checkRecord(r, g, errors);
  checkFiles(g, repoFiles(), errors, hints, opt.fix);
  errors.push(...scanSecrets({ fix: opt.fix }));
  hints.push(...glossaryHints(records));
  if (opt.staged && files.length > 0) {
    const staged = files;
    const touched = g.active.filter((r) => staged.some((f) => matches(f, r.ap_dung)));
    for (const r of touched)
      hints.push(`Đụng luật ${r.id} [${r.do_chac}]: ${r.rule.text.split("\n")[0]}`);
  }
  for (const h of hints) console.log(`! ${h}`);
  if (errors.length === 0)
    return console.log(
      `memory check: ${records.length} bản ghi, ${g.active.length} luật hiệu lực, không lỗi.`,
    );
  const shown = errors.slice(0, 50);
  console.error(
    [...shown.map((e) => `✗ ${e}`), errors.length > 50 ? `… còn ${errors.length - 50} lỗi` : ""]
      .filter(Boolean)
      .join("\n"),
  );
  process.exitCode = 1;
}

function cmdCommitMsg(file) {
  const msg = readFileSync(file, "utf8");
  if (/^Decision: /m.test(msg)) return;
  // Phase B: warn only, so the team gets a baseline before anything is blocked.
  console.log(
    'memory: commit chưa có dòng "Decision: <id>" hoặc "Decision: none". Giai đoạn đo nên chỉ nhắc.',
  );
}

function readEvents() {
  if (!existsSync(EVENTS_FILE)) return [];
  return readFileSync(EVENTS_FILE, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}

const SUPPRESSIONS = "eslint-suppressions.json";
const git = (...args) => execFileSync("git", args, { cwd: REPO, encoding: "utf8" });

// Total suppressed violations after each of the last commits that changed eslint-suppressions.json.
function suppressionHistory() {
  const lines = git("log", "-n", "10", "--format=%h|%ad", "--date=short", "--", SUPPRESSIONS);
  return lines
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [hash, date] = line.split("|");
      return [`${date} (${hash})`, suppressionStats(git("show", `${hash}:${SUPPRESSIONS}`)).total];
    });
}

const TELEMETRY = path.join(REPO, "docs/memory/telemetry");

function readJsonl(file) {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

// The person running the command, from people.yaml by git user.name.
function mySlug() {
  const me = people().find((p) => p.git && p.git === gitUserName());
  if (!me?.slug)
    throw new Error(
      `Không thấy "${gitUserName()}" trong docs/memory/people.yaml: thêm mình (ten, slug, git) trước.`,
    );
  return me.slug;
}

// Local events (tagged with this person) plus every committed export of the team.
function teamEvents() {
  const shared = existsSync(TELEMETRY)
    ? readdirSync(TELEMETRY)
        .filter((name) => name.endsWith(".jsonl"))
        .map((name) => readJsonl(path.join(TELEMETRY, name)))
    : [];
  const who = people().find((p) => p.git && p.git === gitUserName())?.slug;
  return mergeEvents(...shared, exportEvents(readEvents(), [], who ?? "chưa rõ"));
}

// Appends this machine's new events to docs/memory/telemetry/<slug>.jsonl, to be committed.
function cmdExport() {
  const slug = mySlug();
  const file = path.join(TELEMETRY, `${slug}.jsonl`);
  const before = readJsonl(file);
  const after = exportEvents(readEvents(), before, slug);
  mkdirSync(TELEMETRY, { recursive: true });
  writeFileSync(file, after.map((e) => `${JSON.stringify(e)}\n`).join(""));
  console.log(
    `Xuất ${after.length - before.length} sự kiện mới vào ${repoRelative(file)}. Commit file này.`,
  );
}

function markdownToFile(opt) {
  const commits = typeof opt.commits === "string" ? opt.commits : "50";
  const log = git("log", "-n", commits, "--format=%h|%an|%ad|%s", "--date=short");
  const report = markdownReport({
    events: teamEvents(),
    generatedAt: new Date().toISOString().slice(0, 16).replace("T", " "),
    git: gitStats(log.split("\n")),
    suppressionHistory: suppressionHistory(),
    suppressions: suppressionStats(readFileSync(path.join(REPO, SUPPRESSIONS), "utf8")),
  });
  if (typeof opt.out !== "string") return console.log(report);
  writeFileSync(opt.out, `${report}\n`);
  console.log(`Ghi báo cáo: ${opt.out}`);
}

// One task step from any of the three tools, so the report counts the same fields for all of them.
function cmdLogTask(opt) {
  const event = taskEvent(opt);
  mkdirSync(path.dirname(EVENTS_FILE), { recursive: true });
  appendFileSync(EVENTS_FILE, `${JSON.stringify(event)}\n`);
  console.log(`Ghi task: ${event.task_id} / ${event.role} / mức ${event.tier} -> ${opt.check}`);
}

async function cmdReport(opt) {
  if (opt.md) return markdownToFile(opt);
  const records = await loadRecords();
  const g = buildGraph(records);
  const events = readEvents();
  const count = (kind) => events.filter((e) => e.kind === kind).length;
  const unstable = [...g.topics.entries()].filter(([, layers]) => layers.length >= 3);
  const rows = [
    ["bản ghi", records.length],
    ["luật hiệu lực", g.active.length],
    ["luật cứng", g.active.filter((r) => r.do_chac === "cung").length],
    ["đề xuất chờ duyệt", g.active.filter((r) => r.trang_thai === "de-xuat").length],
    ["chủ đề chưa ổn định (≥3 lớp)", unstable.length],
    ["hook chặn", count("deny")],
    ["hook cho qua sau khi đọc", count("pass")],
    ["hook nhắc (mem, đề xuất)", count("context")],
    ["hook lỗi", count("error")],
    ["lỗi đã ghi", walkMd(MISTAKES).length],
    ...delegationRows(events),
  ];
  if (opt.csv) return console.log(["muc,so", ...rows.map(([k, v]) => `${k},${v}`)].join("\n"));
  console.log(rows.map(([k, v]) => `${k}: ${v}`).join("\n"));
  for (const [topic, layers] of unstable)
    console.log(`! chưa ổn định: ${topic} (${layers.length} lớp)`);
  printUsage(events);
}

const PRICES_FILE = path.join(import.meta.dirname, "prices.json");

function money(cost) {
  return cost === null ? "chưa có giá" : `$${cost.toFixed(4)}`;
}

function statusText(status) {
  const parts = Object.entries(status).map(([k, v]) => `${k} ${v}`);
  return parts.length > 0 ? `, ${parts.join(", ")}` : "";
}

// Token and cost rows from the measuring hooks (measure.mjs).
function printUsage(events) {
  const report = usageReport(events, JSON.parse(readFileSync(PRICES_FILE, "utf8")));
  console.log("\nLượt chính (công cụ / solo hay dieu-phoi / model):");
  for (const r of report.turns)
    console.log(`  ${r.key}: ${r.count} lượt, ${r.tokens} token, ${money(r.cost)}`);
  console.log("Agent con (vai / model):");
  for (const r of report.subagents)
    console.log(
      `  ${r.key}: ${r.count} lần, ${r.tokens} token, ${money(r.cost)}, ${r.seconds}s${statusText(r.status)}`,
    );
  for (const [reason, n] of report.unmeasured)
    console.log(`! chưa đo được ${n} lượt — ${reason}. Người dùng công cụ này cần sửa.`);
}

const DELEGATION_STATES = new Set(["xong", "bo-cuoc", "test-sai"]);

// One delegated task, logged by the orchestrator (see photobooth-orchestrate skill).
function cmdEvent(opt) {
  const missing = ["vai", "model", "muc-ra", "trang-thai"].filter(
    (k) => typeof opt[k] !== "string",
  );
  if (missing.length > 0) throw new Error(`event: thiếu --${missing.join(", --")}`);
  if (!DELEGATION_STATES.has(opt["trang-thai"]))
    throw new Error("event: --trang-thai phải là xong, bo-cuoc hoặc test-sai");
  const event = {
    t: new Date().toISOString(),
    kind: "delegation",
    vai: opt.vai,
    model: opt.model,
    mucRa: opt["muc-ra"],
    trangThai: opt["trang-thai"],
    co: typeof opt.co === "string" ? opt.co.split(",").filter(Boolean) : [],
  };
  mkdirSync(path.dirname(EVENTS_FILE), { recursive: true });
  appendFileSync(EVENTS_FILE, `${JSON.stringify(event)}\n`);
  console.log(`Ghi việc giao: ${event.vai} / ${event.model} -> ${event.trangThai}`);
}

function cmdDoctor() {
  const read = (p) =>
    existsSync(path.join(REPO, p)) ? readFileSync(path.join(REPO, p), "utf8") : "";
  const rows = [
    ["Claude (.claude/settings.json)", read(".claude/settings.json").includes("memory/hook.mjs")],
    ["Codex (.codex/hooks.json)", read(".codex/hooks.json").includes("memory/hook.mjs")],
    [
      "Antigravity (.agents/hooks.json, máy này)",
      read(".agents/hooks.json").includes("memory/hook.mjs"),
    ],
    ["Lefthook (.git/hooks/commit-msg)", read(".git/hooks/commit-msg").includes("lefthook")],
    ["people.yaml có bạn", people().some((p) => [p.ten, p.git].includes(gitUserName()))],
  ];
  console.log(rows.map(([k, ok]) => `${ok ? "✓" : "✗"} ${k}`).join("\n"));
  if (rows.some(([, ok]) => !ok)) process.exitCode = 1;
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

const COMMANDS = {
  why: (p, o) => cmdWhy(p[0], o),
  find: (p, o) => (o.journal ? findJournal(p[0]) : cmdFind(p.join(" "))),
  show: (p, o) => cmdShow(p[0], o),
  history: (p) => cmdHistory(p[0]),
  check: (p, o) => cmdCheck(o, p),
  who: (p) => cmdWho(p[0]),
  add: (p, o) => cmdAdd(o),
  supersede: (p, o) => cmdSupersede(p[0], o),
  revert: (p, o) => cmdRevert(p[0], o),
  mistake: (p, o) => cmdMistake(o),
  reindex: async () => console.log(`Index: ${(await loadRecords()).length} bản ghi.`),
  report: (p, o) => cmdReport(o),
  doctor: () => cmdDoctor(),
  event: (p, o) => cmdEvent(o),
  "log-task": (p, o) => cmdLogTask(o),
  export: () => cmdExport(),
  "commit-msg": (p) => cmdCommitMsg(p[0]),
};

const [command, ...rest] = process.argv.slice(2);
const { pos, opt } = parseArgs(rest);
if (!COMMANDS[command]) console.log(HELP);
else await COMMANDS[command](pos, opt);
