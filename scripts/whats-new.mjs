// Weekly "What's New in AI Models" Insight. Runs on Mondays after the benchmark and price checks.
//
// 1. Second-source check for every vendor and platform: reads LiteLLM's open-source model price list
//    (the same list the price check uses to confirm prices) and finds
//      - new models from the vendors the site tracks (Anthropic, OpenAI, Google, Amazon, Meta, Microsoft),
//        including ones whose vendor pricing page the price check can't read (Google, AWS);
//      - models the calculator already lists that a tracked platform (Foundry, GitHub Copilot, Bedrock,
//        Vertex/Gemini API, OpenAI API, Claude API) has added or retired.
//    A platform is added to a model only when that platform's list price matches the calculator's price;
//    otherwise the difference is reported for a person. A platform is removed only when LiteLLM shows the
//    model's retirement date on that platform has passed; a model that is simply missing is reported, not removed.
// 2. Compares this week's site/pricing.json and site/benchmarks.json with last week's snapshot
//    (data/whats-new-state.json): price changes and capability score changes.
// 3. Asks Claude (with web search) for a short, sourced summary and early consensus on each new model,
//    and whether Copilot Studio's model list changed. Skipped without ANTHROPIC_API_KEY or with --no-ai.
// 4. Writes this week's edition to data/whats-new/<date>.md and rebuilds insights/whats-new-in-ai-models.md
//    (latest edition on top, the previous ones below). python3 build.py then renders the page.
//
// Usage: node scripts/whats-new.mjs [--dry-run] [--fixtures dir] [--no-ai] [--init] [--compose-only] [--date YYYY-MM-DD]
//   --init          record today's state as the baseline without writing an edition (first run)
//   --compose-only  rebuild the Insight from the edition files without checking anything
import fs from "node:fs/promises";
import path from "node:path";
import { section as specializedSection } from "./specialized.mjs";
import { record as recordCost, report as reportCost } from "./api-cost.mjs";

const args = process.argv.slice(2);
const flag = f => args.includes(f);
const opt = f => (args.includes(f) ? args[args.indexOf(f) + 1] : null);
const DRY = flag("--dry-run"), INIT = flag("--init"), COMPOSE = flag("--compose-only");
const FIXTURES = opt("--fixtures");
const NO_AI = flag("--no-ai") || !!FIXTURES || !process.env.ANTHROPIC_API_KEY;
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const today = opt("--date") || new Date().toISOString().slice(0, 10);
const P = f => path.join(ROOT, f);
const STATE = P("data/whats-new-state.json"), EDITIONS = P("data/whats-new"), POST = P("insights/whats-new-in-ai-models.md");
const KEEP_EDITIONS = 8; // editions shown on the page; older ones stay in data/whats-new and git history

const readJSON = async f => JSON.parse(await fs.readFile(f, "utf8"));
const exists = f => fs.access(f).then(() => true, () => false);
const longDate = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const money = v => (v == null ? "?" : Number.isInteger(+v) ? `$${v}` : v < 0.1 ? `$${+(+v).toFixed(3)}` : `$${(+v).toFixed(2)}`);
export const PLATFORM_NAMES = { foundry: "Microsoft Foundry", copilotstudio: "Copilot Studio", github: "GitHub Copilot", anthropic: "Claude API", bedrock: "AWS Bedrock", openai: "OpenAI API", google: "Gemini API / Vertex AI" };
const ORDER = Object.keys(PLATFORM_NAMES);

