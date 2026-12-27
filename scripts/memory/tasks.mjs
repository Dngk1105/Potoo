// One task log shared by Claude, Codex and Antigravity (`memory log-task`), and the Markdown report that joins it
// with git history and eslint-suppressions.json (`memory report --md`). Pure functions here; I/O in memory.mjs.

export const TOOLS = new Set(["claude", "codex", "antigravity"]);
export const ROLES = new Set(["builder", "scout", "worker-ui", "worker-logic", "reviewer"]);
const TIERS = new Set(["1", "2", "3"]);
const CHECKS = { fail: false, pass: true };

const list = (value) => (typeof value === "string" ? value.split(",").filter(Boolean) : []);

/** The event for one `log-task` call, or throws with what is wrong in the options. */
export function taskEvent(opt, now = new Date()) {
  const missing = ["task", "tool", "tier", "check"].filter((k) => typeof opt[k] !== "string");
  if (missing.length > 0) throw new Error(`log-task: thiếu --${missing.join(", --")}`);
  if (!TOOLS.has(opt.tool))
    throw new Error("log-task: --tool phải là claude, codex hoặc antigravity");
  if (!TIERS.has(opt.tier)) throw new Error("log-task: --tier phải là 1, 2 hoặc 3");
  if (!(opt.check in CHECKS)) throw new Error("log-task: --check phải là pass hoặc fail");
  const role = typeof opt.role === "string" ? opt.role : "builder";
  if (!ROLES.has(role))
    throw new Error(`log-task: --role phải là một trong ${[...ROLES].join(", ")}`);
  return {
    t: now.toISOString(),
    kind: "task",
    task_id: opt.task,
    tool: opt.tool,
    tier: Number(opt.tier),
    role,
    check_pass: CHECKS[opt.check],
    model: typeof opt.model === "string" ? opt.model : null,
    files: list(opt.files),
  };
}

const ratio = (part, whole) => (whole === 0 ? "—" : `${Math.round((part / whole) * 100)}%`);

function groupBy(items, key) {
  const groups = new Map();
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  return groups;
}

/** Per task: first-pass, rework rounds and reviewer coverage, from `kind: task` events. */
export function taskStats(events) {
  const tasks = [
    ...groupBy(
      events.filter((e) => e.kind === "task"),
      (e) => e.task_id,
    ).values(),
  ].map((runs) => {
    const sorted = runs.toSorted((a, b) => a.t.localeCompare(b.t));
    const builds = sorted.filter((e) => e.role !== "reviewer" && e.role !== "scout");
    return {
      tier: Math.max(...sorted.map((e) => e.tier)),
      tool: sorted[0].tool,
      firstPass: builds.length > 0 && builds[0].check_pass,
      rework: Math.max(builds.length - 1, 0),
      reviewed: sorted.some((e) => e.role === "reviewer"),
    };
  });
  const risky = tasks.filter((t) => t.tier >= 2);
  return {
    total: tasks.length,
    firstPass: tasks.filter((t) => t.firstPass).length,
    rework: tasks.reduce((sum, t) => sum + t.rework, 0),
    byTier: [1, 2, 3].map((tier) => [tier, tasks.filter((t) => t.tier === tier).length]),
    byTool: [...groupBy(tasks, (t) => t.tool).entries()].map(([tool, items]) => [
      tool,
      items.length,
    ]),
    risky: risky.length,
    riskyReviewed: risky.filter((t) => t.reviewed).length,
  };
}

