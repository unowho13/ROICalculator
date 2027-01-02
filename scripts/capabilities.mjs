// New kinds of AI work (not new models) that the ROI calculator has no action for.
// The weekly What's New job spots them, Claude drafts the unit, price and defaults, and one GitHub issue lists the
// drafts for approval. NOTHING HERE CHANGES THE CALCULATOR: Joel approves each new capability first (2027-01-02),
// mainly to keep out ones that are too specialized, and then it's built by hand with tests and the Excel workbook.
//
// Usage: node scripts/capabilities.mjs [--out file]                     list what's waiting (no Claude call, nothing saved)
//        node scripts/capabilities.mjs --spot [--out file]              look for new ones and save the drafts
//        node scripts/capabilities.mjs --approve id | --reject id --why "reason" | --live id
import fs from "node:fs/promises";
import path from "node:path";
import { record as recordCost, report as reportCost } from "./api-cost.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const FILE = path.join(ROOT, "data/capabilities.json");
const PRICING = path.join(ROOT, "site/pricing.json");
const TRACKED = /^(openai|azure|azure_ai|anthropic|gemini|vertex_ai|bedrock)/;
const BASIS = ["price", "usage", "volume", "saved"];
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const today = () => new Date().toISOString().slice(0, 10);

// Price-list modes from a tracked vendor that no registry entry claims: a kind of model we haven't seen before.
export function newModes(lite, reg) {
  const known = new Set([...reg.plumbing, ...reg.capabilities.flatMap(c => c.modes || [])]);
  const found = {};
  for (const [key, e] of Object.entries(lite)) {
    if (!e || typeof e !== "object" || key === "sample_spec" || !e.mode || known.has(e.mode) || !TRACKED.test(e.litellm_provider || "")) continue;
    (found[e.mode] ||= []).push(key);
  }
  return Object.entries(found).map(([mode, models]) => ({ mode, models: models.slice(0, 5) }));
}

// Adds Claude's drafts as "proposed". A name already in the registry is ignored, whatever its status, and a figure
// whose page the search didn't return is marked as an estimate.
export function addDrafts(reg, drafts, urls, modes = [], on = today()) {
  const have = new Set(reg.capabilities.flatMap(c => [c.id, slug(c.name)])), claimed = new Set(reg.capabilities.flatMap(c => c.modes || []));
  const spotted = new Set(modes.map(m => m.mode)), added = [];
  for (const { name, mode, ...draft } of drafts) {
    const id = slug(name);
    if (!id || have.has(id)) continue;
    for (const k of BASIS) if (!draft[k].url || !urls.has(draft[k].url)) { draft[k].basis = "estimate"; delete draft[k].url; }
    const entry = { id, name, status: "proposed", on, draft };
    if (mode && spotted.has(mode) && !claimed.has(mode)) { entry.modes = [mode]; claimed.add(mode); }
    have.add(id); reg.capabilities.push(entry); added.push(entry);
  }
  return added;
}

export function decide(reg, id, status, why, on = today()) {
  const c = reg.capabilities.find(x => x.id === id);
  if (!c) throw new Error(`${id} is not in data/capabilities.json`);
  if (status === "rejected" && !why) throw new Error('--reject needs --why "reason"');
  Object.assign(c, { status, on }, why ? { why } : {});
  return c;
}

