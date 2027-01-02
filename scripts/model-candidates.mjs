// Text models a tracked platform offers that the calculator doesn't list and nobody has decided on yet.
// The weekly What's New job puts the list in a GitHub issue, so a model stays visible until a person decides.
// Weekly rule (Joel, 2027-01-02): with --auto, the job adds a model by itself when it is the newest of its line
// and has an independent score, or when it is a new release (first seen in the last NEW_DAYS days) that follows a
// model the calculator already lists, so scores usually arrive within weeks. Older models with no score are held
// automatically. Skips (superseded, retiring) need no decision. A person can still --add/--skip/--hold by hand.
//
// Usage: node scripts/model-candidates.mjs [--out file]    list candidates (the file is empty when there are none)
//        node scripts/model-candidates.mjs --auto [--out file]   apply the weekly rule, then list what's left
//        node scripts/model-candidates.mjs --add a,b       add models to site/pricing.json and record the decision
//        node scripts/model-candidates.mjs --skip a,b --why "reason"   record that they stay out
//        node scripts/model-candidates.mjs --hold a,b --why "reason"   not yet; they stay on the weekly list
// The reason is public: What's New shows it next to the model.
import fs from "node:fs/promises";
import path from "node:path";
import { indexLiteLLM, normBase, prettyName, passed, PLATFORM_NAMES, TOO_NARROW } from "./whats-new.mjs";
import { SOURCES, fetchSource, index, norm } from "./update-benchmarks.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PRICING = path.join(ROOT, "site/pricing.json"), DECISIONS = path.join(ROOT, "data/model-decisions.json");
const FIRST_SEEN = path.join(ROOT, "data/model-first-seen.json"); // base -> date the weekly list first saw it
const NEW_DAYS = 21;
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
export const newer = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0); return false; };
const near = (a, b) => a != null && b != null && Math.abs(a - b) <= Math.max(1e-6, b * 0.01);
const soon = (d, today) => d && (new Date(d) - new Date(today)) / 864e5 < RETIRING_DAYS;

// scores: Map from normalized model name to {score}, or null when the source couldn't be read.
export function candidates({ pricing, lite, decisions = {}, scores = null, firstSeen = {}, today = new Date().toISOString().slice(0, 10) }) {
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
    if (TOO_NARROW.has(c.area)) { pick = "Skip"; why = `too specialized (${c.area})`; }
    else if (slots.every(([, e]) => soon(e.deprecation, today))) { pick = "Skip"; why = `retires within ${RETIRING_DAYS} days everywhere it's offered`; }
    else if (next) { pick = "Skip"; why = `a newer version exists (${next.name})`; }
    else if (c.kind === "capability") { pick = "Note"; why = `${c.area} model; not a text model the calculator can offer as a choice, so it's pointed out, not added`; }
    else if (!platforms.length) { pick = "Hold"; why = "platform prices differ from the vendor's list price"; }
    else if (c.kind === "specialty") { pick = "Add"; why = `specialty model (${c.area}), newest of its line; offered as an option, never the recommended model`; }
    else if (score == null) {
      const isNew = (new Date(today) - new Date(firstSeen[c.base] || today)) / 864e5 <= NEW_DAYS;
      const prev = listed.find(o => { const f = family(o.base); return f.family === me.family && newer(me.version, f.version); });
      if (!scores) { pick = "Hold"; why = "benchmark scores couldn't be read this week"; }
      else if (isNew && prev) { pick = "Add"; why = `new release that follows ${prev.name}, already in the calculator; independent scores usually follow within weeks`; c.followTier = pricing.models.find(m => m.name === prev.name)?.tier; }
      else { pick = "Hold"; why = isNew ? "new model line with no independent score yet; added automatically once it has one" : "no independent benchmark score yet"; }
    }
    else { pick = "Add"; why = `newest of its line, with an independent score (${tier} tier)`; }
    const e = lite[c.key];
    const cacheFactor = typeof e.cache_read_input_token_cost === "number" ? +(e.cache_read_input_token_cost / e.input_cost_per_token).toFixed(3) : 1;
    out.push({ base: c.base, key: c.key, name: c.name, vendor: c.vendor, pin: c.pin, pout: c.pout, cacheFactor, platforms, otherPrice, score, tier: tier || c.followTier || null, pick, why, kind: c.kind || "general", area: c.area || null, textOnly: !e.supports_vision, noComputerUse: !e.supports_computer_use });
  }
  const rank = { Add: 0, Hold: 1, Note: 2, Skip: 3 };
  return out.sort((a, b) => rank[a.pick] - rank[b.pick] || a.vendor.localeCompare(b.vendor) || a.name.localeCompare(b.name));
}

