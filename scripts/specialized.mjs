// The "too specialized for the ROI calculator" section of the What's New Insight (Joel, 2027-01-02).
// Entries live in data/specialized.json and stay on the page week to week, so readers and the site assistant can find
// them. The section sits outside the weekly editions because the assistant only reads the newest edition.
//
// Usage: node scripts/specialized.mjs             list what has no write-up yet (no Claude call, nothing saved)
//        node scripts/specialized.mjs --update    research those, look for other new ones, and save them with sources
// Then: node scripts/whats-new.mjs --compose-only && python3 build.py
import fs from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const FILE = path.join(ROOT, "data/specialized.json"), CAPS = path.join(ROOT, "data/capabilities.json"), PRICING = path.join(ROOT, "site/pricing.json");
const today = () => new Date().toISOString().slice(0, 10);
const plain = s => String(s ?? "").replace(/[<>|[\]*_`]/g, "").replace(/\s+/g, " ").trim();
const key = s => plain(s).toLowerCase().replace(/[^a-z0-9]+/g, "-");

// Markdown for the page; empty when there is nothing to list.
export function section(entries) {
  if (!entries.length) return "";
  const L = ["## Which AI models and capabilities are too specialized for the ROI calculator?", "",
    "These are worth knowing about, but they are **not in the [AI Agent ROI Calculator](/)**. Joel Hill, who runs this site, decided they are too specialized for a tool meant for most companies. If you'd like one added, [contact Joel](/contact.html).", ""];
  for (const e of [...entries].sort((a, b) => b.on.localeCompare(a.on) || a.name.localeCompare(b.name)))
    L.push(`### ${plain(e.name)} (${plain(e.vendor)}, ${plain(e.area)})`, "",
      `- **What it is:** ${plain(e.what)}${e.released ? ` Released ${plain(e.released)}.` : ""}`,
      `- **How it can be used:** ${plain(e.uses)}`,
      ...(e.access ? [`- **Who can use it:** ${plain(e.access)}`] : []),
      "- **In the ROI calculator?** No, Joel considers it too specialized.",
      `- **Sources:** ${e.sources.map(s => `[${plain(s.title)}](${s.url})`).join(", ")}`, "");
  return L.join("\n") + "\n";
}

// Ruled-out models (newest of each line) and rejected capabilities that have no write-up yet.
export function missing(entries, models, caps) {
  const covered = new Set(entries.flatMap(e => [key(e.name), ...(e.covers || [])]));
  return [...models.map(m => ({ id: m.base, name: m.name, vendor: m.vendor })),
    ...caps.filter(c => c.status === "rejected").map(c => ({ id: c.id, name: c.name, vendor: null }))].filter(x => !covered.has(x.id));
}

// Adds write-ups. One with no source page that the search returned is dropped. A newer version replaces the older one.
export function addEntries(entries, drafts, urls, wanted, family, on = today()) {
  const have = new Set(entries.flatMap(e => [key(e.name), ...(e.covers || [])])), added = [];
  for (const d of drafts) {
    const sources = d.sources.filter(s => urls.has(s.url) && /^https:\/\/[^\s()<>]+$/.test(s.url)).slice(0, 3);
    const want = wanted.find(w => w.id === d.id), id = want?.id || key(d.name);
    if (!sources.length || have.has(id) || have.has(key(d.name))) continue;
    const e = { name: want?.name || d.name, vendor: d.vendor, area: d.area, covers: [id], released: d.released, what: d.what, uses: d.uses, access: d.access, sources, on };
    const old = entries.findIndex(x => (x.covers || []).some(c => family(c).version.length && family(c).family === family(id).family));
    if (old >= 0) { e.covers = [...new Set([...e.covers, ...entries[old].covers])]; entries.splice(old, 1); }
    have.add(id); entries.push(e); added.push(e);
  }
  return added;
}