export function toMarkdown(reg, undrafted = []) {
  const cell = s => String(s).replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
  const val = f => `${cell(f.value)} (${f.basis === "sourced" && f.url ? `[source](${f.url})` : f.url ? `estimate; [context](${f.url})` : "estimate"})`;
  const waiting = reg.capabilities.filter(c => c.status === "proposed"), approved = reg.capabilities.filter(c => c.status === "approved");
  if (!waiting.length && !approved.length && !undrafted.length) return "";
  const L = ["New kinds of AI work the ROI calculator has no action for. Nothing is added until it's approved. Reply with the ones to add, and the ones that are too specialized.", ""];
  if (waiting.length) {
    L.push("## Waiting for approval", "");
    for (const c of waiting) {
      const d = c.draft;
      L.push(`### ${cell(c.name)}`, "", `${cell(d.what)}. Spotted ${c.on}.${c.issue ? ` Backlog: #${c.issue}.` : ""}`, "", "| | Draft |", "|---|---|",
        `| Too specialized? | ${cell(d.fit)} |`, `| Billed by | ${cell(d.unit)} |`, `| Price | ${val(d.price)} |`, `| Typical use | ${val(d.usage)} |`,
        `| Volume | ${val(d.volume)} |`, `| Minutes saved | ${val(d.saved)} |`, `| Cost each | ${cell(d.costEach)} |`, `| Math | ${cell(d.math)} |`, "");
    }
  }
  if (approved.length) L.push("## Approved, not built yet", "", ...approved.map(c => `- ${cell(c.name)}${c.issue ? ` (#${c.issue})` : ""}`), "");
  if (undrafted.length) L.push("## Spotted in the price list, no draft yet", "", ...undrafted.map(m => `- \`${m.mode}\`: ${m.models.join(", ")}`), "");
  L.push("How this works: README, Adding new capabilities.");
  return L.join("\n") + "\n";
}

async function spot(reg, modes) {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic();
  const known = reg.capabilities.map(c => `- ${c.name} (${c.status})`).join("\n");
  const must = modes.length ? `\n\nAlways cover these, which just appeared in a model price list:\n${modes.map(m => `- "${m.mode}": ${m.models.join(", ")}`).join("\n")}` : "";
  const ask = `Today is ${today()}. A public calculator estimates the cost and time saved of AI agents that ordinary companies build. It already knows these kinds of AI work, whatever their status:\n${known}\n\nSearch the web for a genuinely new KIND of AI work that OpenAI, Anthropic, Google, Microsoft or Amazon made available through an API in about the last 30 days and that isn't on the list, even under another name. A new model for known work doesn't count. Most weeks the right answer is none. Propose at most 2.${must}\n\nFor each, give: what it does; whether many companies would use it or it's too specialized, and why; how it's billed; the vendor's list price; typical usage per task; a modest monthly volume; human minutes saved per task; and the cost per task worked out from those. Give the page for every figure that has one, and say plainly when a figure is your own estimate. Don't present a vendor's time-saving claim as fact.`;
  const res = await client.messages.stream({ model: "claude-opus-5-5", max_tokens: 16000, output_config: { effort: "medium" },
    tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 6 + 3 * modes.length }], messages: [{ role: "user", content: ask }] }).finalMessage();
  recordCost("spot new capabilities (web search)", res);
  if (res.stop_reason !== "end_turn") throw new Error(`research stopped early: ${res.stop_reason}`);
  const urls = new Set();
  for (const b of res.content) if (b.type === "web_search_tool_result" && Array.isArray(b.content)) b.content.forEach(r => r.url && urls.add(r.url));
  const notes = res.content.filter(b => b.type === "text").map(b => b.text).join("\n");
  const text = { type: "string" };
  const figure = { type: "object", additionalProperties: false, required: ["value", "basis", "url"], properties: { value: text, basis: { type: "string", enum: ["sourced", "estimate"] }, url: { type: ["string", "null"] } } };
  const props = { name: text, mode: { type: ["string", "null"], description: "The price-list mode it covers, if one was given" }, what: text, unit: text, fit: text, price: figure, usage: figure, volume: figure, saved: figure, costEach: text, math: { type: "string", description: "How the cost is worked out, as volume × units × price" } };
  const schema = { type: "object", additionalProperties: false, required: ["capabilities"], properties: { capabilities: { type: "array", items: { type: "object", additionalProperties: false, required: Object.keys(props), properties: props } } } };
  const res2 = await client.messages.create({ model: "claude-opus-5-5", max_tokens: 8000, output_config: { effort: "low", format: { type: "json_schema", schema } },
    messages: [{ role: "user", content: `Turn these research notes into the JSON fields, with an empty list if they propose nothing. Use only what the notes say. Plain, short sentences.\n\n<notes>\n${notes}\n</notes>` }] });
  recordCost("format capability drafts", res2);
  if (res2.stop_reason !== "end_turn") throw new Error(`formatting stopped early: ${res2.stop_reason}`);
  return { drafts: JSON.parse(res2.content.filter(b => b.type === "text").map(b => b.text).join("")).capabilities, urls };
}

async function main() {
  const args = process.argv.slice(2), opt = f => (args.includes(f) ? args[args.indexOf(f) + 1] : null);
  const reg = JSON.parse(await fs.readFile(FILE, "utf8"));
  const save = () => fs.writeFile(FILE, JSON.stringify(reg, null, 1) + "\n");
  for (const [flag, status] of [["--approve", "approved"], ["--reject", "rejected"], ["--live", "live"]])
    if (args.includes(flag)) { console.log(JSON.stringify(decide(reg, opt(flag), status, opt("--why")))); await save(); return; }
  const pricing = JSON.parse(await fs.readFile(PRICING, "utf8"));
  const res = await fetch(pricing.secondarySource.raw);
  if (!res.ok) throw new Error(`second source: HTTP ${res.status}`);
  const lite = await res.json();
  if (Object.keys(lite).length < 500) throw new Error("second source looks incomplete; stopping");
  if (args.includes("--spot")) {
    // A failed Claude call still leaves the price-list findings in the issue.
    try { const modes = newModes(lite, reg), { drafts, urls } = await spot(reg, modes); if (addDrafts(reg, drafts, urls, modes).length) await save(); }
    catch (e) { console.error(`::warning::No capability drafts this week: ${e.message}`); }
    reportCost("New capabilities");
  }
  const md = toMarkdown(reg, newModes(lite, reg));
  if (opt("--out")) await fs.writeFile(opt("--out"), md);
  console.log(md || "No capabilities are waiting for a decision.");
}
if (import.meta.url === `file://${process.argv[1]}`) await main();
