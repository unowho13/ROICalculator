// Weekly benchmark refresh for the model comparison chart in step 3.
// Pulls independent public scores and matches them to the text models in site/pricing.json.
//   Epoch Capabilities Index (CSV, CC BY 4.0)       -> "All tasks"
//   LMArena leaderboard dataset (Hugging Face, CC BY 4.0) -> one arena per action
// A source that fails or looks wrong keeps last week's scores and sends the update to a person for review.
//
// Usage: node scripts/update-benchmarks.mjs [--dry-run] [--fixtures test/fixtures/bench]
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const DRY = args.includes("--dry-run");
const FIX = args.includes("--fixtures") ? args[args.indexOf("--fixtures") + 1] : null;
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "site/benchmarks.json");
const REPORT = path.join(ROOT, "benchmarks-report.md");
const today = new Date().toISOString().slice(0, 10);

const HF = "https://datasets-server.huggingface.co/filter?dataset=lmarena-ai/leaderboard-dataset&split=latest&where=%22category%22%3D%27overall%27";
export const SOURCES = {
  eci:    {kind: "epoch", name: "Epoch Capabilities Index", by: "Epoch AI", unit: "Capability index", license: "CC BY 4.0", url: "https://epoch.ai/benchmarks/eci", data: "https://epoch.ai/data/eci_scores.csv"},
  text:   {kind: "arena", config: "text_style_control", field: "rating", name: "LMArena Text", by: "LMArena", unit: "Arena rating", license: "CC BY 4.0", url: "https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset"},
  doc:    {kind: "arena", config: "document", field: "rating", name: "LMArena Document", by: "LMArena", unit: "Arena rating", license: "CC BY 4.0", url: "https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset"},
  agent:  {kind: "arena", config: "agent", field: "score", name: "LMArena Agent Arena", by: "LMArena", unit: "Agent score", license: "CC BY 4.0", url: "https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset"},
  vision: {kind: "arena", config: "vision", field: "rating", name: "LMArena Vision", by: "LMArena", unit: "Arena rating", license: "CC BY 4.0", url: "https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset"},
  webdev: {kind: "arena", config: "webdev", field: "rating", name: "LMArena WebDev", by: "LMArena", unit: "Arena rating", license: "CC BY 4.0", url: "https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset"}
};
const MIN_ROWS = 5;

// "Claude Opus 5.5 (High)" -> "claude opus 5.5"; reasoning-effort variants collapse to one model.
export const norm = s => String(s || "").toLowerCase().replace(/\([^)]*\)/g, " ").replace(/\bpreview\b/g, " ").replace(/[‐-―]/g, "-").replace(/\s+/g, " ").trim();

function parseCSV(text){
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift().map(h => h.trim().toLowerCase());
  return rows.filter(r => r.length > 1).map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

async function getText(url, fixture){
  if (FIX) return fs.readFileSync(path.join(FIX, fixture), "utf8");
  const r = await fetch(url, {headers: {"user-agent": "ai-roi-calculator-benchmark-check"}});
  if (!r.ok) throw new Error(`HTTP ${r.status} from ${url}`);
  return r.text();
}

// Returns [{names:[...], score, date}]
export async function fetchSource(key, s){
  if (s.kind === "epoch") {
    const rows = parseCSV(await getText(s.data, "eci_scores.csv"));
    return rows.map(r => ({names: [r["display name"], r["model"]].filter(Boolean), score: parseFloat(r["eci"]), date: null}))
      .filter(r => isFinite(r.score));
  }
  const out = [];
  for (let offset = 0; offset < 5000; offset += 100) {
    const j = JSON.parse(await getText(`${HF}&config=${s.config}&offset=${offset}&length=100`, `lmarena_${s.config}.json`));
    for (const {row} of j.rows || []) if (isFinite(row[s.field])) out.push({names: [row.model_name], score: row[s.field], date: row.leaderboard_publish_date || null});
    if (FIX || offset + 100 >= (j.num_rows_total || 0)) break;
  }
  return out;
}

// Best score per normalized model name (the highest reasoning setting a model is listed with).
export function index(rows){
  const m = new Map();
  for (const r of rows) for (const n of r.names) {
    const k = norm(n), cur = m.get(k);
    if (!cur || r.score > cur.score) m.set(k, {score: r.score, listed: r.names[0]});
  }
  return m;
}

const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;

async function main(){
  const pricing = JSON.parse(fs.readFileSync(path.join(ROOT, "site/pricing.json"), "utf8"));
  const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {aliases: {}, scores: {}, sources: {}};
  const aliases = prev.aliases || {};
  const next = {schema: 1, lastChecked: today, lastUpdated: prev.lastUpdated || today, aliases, sources: {}, scores: {}};
  const lines = [`# Benchmark check ${today}`, ""], problems = [];
  let changed = false;

  for (const [key, s] of Object.entries(SOURCES)) {
    const meta = {name: s.name, by: s.by, unit: s.unit, license: s.license, url: s.url};
    const old = prev.scores?.[key] || {};
    let rows;
    try { rows = await fetchSource(key, s); } catch (e) { rows = null; problems.push(`${s.name}: could not read (${e.message}). Kept last week's scores.`); }
    if (rows && rows.length < MIN_ROWS) { problems.push(`${s.name}: only ${rows.length} rows. Kept last week's scores.`); rows = null; }
    if (!rows) { next.scores[key] = old; next.sources[key] = {...meta, published: prev.sources?.[key]?.published || null, stale: true}; continue; }

    const idx = index(rows), sc = {};
    for (const m of pricing.models) {
      const names = [m.name, ...(aliases[m.id] || [])].map(norm);
      const hit = names.map(n => idx.get(n)).find(Boolean);
      if (hit) sc[m.id] = {s: round(hit.score, key === "agent" ? 4 : 2), listed: hit.listed};
    }
    const lost = Object.keys(old).filter(id => !sc[id] && pricing.models.some(m => m.id === id));
    if (Object.keys(old).length >= 4 && lost.length > Object.keys(old).length / 2) {
      problems.push(`${s.name}: ${lost.length} models lost their score at once (${lost.join(", ")}). Kept last week's scores.`);
      next.scores[key] = old; next.sources[key] = {...meta, published: prev.sources?.[key]?.published || null, stale: true}; continue;
    }
    const dates = rows.map(r => r.date).filter(Boolean).sort();
    next.scores[key] = sc;
    next.sources[key] = {...meta, published: dates.pop() || null};
    if (JSON.stringify(sc) !== JSON.stringify(old)) changed = true;
    const missing = pricing.models.filter(m => !sc[m.id]).map(m => m.name);
    lines.push(`## ${s.name}`, `${rows.length} rows read, ${Object.keys(sc).length} of ${pricing.models.length} calculator models matched.`, missing.length ? `No score: ${missing.join(", ")}.` : "Every model matched.", "");
    if (lost.length) lines.push(`Lost a score this week: ${lost.join(", ")}.`, "");
  }
  if (changed) next.lastUpdated = today;
  if (problems.length) lines.splice(2, 0, "## Needs a look", ...problems.map(p => `- ${p}`), "");
  lines.push("If a model shows no score but the source lists it under another name, add that name to `aliases` in site/benchmarks.json.");
  const report = lines.join("\n") + "\n";
  console.log(report);
  if (!DRY) { fs.writeFileSync(OUT, JSON.stringify(next, null, 1) + "\n"); fs.writeFileSync(REPORT, report); }
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `needs_review=${problems.length ? "true" : "false"}\n`);
  if (DRY && problems.length && process.env.STRICT) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1); });
