// Text models a tracked platform offers that the calculator doesn't list and nobody has decided on yet.
// The weekly What's New job puts the list in a GitHub issue, so a model stays visible until a person decides.
// Nothing is added without a decision.
//
// Usage: node scripts/model-candidates.mjs [--out file]    list candidates (the file is empty when there are none)
//        node scripts/model-candidates.mjs --add a,b       add models to site/pricing.json and record the decision
//        node scripts/model-candidates.mjs --skip a,b --why "reason"   record that they stay out
//        node scripts/model-candidates.mjs --hold a,b --why "reason"   not yet; they stay on the weekly list
// The reason is public: What's New shows it next to the model.
import fs from "node:fs/promises";
import path from "node:path";
import { indexLiteLLM, normBase, prettyName, passed, PLATFORM_NAMES } from "./whats-new.mjs";
import { SOURCES, fetchSource, index, norm } from "./update-benchmarks.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PRICING = path.join(ROOT, "site/pricing.json"), DECISIONS = path.join(ROOT, "data/model-decisions.json");
const ORDER = Object.keys(PLATFORM_NAMES);
const SOURCE_URL = {
  Anthropic: "https://claude.com/pricing", OpenAI: "https://developers.openai.com/api/docs/pricing",
  Google: "https://ai.google.dev/gemini-api/docs/pricing", Amazon: "https://aws.amazon.com/bedrock/pricing/",
  Microsoft: "https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing", Meta: "https://cloud.google.com/vertex-ai/generative-ai/pricing",
};
const TIER_GAP = { Frontier: 6, Balanced: 18 }; // same bands as tierOf() in page.src.html
const RETIRING_DAYS = 90;

// "claude-opus-5-6" -> {family: "claude-opus", version: [5, 6]}
export function family(base) {
  const parts = base.split("-"), isNum = p => /^\d+o?$/.test(p);
  return { family: parts.filter(p => !isNum(p)).join("-"), version: parts.filter(isNum).map(p => parseInt(p, 10)) };
}
const newer = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0); return false; };
const near = (a, b) => a != null && b != null && Math.abs(a - b) <= Math.max(1e-6, b * 0.01);
const soon = (d, today) => d && (new Date(d) - new Date(today)) / 864e5 < RETIRING_DAYS;

// scores: Map from normalized model name to {score}, or null when the source couldn't be read.
export function candidates({ pricing, lite, decisions = {}, scores = null, today = new Date().toISOString().slice(0, 10) }) {
  const idx = indexLiteLLM(lite);
  const listed = pricing.models.map(m => ({ name: m.name, base: normBase(m.altKey || m.id) }));
  const skipBases = new Set([...listed.map(m => m.base), ...Object.keys(decisions).filter(b => decisions[b].decision !== "hold")]);
  const all = new Map();
  for (const [key, f] of Object.entries(idx.firstParty)) if (!all.has(f.base)) all.set(f.base, { key, ...f, name: prettyName(key) });
  const top = scores ? Math.max(...pricing.models.map(m => scores.get(norm(m.name))?.score ?? -Infinity)) : null;
  const out = [];
  for (const c of all.values()) {
    if (skipBases.has(c.base)) continue;
    const slots = Object.entries(idx.byBase.get(c.base) || {}).filter(([p, e]) => ORDER.includes(p) && !passed(e.deprecation));
    if (!slots.length) continue; // not on a platform the calculator covers
    const platforms = ORDER.filter(p => slots.some(([q, e]) => q === p && near(e.pin, c.pin) && near(e.pout, c.pout)));
    const otherPrice = slots.filter(([p]) => !platforms.includes(p)).map(([p]) => p);
    const score = scores?.get(norm(c.name))?.score ?? null;
    const tier = score == null || !isFinite(top) ? null : score >= top - TIER_GAP.Frontier ? "Frontier" : score >= top - TIER_GAP.Balanced ? "Balanced" : "Fast";
    const me = family(c.base);
    const next = [...listed, ...all.values()].find(o => { const f = family(o.base); return f.family === me.family && newer(f.version, me.version); });
    let pick, why;
    if (slots.every(([, e]) => soon(e.deprecation, today))) { pick = "Skip"; why = `retires within ${RETIRING_DAYS} days everywhere it's offered`; }
    else if (next) { pick = "Skip"; why = `a newer version exists (${next.name})`; }
    else if (!platforms.length) { pick = "Hold"; why = "platform prices differ from the vendor's list price"; }
    else if (score == null) { pick = "Hold"; why = scores ? "no independent benchmark score yet" : "benchmark scores couldn't be read this week"; }
    else { pick = "Add"; why = `newest of its line, with an independent score (${tier} tier)`; }
    const e = lite[c.key];
    const cacheFactor = typeof e.cache_read_input_token_cost === "number" ? +(e.cache_read_input_token_cost / e.input_cost_per_token).toFixed(3) : 1;
    out.push({ base: c.base, key: c.key, name: c.name, vendor: c.vendor, pin: c.pin, pout: c.pout, cacheFactor, platforms, otherPrice, score, tier, pick, why });
  }
  const rank = { Add: 0, Hold: 1, Skip: 2 };
  return out.sort((a, b) => rank[a.pick] - rank[b.pick] || a.vendor.localeCompare(b.vendor) || a.name.localeCompare(b.name));
}