async function research(wanted, entries, caps) {
  const { record } = await import("./api-cost.mjs");
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic();
  const must = wanted.length ? `\n\nAlways cover these:\n${wanted.map(w => `- id "${w.id}": ${w.name}${w.vendor ? ` (${w.vendor})` : ""}`).join("\n")}` : "";
  const ask = `Today is ${today()}. A weekly newsletter has a section on AI models and capabilities that are too specialized for most companies, such as a model for cell or drug research. Search the web for ones that OpenAI, Anthropic, Google, Microsoft, Amazon or Meta released in about the last 14 days. Most weeks the right answer is none; propose at most 2. Don't include cybersecurity, healthcare, legal or finance models, robotics, or general-purpose models.\n\nAlready covered or handled elsewhere:\n${[...entries.map(e => e.name), ...caps.filter(c => c.status !== "rejected").map(c => c.name)].map(n => `- ${n}`).join("\n")}${must}\n\nFor each one, write in plain words for a business reader: the vendor, the field, when it was released, what it is, how it can be used (concrete examples), and who can get access. Attribute vendor claims to the vendor. Cite the pages you used, preferring the vendor's own page plus an independent one.`;
  const res = await client.messages.stream({ model: "claude-opus-5-5", max_tokens: 16000, output_config: { effort: "medium" },
    tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 5 + 3 * wanted.length }], messages: [{ role: "user", content: ask }] }).finalMessage();
  record("too-specialized models (web search)", res);
  if (res.stop_reason !== "end_turn") throw new Error(`research stopped early: ${res.stop_reason}`);
  const urls = new Set();
  for (const b of res.content) if (b.type === "web_search_tool_result" && Array.isArray(b.content)) b.content.forEach(r => r.url && urls.add(r.url));
  const notes = res.content.filter(b => b.type === "text").flatMap(b => [b.text, ...(b.citations || []).filter(c => c.url).map(c => ` [${c.title || "source"}: ${c.url}]`)]).join("");
  const t = { type: "string" }, n = { type: ["string", "null"] };
  const props = { id: { ...n, description: "The id given in the notes' request, or null" }, name: t, vendor: t, area: { ...t, description: "The field, in a few words" }, released: n, what: t, uses: t, access: n,
    sources: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "url"], properties: { title: t, url: t } } } };
  const schema = { type: "object", additionalProperties: false, required: ["items"], properties: { items: { type: "array", items: { type: "object", additionalProperties: false, required: Object.keys(props), properties: props } } } };
  const res2 = await client.messages.create({ model: "claude-opus-5-5", max_tokens: 8000, output_config: { effort: "low", format: { type: "json_schema", schema } },
    messages: [{ role: "user", content: `Turn these research notes into the JSON fields, with an empty list if they name nothing. Use only what the notes say. Plain, short sentences.${must ? `\n\nIds to use:${must}` : ""}\n\n<notes>\n${notes}\n</notes>` }] });
  record("format too-specialized entries", res2);
  if (res2.stop_reason !== "end_turn") throw new Error(`formatting stopped early: ${res2.stop_reason}`);
  return { drafts: JSON.parse(res2.content.filter(b => b.type === "text").map(b => b.text).join("")).items, urls };
}

async function main() {
  const read = async f => JSON.parse(await fs.readFile(f, "utf8"));
  const { indexLiteLLM, prettyName, TOO_NARROW } = await import("./whats-new.mjs");
  const { family, newer } = await import("./model-candidates.mjs");
  const entries = await read(FILE), caps = (await read(CAPS)).capabilities;
  const res = await fetch((await read(PRICING)).secondarySource.raw);
  if (!res.ok) throw new Error(`second source: HTTP ${res.status}`);
  const all = Object.entries(indexLiteLLM(await res.json()).firstParty).filter(([, f]) => TOO_NARROW.has(f.area)).map(([k, f]) => ({ base: f.base, name: prettyName(k), vendor: f.vendor }));
  const newest = all.filter(m => !all.some(o => family(o.base).family === family(m.base).family && newer(family(o.base).version, family(m.base).version)));
  const wanted = missing(entries, newest, caps);
  console.log(wanted.length ? `No write-up yet: ${wanted.map(w => w.name).join(", ")}` : "Every ruled-out model and capability has a write-up.");
  if (!process.argv.includes("--update")) return;
  const { drafts, urls } = await research(wanted, entries, caps);
  const added = addEntries(entries, drafts, urls, wanted, family);
  if (added.length) await fs.writeFile(FILE, JSON.stringify(entries, null, 1) + "\n");
  console.log(`Added: ${added.map(e => e.name).join(", ") || "none"}`);
  (await import("./api-cost.mjs")).report("Too-specialized models");
}
// Not awaited: whats-new.mjs imports this file, so a top-level await here would deadlock with main()'s own import of it.
if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1); });