const COMMIT_TYPE = /^([a-z]+)[(:!]/;

/** Commit counts from lines of `git log --format=%h|%an|%ad|%s --date=short`. */
export function gitStats(lines) {
  const commits = lines.filter(Boolean).map((line) => {
    const [hash, author, date, ...subject] = line.split("|");
    return { author, date, hash, subject: subject.join("|") };
  });
  const type = (c) =>
    COMMIT_TYPE.exec(c.subject)?.[1] ?? (c.subject.startsWith("Merge") ? "merge" : "khác");
  const count = (items) =>
    [...items.entries()].map(([k, v]) => [k, v.length]).toSorted((a, b) => b[1] - a[1]);
  return {
    total: commits.length,
    from: commits.at(-1)?.date ?? null,
    to: commits[0]?.date ?? null,
    byType: count(groupBy(commits, type)),
    byAuthor: count(groupBy(commits, (c) => c.author)),
    reverts: commits.filter((c) => c.subject.startsWith("Revert") || type(c) === "revert").length,
    fixes: commits.filter((c) => type(c) === "fix").length,
  };
}

/** Total suppressed violations and the five rules with the most, from eslint-suppressions.json text. */
export function suppressionStats(json) {
  const byRule = new Map();
  for (const rules of Object.values(JSON.parse(json)))
    for (const [rule, entry] of Object.entries(rules))
      byRule.set(rule, (byRule.get(rule) ?? 0) + entry.count);
  const rules = [...byRule.entries()].toSorted((a, b) => b[1] - a[1]);
  return { total: rules.reduce((sum, [, n]) => sum + n, 0), top: rules.slice(0, 5) };
}

const table = (head, rows) =>
  [
    `| ${head.join(" | ")} |`,
    `| ${head.map(() => "---").join(" | ")} |`,
    ...rows.map((r) => `| ${r.join(" | ")} |`),
  ].join("\n");

function gitSection(git) {
  if (git.total === 0) return "## Git\n\nChưa có dữ liệu git.";
  return [
    `## Git (${git.total} commit, ${git.from} → ${git.to})`,
    table(["Loại", "Số commit"], git.byType),
    table(["Người", "Số commit"], git.byAuthor),
    `Commit \`fix\`: ${git.fixes} (${ratio(git.fixes, git.total)}). Revert: ${git.reverts}.`,
  ].join("\n\n");
}

function suppressionSection(now, history) {
  const rows = history.map(([date, total]) => [date, total]);
  return [
    `## Lỗi lint cũ còn treo (\`eslint-suppressions.json\`): ${now.total}`,
    table(["Luật", "Số lỗi"], now.top),
    rows.length > 0 ? table(["Ngày commit", "Tổng"], rows) : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

function taskSection(tasks) {
  if (tasks.total === 0)
    return "## Task (`memory log-task`)\n\nChưa có telemetry: chưa ai ghi `npm run memory -- log-task`.";
  return [
    `## Task (\`memory log-task\`): ${tasks.total}`,
    table(
      ["Chỉ số", "Giá trị"],
      [
        [
          "Pass `npm run check` lần đầu",
          `${tasks.firstPass} (${ratio(tasks.firstPass, tasks.total)})`,
        ],
        ["Vòng sửa lại trung bình", (tasks.rework / tasks.total).toFixed(2)],
        [
          "Task mức 2–3 có reviewer",
          `${tasks.riskyReviewed}/${tasks.risky} (${ratio(tasks.riskyReviewed, tasks.risky)})`,
        ],
      ],
    ),
    table(["Mức", "Task"], tasks.byTier),
    table(["Công cụ", "Task"], tasks.byTool),
  ].join("\n\n");
}

function turnSection(events) {
  const turns = events.filter((e) => e.kind === "turn");
  const runs = events.filter((e) => e.kind === "subagent");
  const byTool = [...groupBy(turns, (e) => e.tool).entries()].map(([tool, items]) => [
    tool,
    items.length,
    new Set(items.map((e) => e.session)).size,
    items.filter((e) => e.mode === "dieu-phoi").length,
  ]);
  const byRole = [...groupBy(runs, (e) => e.agent).entries()].map(([role, items]) => [
    role,
    items.length,
    Math.round(items.reduce((sum, e) => sum + (e.seconds ?? 0), 0) / items.length),
  ]);
  const missing = [...TOOLS].filter((tool) => !turns.some((e) => e.tool === tool));
  return [
    "## Hook đo lượt",
    turns.length > 0
      ? table(["Công cụ", "Lượt", "Phiên", "Lượt có giao việc"], byTool)
      : "Chưa có telemetry.",
    runs.length > 0 ? table(["Vai", "Lần chạy", "Giây trung bình"], byRole) : "",
    missing.length > 0 ? `Chưa có telemetry từ: ${missing.join(", ")}.` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

function peopleSection(events) {
  const rows = [...groupBy(events, (e) => e.who ?? "chưa rõ").entries()].map(([who, items]) => [
    who,
    new Set(items.filter((e) => e.kind === "task").map((e) => e.task_id)).size,
    items.filter((e) => e.kind === "turn").length,
    [...new Set(items.map((e) => e.tool).filter((tool) => TOOLS.has(tool)))].join(", ") || "—",
  ]);
  return [
    "## Theo người",
    rows.length > 0 ? table(["Người", "Task", "Lượt", "Công cụ"], rows) : "Chưa có telemetry.",
    "Người chưa có dòng nào: chưa chạy `npm run memory -- export` và commit file của mình.",
  ].join("\n\n");
}

/** The whole Markdown report. `range` names the period of the events file. */
export function markdownReport({ events, git, suppressions, suppressionHistory, generatedAt }) {
  const times = events
    .map((e) => e.t)
    .filter(Boolean)
    .toSorted();
  const range =
    times.length > 0 ? `${times[0].slice(0, 10)} → ${times.at(-1).slice(0, 10)}` : "chưa có";
  return [
    "# Báo cáo quy trình làm việc với AI",
    `Sinh lúc ${generatedAt}. Telemetry (\`docs/memory/telemetry/*.jsonl\` của cả nhóm và \`.events.jsonl\` máy này): ${range}, ${events.length} sự kiện.`,
    gitSection(git),
    suppressionSection(suppressions, suppressionHistory),
    taskSection(taskStats(events)),
    turnSection(events),
    peopleSection(events),
  ].join("\n\n");
}