export function toMarkdown(list) {
  if (!list.length) return "";
  const names = ps => ps.map(p => PLATFORM_NAMES[p]).join(", ");
  const table = rows => ["| Model | Vendor | Price per 1M (in / out) | Score | Platforms | Why | Id |", "|---|---|---|---|---|---|---|",
    ...rows.map(c => `| ${c.name} | ${c.vendor} | $${c.pin} / $${c.pout} | ${c.score == null ? "none" : c.score.toFixed(1)} | ${names(c.platforms) || "none at list price"}${c.otherPrice.length ? ` (other price on ${names(c.otherPrice)})` : ""} | ${c.why} | \`${c.base}\` |`)];
  const L = ["These models are on a platform the calculator covers but aren't in it. Nothing is added until a person decides. The list is rewritten every Monday.", ""];
  for (const [pick, title] of [["Add", "Suggested: add"], ["Hold", "Suggested: hold"]]) {
    const rows = list.filter(c => c.pick === pick);
    if (rows.length) L.push(`## ${title}`, "", ...table(rows), "");
  }
  const skip = list.filter(c => c.pick === "Skip");
  if (skip.length) L.push("<details>", `<summary>Suggested: skip (${skip.length})</summary>`, "", ...table(skip), "", "</details>", "");
  L.push("To record a decision: `node scripts/model-candidates.mjs --add <id>,<id>` or `--skip`/`--hold <id>,<id> --why \"reason\"` (see README, Adding new models).");
  return L.join("\n") + "\n";
}

// Adds a candidate next to the model it follows (same line, otherwise the end of its vendor's group).
export function addModel(pricing, c, today) {
  const entry = { id: c.base, name: c.name, vendor: c.vendor, tier: c.tier || "Balanced", platforms: c.platforms, prices: { pin: c.pin, pout: c.pout },
    cacheFactor: c.cacheFactor, conf: "Medium", verifiedOn: today, sourceUrl: SOURCE_URL[c.vendor], note: "", altKey: c.key, method: "second-source" };
  const fam = family(c.base).family;
  let at = pricing.models.findIndex(m => family(normBase(m.altKey || m.id)).family === fam);
  if (at < 0) at = pricing.models.findLastIndex(m => m.vendor === c.vendor) + 1 || pricing.models.length;
  pricing.models.splice(at, 0, entry);
  return entry;
}

async function main() {
  const args = process.argv.slice(2), opt = f => (args.includes(f) ? args[args.indexOf(f) + 1] : null);
  const ids = f => (opt(f) || "").split(",").map(s => s.trim()).filter(Boolean);
  const today = new Date().toISOString().slice(0, 10);
  const pricing = JSON.parse(await fs.readFile(PRICING, "utf8"));
  const decisions = JSON.parse(await fs.readFile(DECISIONS, "utf8").catch(() => "{}"));
  const res = await fetch(pricing.secondarySource.raw);
  if (!res.ok) throw new Error(`second source: HTTP ${res.status}`);
  const lite = await res.json();
  if (Object.keys(lite).length < 500) throw new Error("second source looks incomplete; stopping");
  let scores = null;
  try { scores = index(await fetchSource("eci", SOURCES.eci)); } catch (e) { console.error(`Benchmark scores could not be read: ${e.message}`); }
  const list = candidates({ pricing, lite, decisions, scores, today });
  const add = ids("--add"), skip = ids("--skip"), hold = ids("--hold"), why = opt("--why");
  if ((skip.length || hold.length) && !why) throw new Error("--skip and --hold need --why \"reason\"");
  if (add.length || skip.length || hold.length) {
    for (const id of [...add, ...skip, ...hold]) if (!list.some(c => c.base === id)) throw new Error(`${id} is not on the list`);
    for (const id of add) { console.log("Added", JSON.stringify(addModel(pricing, list.find(c => c.base === id), today))); decisions[id] = { decision: "add", on: today }; }
    for (const [ids, decision] of [[skip, "skip"], [hold, "hold"]]) for (const id of ids) { console.log(decision, id); decisions[id] = { decision, on: today, why }; }
    if (add.length) await fs.writeFile(PRICING, JSON.stringify(pricing, null, 2) + "\n");
    await fs.writeFile(DECISIONS, JSON.stringify(decisions, null, 1) + "\n");
    return;
  }
  const md = toMarkdown(list);
  if (opt("--out")) await fs.writeFile(opt("--out"), md);
  console.log(md || "No models are waiting for a decision.");
}
if (import.meta.url === `file://${process.argv[1]}`) await main();