export function toMarkdown(list, added = []) {
  if (!list.length && !added.length) return "";
  const names = ps => ps.map(p => PLATFORM_NAMES[p]).join(", ");
  const table = rows => ["| Model | Vendor | Price per 1M (in / out) | Score | Platforms | Why | Id |", "|---|---|---|---|---|---|---|",
    ...rows.map(c => `| ${c.name} | ${c.vendor} | $${c.pin} / $${c.pout} | ${c.score == null ? "none" : c.score.toFixed(1)} | ${names(c.platforms) || "none at list price"}${c.otherPrice.length ? ` (other price on ${names(c.otherPrice)})` : ""} | ${c.why} | \`${c.base}\` |`)];
  const L = ["These models are on a platform the calculator covers but aren't in it. The weekly job adds scored models and newsworthy new releases by itself and holds the rest until they have an independent score (README, Adding new models). The list is rewritten every Monday; nothing here needs an answer unless you want to override a pick.", ""];
  if (added.length) L.push("## Added automatically this week", "", ...table(added), "");
  for (const [pick, title] of [["Add", "Suggested: add"], ["Hold", "Held automatically"], ["Note", "Capabilities the calculator doesn't offer as a model choice (pointed out, not added)"]]) {
    const rows = list.filter(c => c.pick === pick);
    if (rows.length) L.push(`## ${title}`, "", ...table(rows), "");
  }
  const skip = list.filter(c => c.pick === "Skip");
  if (skip.length) L.push("<details>", `<summary>Suggested: skip (${skip.length})</summary>`, "", ...table(skip), "", "</details>", "");
  L.push("To override a pick: `node scripts/model-candidates.mjs --add <id>,<id>` or `--skip`/`--hold <id>,<id> --why \"reason\"`. Every decision is logged in data/model-decisions.json (see README, Adding new models).");
  return L.join("\n") + "\n";
}

// Adds a candidate next to the model it follows (same line, otherwise the end of its vendor's group).
export function addModel(pricing, c, today) {
  const entry = { id: c.base, name: c.name, vendor: c.vendor, tier: c.tier || "Balanced", platforms: c.platforms, prices: { pin: c.pin, pout: c.pout },
    cacheFactor: c.cacheFactor, conf: "Medium", verifiedOn: today, sourceUrl: SOURCE_URL[c.vendor], note: "", altKey: c.key, method: "second-source" };
  if (c.textOnly) entry.textOnly = true; // not recommended when Analyze an image is on
  if (c.noComputerUse) entry.noComputerUse = true; // nor when Use a computer or website is on
  if (c.kind === "specialty") {
    entry.specialty = c.area;
    entry.note = `Specialty model (${c.area}): listed as an option, never the recommended model. Access may need the vendor's approval.`;
  }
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
  const firstSeen = JSON.parse(await fs.readFile(FIRST_SEEN, "utf8").catch(() => "{}"));
  let list = candidates({ pricing, lite, decisions, scores, firstSeen, today });
  for (const c of list) firstSeen[c.base] ??= today;
  if (!args.includes("--dry-run")) await fs.writeFile(FIRST_SEEN, JSON.stringify(Object.fromEntries(Object.entries(firstSeen).sort()), null, 1) + "\n");
  let added = [];
  if (args.includes("--auto")) {
    added = list.filter(c => c.pick === "Add");
    for (const c of added) { console.log("Auto-added", JSON.stringify(addModel(pricing, c, today))); decisions[c.base] = { decision: "add", on: today, auto: true, why: c.why }; }
    if (added.length) { await fs.writeFile(PRICING, JSON.stringify(pricing, null, 2) + "\n"); await fs.writeFile(DECISIONS, JSON.stringify(decisions, null, 1) + "\n"); }
    list = list.filter(c => c.pick !== "Add");
    if (process.env.GITHUB_OUTPUT) await fs.appendFile(process.env.GITHUB_OUTPUT, `added=${added.length}\n`);
  }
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
  const md = toMarkdown(list, added);
  if (opt("--out")) await fs.writeFile(opt("--out"), md);
  console.log(md || "No models are waiting for a decision.");
}
if (import.meta.url === `file://${process.argv[1]}`) await main();