// ---------- LiteLLM keys -> platform and model ----------
// "global.anthropic.claude-opus-5-5" -> {platform: "bedrock", base: "claude-opus-5-5"}
export function classify(key) {
  let k = key, platform = null;
  if (/^azure_ai\//.test(k) || /^azure\/[^/]+$/.test(k)) platform = "foundry";
  else if (/^github_copilot\//.test(k)) platform = "github";
  else if (/^(gemini|vertex_ai)\//.test(k)) platform = "google";
  else if (/^(bedrock(_mantle)?\/)?((global|us|eu|apac|au|jp|ca|in)\.)?(anthropic|openai|amazon|meta)\.[^/]+$/.test(k)) platform = "bedrock";
  else if (/^claude-/.test(k)) platform = "anthropic";
  else if (/^(gpt-|o\d)/.test(k)) platform = "openai";
  else if (/^meta\/[^/]+$/.test(k)) platform = "meta";
  if (!platform) return null;
  if (/^bedrock(_mantle)?\/(us-gov|[a-z]{2}-[a-z]+-\d)/.test(k)) return null; // regional or gov copies
  if (/^azure\/(us|eu|apac|us-gov)\//.test(k)) return null;
  k = k.split("/").pop().split("@")[0];
  if (platform === "bedrock" && /^(us|eu|apac|au|jp|ca|in)\./.test(key.split("/").pop())) return null; // keep the global price only
  k = k.replace(/^(global|us|eu|apac|au|jp|ca|in)\./, "").replace(/^(anthropic|openai|amazon|meta)\./, "");
  return { platform, base: normBase(k) };
}
export const normBase = s => String(s).toLowerCase().replace(/^(gemini|vertex_ai|github_copilot|azure_ai|meta)\//, "")
  .replace(/^(global|us|eu)\./, "").replace(/^(anthropic|openai|amazon|meta)\./, "").replace(/-preview$/, "").replace(/-v\d+:\d+$/, "").replace(/\./g, "-");
const per1M = v => (typeof v === "number" ? +(v * 1e6).toFixed(4) : null);
// Technical variants that are never reported: aliases, previews, dated snapshots, embeddings and the like.
const SKIP = /(latest|preview|embed|search|moderation|contributor|permissive|customtools|-fast$|\d{8}|\d{4}-\d{2}-\d{2})/i;
// Joel (2027-01-02): specialty models are reported, not filtered out. Domain models are text models tuned for one field;
// capability models do something other than general text (voice, images, transcription), which the calculator
// covers only through its own actions, so they are pointed out for a decision instead of added.
const DOMAINS = [[/cyber/i, "cybersecurity"], [/healthcare|medical/i, "healthcare"], [/law|legal/i, "legal"], [/rosalind|bio|life-?sci/i, "life sciences"], [/financ/i, "finance"], [/safeguard/i, "safety classification"]];
const CAPABILITIES = [[/tts/i, "text to speech"], [/transcribe/i, "transcription"], [/image/i, "image generation"], [/video/i, "video"], [/live|realtime|audio/i, "voice and audio"], [/computer-use/i, "computer use"], [/robotic/i, "robotics"]];
// Areas Joel ruled out as too specialized (2027-01-02, example: cell research). Reported in What's New, never added to the calculator.
export const TOO_NARROW = new Set(["life sciences"]);
// Robotics models have only been sold as previews so far, so the preview filter doesn't apply to them (Joel, 2027-01-02: report robotics).
const skipped = key => SKIP.test(/robotic/i.test(key) && !/streaming/i.test(key) ? key.replace(/-preview$/, "") : key);
export function kindOf(key) {
  const k = key.split("/").pop();
  for (const [re, area] of CAPABILITIES) if (re.test(k)) return { kind: "capability", area };
  for (const [re, area] of DOMAINS) if (re.test(k)) return { kind: "specialty", area };
  return { kind: "general", area: null };
}
const isChat = e => ["chat", "responses", undefined].includes(e.mode) && typeof e.input_cost_per_token === "number" && e.input_cost_per_token > 0;
export const passed = d => d && d <= today;
// First-party listings that reveal a vendor's new model (one per vendor, so a model shows up once).
const FIRST_PARTY = [
  { vendor: "Anthropic", re: /^claude-[a-z]+-\d/ },
  { vendor: "OpenAI", re: /^(gpt-\d|gpt-(live|realtime|audio|image)|o\d)/ },
  { vendor: "Google", re: /^gemini\/gemini-/ },
  { vendor: "Amazon", re: /^global\.amazon\./ },
  { vendor: "Meta", re: /^meta\// },
  { vendor: "Microsoft", re: /^azure_ai\/(mai|phi)-/i },
];

export function indexLiteLLM(lite) {
  const byBase = new Map(); // base -> {platform -> {pin, pout, deprecation, key}}
  const firstParty = {};    // key -> {vendor, base, pin, pout}
  for (const [key, e] of Object.entries(lite)) {
    if (!e || typeof e !== "object" || !isChat(e)) continue;
    const c = classify(key);
    if (c) {
      if (!byBase.has(c.base)) byBase.set(c.base, {});
      const slot = byBase.get(c.base);
      const cand = { pin: per1M(e.input_cost_per_token), pout: per1M(e.output_cost_per_token), deprecation: e.deprecation_date || null, key };
      // Several keys can name the same model on one platform: prefer a current, non-preview, global listing.
      const rank = x => (passed(x.deprecation) ? 4 : 0) + (/-preview/.test(x.key) ? 2 : 0) + (/global\./.test(x.key) ? -1 : 0);
      if (!slot[c.platform] || rank(cand) < rank(slot[c.platform])) slot[c.platform] = cand;
    }
    const fp = FIRST_PARTY.find(f => f.re.test(key));
    if (fp && !skipped(key) && !passed(e.deprecation_date))
      firstParty[key] = { vendor: fp.vendor, base: normBase(key), pin: per1M(e.input_cost_per_token), pout: per1M(e.output_cost_per_token), ...kindOf(key) };
  }
  return { byBase, firstParty };
}

const near = (a, b) => a != null && b != null && Math.abs(a - b) <= Math.max(1e-6, b * 0.01);

// Platform changes for models the calculator lists.
export function platformCheck(pricing, idx) {
  const out = { added: [], removed: [], review: [] };
  for (const m of pricing.models) {
    if (!m.altKey) continue;
    const seen = idx.byBase.get(normBase(m.altKey)) || {};
    for (const [p, e] of Object.entries(seen)) {
      if (!ORDER.includes(p) || m.platforms.includes(p) || passed(e.deprecation)) continue;
      if (near(e.pin, m.prices.pin) && near(e.pout, m.prices.pout)) out.added.push({ id: m.id, name: m.name, platform: p, key: e.key });
      else out.review.push({ id: m.id, name: m.name, platform: p, why: `on ${PLATFORM_NAMES[p]} at ${money(e.pin)} / ${money(e.pout)}, but the calculator uses ${money(m.prices.pin)} / ${money(m.prices.pout)} for all platforms` });
    }
    for (const p of m.platforms) {
      if (["copilotstudio", "bedrock"].includes(p) && !seen[p]) continue; // not reliably listed in LiteLLM
      const e = seen[p];
      if (e && passed(e.deprecation)) out.removed.push({ id: m.id, name: m.name, platform: p, why: `retired ${e.deprecation}` });
      else if (!e && p !== "copilotstudio") out.review.push({ id: m.id, name: m.name, platform: p, why: `no longer listed for ${PLATFORM_NAMES[p]} in the second source; check before removing` });
    }
  }
  return out;
}

function applyPlatforms(pricing, pc) {
  const byId = Object.fromEntries(pricing.models.map(m => [m.id, m]));
  for (const a of pc.added) byId[a.id].platforms = ORDER.filter(p => byId[a.id].platforms.includes(p) || p === a.platform);
  for (const r of pc.removed) byId[r.id].platforms = byId[r.id].platforms.filter(p => p !== r.platform);
}

// New models from tracked vendors since last week, with where each one can be used.
export function newModels(idx, state, pricing) {
  const known = new Set(pricing.models.map(m => normBase(m.altKey || m.id)));
  const before = state.firstParty || {};
  const found = new Map();
  for (const [key, f] of Object.entries(idx.firstParty)) {
    if (before[key] || known.has(f.base) || found.has(f.base)) continue;
    const slots = idx.byBase.get(f.base) || {};
    const where = Object.keys(slots).filter(p => ORDER.includes(p) && !passed(slots[p].deprecation)); // skip platforms that already retired it
    const kind = f.kind || "general";
    // Specialty and capability models were filtered out before 2027-01-02, so the first run lists those already on sale once, marked as such.
    found.set(f.base, { key, vendor: f.vendor, name: prettyName(key), pin: f.pin, pout: f.pout, platforms: ORDER.filter(p => where.includes(p)), kind, area: f.area || null, backlog: kind !== "general" && (!state.specialtyTracked || (f.area === "robotics" && !state.roboticsTracked)) });
  }
  return [...found.values()];
}
export const prettyName = key => key.split("/").pop().replace(/^(global|us)\.(amazon|meta)\./, "$2 ").split(/[-\s]/)
  .map(w => (/^(gpt|mai|phi)$/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(" ")
  .replace(/^(GPT|Claude [A-Z][a-z]+|Gemini) /, m => m).replace(/(\d) (\d)\b/, "$1.$2").replace(/^GPT /, "GPT-");

// Price changes on the calculator's models since last week, plus first-party list price changes.
export function priceChanges(pricing, state, idx) {
  const out = [];
  for (const m of [...pricing.models, ...pricing.imageModels, ...pricing.voiceModels]) {
    const was = state.models?.[m.id]?.prices;
    if (!was) continue;
    const ch = Object.keys(m.prices).filter(k => was[k] !== undefined && was[k] !== m.prices[k]);
    if (ch.length) out.push({ name: m.name, inCalc: true, changes: ch.map(k => ({ field: k, from: was[k], to: m.prices[k] })) });
  }
  for (const [key, f] of Object.entries(idx.firstParty)) {
    const was = state.firstParty?.[key];
    if (!was || (near(was.pin, f.pin) && near(was.pout, f.pout))) continue;
    if (pricing.models.some(m => normBase(m.altKey || "") === f.base)) continue; // already covered above
    out.push({ name: prettyName(key), inCalc: false, changes: [{ field: "pin", from: was.pin, to: f.pin }, { field: "pout", from: was.pout, to: f.pout }].filter(c => c.from !== c.to) });
  }
  return out;
}

// Epoch Capabilities Index changes for the calculator's models.
export function scoreChanges(bench, state, pricing) {
  const eci = bench.scores?.eci || {}, was = state.eci || {};
  const names = Object.fromEntries(pricing.models.map(m => [m.id, m.name]));
  const out = [];
  for (const [id, v] of Object.entries(eci)) {
    if (!names[id]) continue;
    if (was[id] == null) out.push({ name: names[id], from: null, to: v.s });
    else if (Math.abs(v.s - was[id]) >= 0.5) out.push({ name: names[id], from: was[id], to: v.s });
  }
  const ranked = Object.entries(eci).filter(([id]) => names[id]).sort((a, b) => b[1].s - a[1].s);
  return { changes: out, top: ranked.slice(0, 5).map(([id, v]) => ({ name: names[id], s: v.s, price: pricing.models.find(m => m.id === id).prices })) };
}

// ---------- research with Claude ----------
async function research(models) {
  if (NO_AI || !models.length) return { models: [], copilotStudio: null, cost: 0 };
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic();
  const list = models.map(m => `- ${m.name} (${m.vendor}; API id ${m.key}; list price ${money(m.pin)} in / ${money(m.pout)} out per 1M tokens)`).join("\n");
  const ask = `Today is ${today}. For each AI model below, search the web and write: what it is for (one sentence), when it was released, and the early consensus from independent reviewers and developers (not the vendor's own claims), in 2-3 plain sentences. Say how confident you are in the consensus (High, Medium or Low): Low when only vendor claims or one or two reviews exist. Also say which of these platforms offer it today, from vendor documentation: Microsoft Foundry, GitHub Copilot, AWS Bedrock, Gemini API or Vertex AI, OpenAI API, Claude API, Microsoft Copilot Studio. Finally, check Microsoft Learn's Copilot Studio "select agent model" page and list any model added or retired there in the last 7 days. Cite the pages you used.\n\nModels:\n${list}`;
  const stream = client.messages.stream({
    model: "claude-opus-5-5", max_tokens: 32000, output_config: { effort: "medium" },
    tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 6 + 3 * models.length }],
    messages: [{ role: "user", content: ask }],
  });
  const res = await stream.finalMessage();
  recordCost("research (web search)", res);
  if (res.stop_reason === "refusal") return { models: [], copilotStudio: null, cost: 0 };
  const urls = new Set();
  for (const b of res.content) if (b.type === "web_search_tool_result" && Array.isArray(b.content)) b.content.forEach(r => r.url && urls.add(r.url));
  const notes = res.content.filter(b => b.type === "text").map(b => b.text).join("\n");
  // Turn the notes into fixed fields. Sources must be pages the search actually returned.
  const SCHEMA = { type: "object", additionalProperties: false, required: ["models", "copilotStudio"], properties: {
    copilotStudio: { type: ["string", "null"], description: "One sentence on Copilot Studio model changes this week, or null if none" },
    models: { type: "array", items: { type: "object", additionalProperties: false,
      required: ["name", "purpose", "released", "consensus", "confidence", "platforms", "sources"], properties: {
        name: { type: "string" }, purpose: { type: "string" }, released: { type: ["string", "null"] },
        consensus: { type: "string" }, confidence: { type: "string", enum: ["High", "Medium", "Low"] },
        platforms: { type: "array", items: { type: "string", enum: Object.values(PLATFORM_NAMES) } },
        sources: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "url"], properties: { title: { type: "string" }, url: { type: "string" } } } } } } } } };
  const res2 = await client.messages.create({
    model: "claude-opus-5-5", max_tokens: 16000, output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
    messages: [{ role: "user", content: `Turn these research notes into the JSON fields. Use only what the notes say. Plain, short sentences.\n\n<notes>\n${notes}\n</notes>` }],
  });
  recordCost("format notes", res2);
  if (res2.stop_reason === "refusal") return { models: [], copilotStudio: null, cost: 0 };
  const out = JSON.parse(res2.content.filter(b => b.type === "text").map(b => b.text).join(""));
  for (const m of out.models) m.sources = m.sources.filter(s => urls.has(s.url)).slice(0, 3);
  return out;
}

// ---------- edition Markdown ----------
const priceTxt = c => c.map(x => `${x.field === "pin" ? "input" : x.field === "pout" ? "output" : x.field} ${money(x.from)} → ${money(x.to)}`).join(", ");
const platList = ps => (ps.length ? ps.map(p => PLATFORM_NAMES[p] || p).join(", ") : "Vendor's own API only so far");

function edition({ news: all, notes, prices, scores, pc, cs }) {
  const L = [];
  const summary = [];
  const news = all.filter(n => n.kind === "general"), special = all.filter(n => n.kind !== "general" && !n.backlog), backlog = all.filter(n => n.backlog);
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  if (news.length) summary.push(`${news.length} new general-purpose model${news.length > 1 ? "s" : ""} from the vendors this site tracks: ${news.map(n => n.name).join(", ")}.`);
  if (special.length) summary.push(`${plural(special.length, "new specialty model")}: ${special.map(n => `${n.name} (${n.area})`).join(", ")}.`);
  if (prices.length) summary.push(`${prices.length} price change${prices.length > 1 ? "s" : ""}.`);
  if (pc.added.length) summary.push(`${plural(pc.added.length, "model")} newly available on a tracked platform.`);
  if (pc.removed.length) summary.push(`${plural(pc.removed.length, "model")} retired from a platform.`);
  if (!summary.length) summary.push("No new general-purpose or specialty models, price changes or platform changes this week.");
  L.push(`tldr: ${summary.join(" ")}`, "", "### New models", "");
  if (!news.length) L.push("No new general-purpose models from the tracked vendors this week.", "");
  else {
    L.push("| Model | Vendor | Price per 1M tokens (in / out) | Where you can use it |", "|---|---|---|---|");
    for (const n of news) L.push(`| ${n.name} | ${n.vendor} | ${money(n.pin)} / ${money(n.pout)} | ${platList(n.platforms)} |`);
    L.push("");
  }
  for (const n of [...news, ...special]) {
    const r = notes.models.find(x => normBase(x.name) === normBase(n.name)) || notes.models.find(x => x.name.toLowerCase().includes(n.name.toLowerCase()));
    if (!r) continue;
    const src = r.sources.map(s => `[${s.title}](${s.url})`).join(", ");
    L.push(`**${n.name}.** ${r.purpose}${r.released ? ` Released ${r.released}.` : ""} Early consensus (confidence: ${r.confidence}): ${r.consensus}${src ? ` Sources: ${src}.` : ""}`, "");
  }
  const specTable = rows => ["| Model | Vendor | Specialty | Price per 1M tokens (in / out) | Where you can use it |", "|---|---|---|---|---|",
    ...rows.map(n => `| ${n.name} | ${n.vendor} | ${n.area}${n.kind === "capability" ? " (capability)" : ""} | ${money(n.pin)} / ${money(n.pout)} | ${platList(n.platforms)} |`), ""];
  if (special.length) L.push("### New specialty models", "", "Models tuned for one field, or for something other than general text such as voice or images.", "", ...specTable(special));
  if (backlog.length) L.push("### Specialty models already on the market", "", "Earlier editions left these out. They were already available when this site started tracking them.", "", ...specTable(backlog));
  if (all.length) L.push("How models get into the calculator: general-purpose models are added once they have an independent benchmark score, or straight away when they follow a model the calculator already lists. Specialty text models are added as options but never picked as the recommended model. Voice, image and other capability models are noted here; the calculator prices those through its own actions.", "");
  L.push("### Price changes", "");
  if (!prices.length) L.push("No list price changes on the models the calculator uses.", "");
  else prices.forEach(p => L.push(`- **${p.name}**: ${priceTxt(p.changes)} per 1M tokens${p.inCalc ? " (calculator updated)" : ""}.`)), L.push("");
  L.push("### Capability score changes", "");
  if (!scores.changes.length) L.push("No meaningful changes in the [Epoch Capabilities Index](https://epoch.ai/benchmarks/eci) scores for the calculator's models.", "");
  else scores.changes.forEach(s => L.push(`- **${s.name}**: ${s.from == null ? "first score" : s.from.toFixed(1) + " →"} ${s.to.toFixed(1)}.`)), L.push("");
  L.push("| Top models by capability score | Score | Price per 1M tokens (in / out) |", "|---|---|---|", ...scores.top.map(t => `| ${t.name} | ${t.s.toFixed(1)} | ${money(t.price.pin)} / ${money(t.price.pout)} |`), "");
  L.push("### Platform availability changes", "");
  if (!pc.added.length && !pc.removed.length) L.push("No platform added or retired a model the calculator lists.", "");
  else {
    L.push("| Model | Now available on | Retired from |", "|---|---|---|");
    const ids = [...new Set([...pc.added, ...pc.removed].map(x => x.name))];
    for (const n of ids) L.push(`| ${n} | ${pc.added.filter(a => a.name === n).map(a => PLATFORM_NAMES[a.platform]).join(", ") || "None"} | ${pc.removed.filter(a => a.name === n).map(a => PLATFORM_NAMES[a.platform]).join(", ") || "None"} |`);
    L.push("");
  }
  if (cs) L.push(`**Copilot Studio.** ${cs}`, "");
  return L.join("\n").trim() + "\n";
}

// ---------- compose the Insight ----------
const FRONT = d => `---
title: What's New in AI Models as of ${longDate(d.date)}
slug: whats-new-in-ai-models
topic: AI model updates
order: 1
tldr: ${d.tldr}
description: Weekly update on new AI models, price changes, capability scores and which agent platforms (Copilot Studio, GitHub Copilot, Microsoft Foundry, AWS Bedrock, Vertex AI, Claude and OpenAI APIs) can use each one. As of ${longDate(d.date)}.
dateModified: ${d.date}
timeSpent: About 15 minutes of automated checks each week, plus a few minutes of human review
timeBasis: estimate
platforms: Model updates
techStack: GitHub Actions, Claude API with web search, LiteLLM model price list, Epoch AI Capabilities Index, LMArena, Node.js, Python
runningCost: Under $1 a week in Claude API calls (estimate)
skillLevel: Beginner to read; intermediate to build the weekly automation
takeawayPrompt: Build me a weekly job that tells my team what changed in the AI models we use for [our agents or apps]. Each week, compare the vendors' list prices, a public capability benchmark and a second price source with last week's snapshot, and list new models, price changes, score changes and which of our platforms added or retired each model. For each new model, search the web for independent reviews and summarize the early consensus with a confidence level and links. Only change our own model list when two sources agree, and send everything else to a person for review. Publish the result as one page with the newest week on top.
---
`;

const STATIC = `## How is this update put together?

Every Monday, the site's automated checks read each vendor's public pricing page, a second, open-source price list ([LiteLLM's model price list](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json)) and two public benchmarks: the [Epoch AI Capabilities Index](https://epoch.ai/benchmarks/eci) and [LMArena](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset). The second price list catches new models and platform changes that a vendor page doesn't show in a form a script can read. A model is added to a platform in the [AI Agent ROI Calculator](/) only when that platform's list price matches; anything else goes to a person. Claude then searches the web for independent reviews of each new model, and a person reads the draft before it is published. The same checks keep the calculator's prices current, as described in [Building a website with Claude](/insights/building-a-website-with-claude/).

> Prices are public list prices in US dollars per million tokens, before discounts, batch pricing, enterprise agreements, government or nonprofit rates, and taxes. Consensus notes are early and can change quickly; each one carries a confidence level.
`;

const FAQ = `## Frequently asked questions

### How often is this page updated?

Every week, after the Monday price and benchmark checks. The newest week is at the top and earlier weeks are below it.

### Which platforms does the update cover?

Microsoft Copilot Studio, GitHub Copilot, Microsoft Foundry, AWS Bedrock, Google's Gemini API and Vertex AI, the Claude API and the OpenAI API: the same platforms as the [AI Agent ROI Calculator](/).

### Why isn't every new model added to the calculator?

Some models are previews, have no independent benchmark score yet, or aren't priced on the platforms the calculator covers. Others are too specialized for most companies; those are listed above with what they do and where to read more. If you'd like one added, [contact Joel](/contact.html).

### Where do the capability scores come from?

From the Epoch AI Capabilities Index, a public benchmark published under CC BY 4.0. Scores are updated weekly and help the calculator recommend the cheapest model that is capable enough, whatever the vendor calls its tiers.

### Are the consensus summaries reliable?

They are an early read of independent reviews, not a verdict. Each carries a confidence level, and Low means only vendor claims or very few independent tests were available. Test a model on your own tasks before switching.
`;

// Adds "In the calculator?" to an edition's new-model table, from today's model list and data/model-decisions.json,
// so a reader who cross-checks the calculator sees why a model isn't there. Rebuilt every run, so it stays current.
export function addStatus(text, pricing, decisions) {
  const listed = new Set(pricing.models.flatMap(m => [normBase(m.name.replace(/ /g, "-")), normBase(m.altKey || m.id)]));
  const status = name => {
    const base = normBase(name.replace(/ /g, "-")), d = decisions[base];
    if (listed.has(base)) return d?.on ? `Yes, added ${longDate(d.on)}` : "Yes";
    if (d) return `${d.decision === "skip" ? "No" : "Not yet"}${d.why ? `: ${d.why}` : ""}`;
    const { kind, area } = kindOf(base);
    if (TOO_NARROW.has(area)) return `No: too specialized (${area})`;
    if (area === "robotics") return "No: robotics needs hardware, maintenance and safety costs this calculator doesn't cover";
    if (kind === "capability") return ["image generation", "voice and audio"].includes(area) ? "No: the calculator prices this kind of work through its own actions" : `Not yet: the calculator has no ${area} option`;
    return "Not yet: held until it has an independent benchmark score";
  };
  let inTable = false;
  return text.split("\n").map(l => {
    if (/^\| Model \| Vendor \|( Specialty \|)? Price per 1M tokens \(in \/ out\) \| Where you can use it \|$/.test(l)) { inTable = true; return `${l} In the calculator? |`; }
    if (!inTable) return l;
    if (!l.startsWith("|")) { inTable = false; return l; }
    return /^\|[-|]+\|$/.test(l) ? `${l}---|` : `${l} ${status(l.split("|")[1].trim())} |`;
  }).join("\n");
}

// Models added to the calculator from this edition's date up to the next edition that this edition doesn't already show,
// such as older models added once they had a score. Rebuilt every run, so an edition stays accurate after later additions.
export function alsoAdded(text, pricing, decisions, from, to) {
  const rows = Object.entries(decisions).filter(([, d]) => d.decision === "add" && d.on >= from && (!to || d.on < to))
    .map(([base]) => pricing.models.find(m => m.id === base || normBase(m.altKey || "") === base)).filter(Boolean)
    .filter(m => !text.includes(`| ${m.name} |`));
  if (!rows.length) return text;
  const block = ["### Also added to the calculator", "", "Models that were already on the market and went into the calculator after this edition, for example once an independent benchmark score appeared.", "",
    "| Model | Vendor | Price per 1M tokens (in / out) | Added |", "|---|---|---|---|",
    ...rows.map(m => `| ${m.name} | ${m.vendor} | ${money(m.prices.pin)} / ${money(m.prices.pout)} | ${longDate(decisions[m.id]?.on || decisions[normBase(m.altKey || "")]?.on)}${m.specialty ? ` (specialty: ${m.specialty})` : ""} |`), "", ""].join("\n");
  const at = text.indexOf("### Price changes");
  return at < 0 ? text + "\n" + block : text.slice(0, at) + block + text.slice(at);
}

async function compose() {
  const pricing = await readJSON(P("site/pricing.json"));
  const decisions = (await exists(P("data/model-decisions.json"))) ? await readJSON(P("data/model-decisions.json")) : {};
  const files = (await fs.readdir(EDITIONS).catch(() => [])).filter(f => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort().reverse();
  if (!files.length) throw new Error("no editions in data/whats-new");
  const eds = [];
  const shown = files.slice(0, KEEP_EDITIONS);
  for (const [i, f] of shown.entries()) {
    const text = alsoAdded(addStatus(await fs.readFile(path.join(EDITIONS, f), "utf8"), pricing, decisions), pricing, decisions, f.slice(0, 10), i ? shown[i - 1].slice(0, 10) : null);
    const m = text.match(/^tldr: (.*)\n/);
    eds.push({ date: f.slice(0, 10), tldr: m ? m[1].trim() : "", body: text.replace(/^tldr: .*\n/, "").trim() });
  }
  const [cur, ...prev] = eds;
  let md = FRONT(cur) + `\n## What's new as of ${longDate(cur.date)}?\n\n${cur.body}\n\n` + specializedSection(await readJSON(P("data/specialized.json"))) + STATIC;
  if (prev.length) {
    md += `\n## What changed in earlier weeks?\n\n`;
    for (const e of prev) md += `### As of ${longDate(e.date)}\n\n${e.tldr}\n\n${e.body.replace(/^### (.+)$/gm, "**$1**")}\n\n`;
  }
  md += "\n" + FAQ;
  if (!DRY) await fs.writeFile(POST, md.replace(/\n{3,}/g, "\n\n"));
  return md;
}

function snapshot(pricing, bench, idx) {
  return {
    asOf: today,
    models: Object.fromEntries([...pricing.models, ...pricing.imageModels, ...pricing.voiceModels].map(m => [m.id, { name: m.name, prices: m.prices, platforms: m.platforms }])),
    eci: Object.fromEntries(Object.entries(bench.scores?.eci || {}).map(([id, v]) => [id, v.s])),
    firstParty: Object.fromEntries(Object.entries(idx.firstParty).sort().map(([k, v]) => [k, { pin: v.pin, pout: v.pout }])),
    specialtyTracked: true,
    roboticsTracked: true,
  };
}

// ---------- run ----------
async function main() {
  if (COMPOSE) { const md = await compose(); console.log(md.slice(0, 400)); return; }
  const pricing = await readJSON(P("site/pricing.json"));
  const bench = await readJSON(P("site/benchmarks.json"));
  const lite = FIXTURES ? await readJSON(path.join(FIXTURES, "litellm.json")) : await (await fetch(pricing.secondarySource.raw)).json();
  if (!FIXTURES && Object.keys(lite).length < 500) throw new Error("second source looks incomplete; stopping without changes");
  const idx = indexLiteLLM(lite);
  const state = (await exists(STATE)) && !INIT ? await readJSON(STATE) : null;
  if (!state) {
    if (!DRY) { await fs.mkdir(path.dirname(STATE), { recursive: true }); await fs.writeFile(STATE, JSON.stringify(snapshot(pricing, bench, idx), null, 1) + "\n"); }
    console.log(`Baseline recorded for ${today}; the next run reports changes against it.`);
    return;
  }
  const pc = platformCheck(pricing, idx);
  applyPlatforms(pricing, pc);
  const news = newModels(idx, state, pricing);
  const prices = priceChanges(pricing, state, idx);
  const scores = scoreChanges(bench, state, pricing);
  const notes = await research(news.filter(n => n.kind === "general" || (n.kind === "specialty" && !n.backlog)));
  const md = edition({ news, notes, prices, scores, pc, cs: notes.copilotStudio });
  const review = pc.review.map(r => `- ${r.name}: ${r.why}`);
  console.log(md + (review.length ? "\n## Needs a person (not in the post)\n" + review.join("\n") + "\n" : ""));
  if (!DRY) {
    await fs.mkdir(EDITIONS, { recursive: true });
    await fs.writeFile(path.join(EDITIONS, `${today}.md`), md);
    await fs.writeFile(P("site/pricing.json"), JSON.stringify(pricing, null, 2) + "\n");
    await fs.writeFile(STATE, JSON.stringify(snapshot(pricing, bench, idx), null, 1) + "\n");
    await fs.writeFile(P("whats-new-report.md"), `# What's New check ${today}\n\n${md}\n${review.length ? "## Needs a person (not in the post)\n\n" + review.join("\n") + "\n" : ""}`);
    await compose();
  }
  reportCost("What's New");
  if (process.env.GITHUB_OUTPUT) await fs.appendFile(process.env.GITHUB_OUTPUT, `platform_changes=${pc.added.length + pc.removed.length}\nnew_models=${news.length}\nreview=${pc.review.length}\n`);
}
if (import.meta.url === `file://${process.argv[1]}`) await main();
