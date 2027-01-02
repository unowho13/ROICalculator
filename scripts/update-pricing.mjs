// Weekly price check for the AI ROI Calculator.
// 1. Azure OpenAI token prices come from the public Azure Retail Prices API (no key needed).
// 2. Every other price is read from the vendor's public pricing page, and Claude extracts
//    the numbers. Each number must be backed by a quote that really appears on the page.
// 3. Small, evidenced changes are applied. Big jumps or weak evidence are flagged for a person.
// Usage: node scripts/update-pricing.mjs [--dry-run] [--fixtures dir]
import fs from "node:fs/promises";
import path from "node:path";
import { record as recordCost, report as reportCost } from "./api-cost.mjs";
import { pricedItems } from "./priced-items.mjs";

const args = process.argv.slice(2);
const DRY = args.includes("--dry-run");
const FIXTURES = args.includes("--fixtures") ? args[args.indexOf("--fixtures") + 1] : null;
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DATA = path.join(ROOT, "site", "pricing.json");
const REPORT = path.join(ROOT, "pricing-report.md");
const MAX_AUTO_CHANGE = 0.4; // changes above 40% need a person to approve
const today = new Date().toISOString().slice(0, 10);

const pricing = JSON.parse(await fs.readFile(DATA, "utf8"));
const report = { applied: [], review: [], failed: [], unchanged: [], links: [], newModels: [], manual: [] };
const SAVE_PAGES = process.env.SAVE_PAGES || null; // folder to keep the page text the checker read, for diagnosing misses

// ---------- fetching ----------
async function getText(url) {
  if (FIXTURES) {
    const name = url.replace(/^https?:\/\//, "").replace(/[^a-z0-9]+/gi, "_") + ".txt";
    return fs.readFile(path.join(FIXTURES, name), "utf8");
  }
  const res = await fetch(url, { headers: { "user-agent": "ai-roi-calculator-price-check/1.0", accept: "text/html" }, redirect: "follow" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return htmlToText(await res.text());
}
function htmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<(br|\/p|\/div|\/li|\/tr|\/h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&(nbsp|amp|dollar|le|ge|lt|gt|quot|apos|times|ndash|mdash);/g, (_, e) => ({nbsp:" ", amp:"&", dollar:"$", le:"≤", ge:"≥", lt:"<", gt:">", quot:'"', apos:"'", times:"×", ndash:"–", mdash:"—"})[e])
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}
// Compare quotes loosely: case, spacing, commas, table bars and the $ sign may differ between the page and the quote.
const norm = s => String(s).toLowerCase().replace(/≤/g, "<=").replace(/≥/g, ">=").replace(/[\s,|$]+/g, " ").replace(/ ?\/ ?/g, "/").trim();
// A quote may skip text with "..."; every piece must still be on the page.
const quoted = (text, ev) => { const t = norm(text); const parts = String(ev || "").split(/\s*(?:\.\.\.|…)\s*/).map(norm).filter(Boolean); return parts.length > 0 && parts.every(x => t.includes(x)); };

// ---------- Azure Retail Prices API ----------
async function azurePrices(opt) {
  const q = opt.azureMeter;
  if (FIXTURES) return JSON.parse(await fs.readFile(path.join(FIXTURES, `azure_${opt.id}.json`), "utf8"));
  const filter = `serviceName eq '${q.serviceName || "Foundry Models"}' and armRegionName eq '${q.region || "eastus2"}' and contains(meterName, '${q.model}')`;
  const url = "https://prices.azure.com/api/retail/prices?$filter=" + encodeURIComponent(filter);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Azure API HTTP ${res.status}`);
  return (await res.json()).Items || [];
}
function pickAzure(items, q) {
  // Prices are per 1K or 1M tokens depending on the meter; normalise to per 1M.
  const per1M = i => /1M/i.test(i.unitOfMeasure) ? i.retailPrice : /1K/i.test(i.unitOfMeasure) ? i.retailPrice * 1000 : null;
  const match = (re) => items.find(i => re.test(i.meterName) && new RegExp(q.skuContains || "glbl", "i").test(i.meterName + " " + i.skuName) && per1M(i) !== null);
  const inp = match(new RegExp(q.meterInput || "inp", "i")), out = match(new RegExp(q.meterOutput || "outp", "i"));
  return inp && out ? { pin: +per1M(inp).toFixed(4), pout: +per1M(out).toFixed(4), evidence: `${inp.meterName} ${inp.retailPrice}/${inp.unitOfMeasure}; ${out.meterName} ${out.retailPrice}/${out.unitOfMeasure}` } : null;
}

// ---------- Claude extraction ----------
const SCHEMA = {
  type: "object", additionalProperties: false, required: ["prices", "newModels"],
  properties: {
    newModels: { type: "array", description: "Current generally available models on the page that are NOT in the items list", items: {
      type: "object", additionalProperties: false, required: ["name", "pin", "pout", "evidence"],
      properties: { name: { type: "string" }, pin: { type: ["number", "null"] }, pout: { type: ["number", "null"] }, evidence: { type: "string" } } } },
    prices: { type: "array", items: {
    type: "object", additionalProperties: false,
    required: ["id", "found", "pin", "pout", "perImage", "inPerMin", "outPerMin", "evidence", "confidence"],
    properties: {
      id: { type: "string" }, found: { type: "boolean" },
      pin: { type: ["number", "null"], description: "USD per 1M input tokens, standard tier" },
      pout: { type: ["number", "null"], description: "USD per 1M output tokens, standard tier" },
      perImage: { type: ["number", "null"], description: "USD per generated 1024x1024 image, standard quality" },
      inPerMin: { type: ["number", "null"], description: "USD per minute of input audio (or per 1M audio input tokens if that is all the page shows; say so in evidence)" },
      outPerMin: { type: ["number", "null"], description: "USD per minute of output audio (same rule)" },
      evidence: { type: "string", description: "Short verbatim quote from the page that shows the price" },
      confidence: { type: "string", enum: ["High", "Medium", "Low"] }
    } } } }
};
async function extract(pageText, url, opts) {
  if (FIXTURES) {
    const all = JSON.parse(await fs.readFile(path.join(FIXTURES, "mock-extract.json"), "utf8"));
    return { prices: all[url] || [], newModels: (all.newModels || {})[url] || [] };
  }
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic();
  const wanted = opts.map(o => ({ id: o.id, name: o.name, fields: Object.keys(o.prices), current: o.prices }));
  const res = await client.beta.messages.create({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
    system: "You read vendor pricing pages and report public list prices in USD. Also list any current, generally available models on the page that are missing from the items list (skip deprecated, preview-only and fine-tuning entries). Report only prices printed on the page. If the page does not show a price for an item, set found to false and leave the numbers null. Do not use prior knowledge. The evidence must be copied word for word from the page.",
    messages: [{ role: "user", content: `Page: ${url}\n\nItems to price:\n${JSON.stringify(wanted, null, 2)}\n\nFill only the fields listed for each item. Token prices are per 1M tokens on the standard (non-batch, non-cached) tier for the shortest-context bracket.\n\n<page>\n${pageText.slice(0, 400000)}\n</page>` }]
  });
  recordCost(new URL(url).hostname, res);
  if (res.stop_reason === "refusal") throw new Error("model declined the request");
  const text = res.content.filter(b => b.type === "text").map(b => b.text).join("");
  return JSON.parse(text);
}

// ---------- apply with guardrails ----------
function apply(opt, found, pageText, method) {
  const keys = Object.keys(opt.prices); const cur = opt.prices;
  const next = {};
  for (const k of keys) {
    const v = found[k];
    if (typeof v !== "number" || !(v >= 0)) return report.review.push({ id: opt.id, name: opt.name, why: `no usable ${k} value`, found });
    next[k] = v;
  }
  if (method === "ai-extracted") {
    if (!quoted(pageText, found.evidence))
      return report.review.push({ id: opt.id, name: opt.name, why: "quote not found on the page", found });
    if (found.confidence === "Low") return report.review.push({ id: opt.id, name: opt.name, why: "extractor confidence Low", found });
  }
  const changes = keys.filter(k => next[k] !== cur[k]);
  // A changed number must appear in the quoted evidence, so the model can't quote one figure and report another.
  if (method === "ai-extracted") {
    const shown = v => [String(v), v.toFixed(2), v.toFixed(3), v.toLocaleString("en-US")]
      .some(t => new RegExp("(^|[^\\d.])" + t.replace(/[.]/g, "\\.") + "(?![\\d])").test(found.evidence));
    const unbacked = changes.filter(k => !shown(next[k]));
    if (unbacked.length) return report.review.push({ id: opt.id, name: opt.name, why: `new ${unbacked.join(", ")} not in the quoted text`, found });
  }
  const bigJump = changes.some(k => cur[k] > 0 && Math.abs(next[k] - cur[k]) / cur[k] > MAX_AUTO_CHANGE);
  if (bigJump) return report.review.push({ id: opt.id, name: opt.name, why: `change over ${MAX_AUTO_CHANGE * 100}%`, found, before: Object.fromEntries(keys.map(k => [k, cur[k]])) });
  opt.verifiedOn = today; opt.method = method;
  if (!changes.length) return report.unchanged.push(opt.id);
  report.applied.push({ id: opt.id, name: opt.name, before: Object.fromEntries(changes.map(k => [k, cur[k]])), after: Object.fromEntries(changes.map(k => [k, next[k]])), evidence: found.evidence });
  Object.assign(opt.prices, next);
  if (method === "api") opt.conf = "High";
}

// ---------- run ----------
const byUrl = new Map();
for (const o of pricedItems(pricing)) {
  if (o.check === "manual") { report.manual.push({ id: o.id, name: o.name, why: o.checkWhy || "checked by hand" }); continue; }
  if (o.azureMeter) {
    try { const r = pickAzure(await azurePrices(o), o.azureMeter); r ? apply(o, r, "", "api") : report.failed.push({ id: o.id, why: "no matching Azure meter" }); }
    catch (e) { report.failed.push({ id: o.id, why: e.message }); }
    continue;
  }
  if (!byUrl.has(o.sourceUrl)) byUrl.set(o.sourceUrl, []);
  byUrl.get(o.sourceUrl).push(o);
}
for (const [url, opts] of byUrl) {
  let text;
  try { text = await getText(url); } catch (e) { opts.forEach(o => report.failed.push({ id: o.id, why: `could not read ${url}: ${e.message}` })); continue; }
  if (SAVE_PAGES) { await fs.mkdir(SAVE_PAGES, { recursive: true }); await fs.writeFile(path.join(SAVE_PAGES, url.replace(/^https?:\/\//, "").replace(/[^a-z0-9]+/gi, "_") + ".txt"), text); }
  let found;
  try { found = await extract(text, url, opts); } catch (e) { opts.forEach(o => report.failed.push({ id: o.id, why: `extraction failed: ${e.message}` })); continue; }
  // Models already in the calculator, or already reported once (seenModels), aren't reported again.
  const known = new Set(pricedItems(pricing).map(m => norm(m.name)).concat((pricing.seenModels || []).map(norm)));
  for (const n of found.newModels || []) if (!known.has(norm(n.name)) && norm(text).includes(norm(n.evidence))) report.newModels.push({ ...n, url });
  for (const o of opts) {
    const f = found.prices.find(x => x.id === o.id);
    if (!f || !f.found) report.failed.push({ id: o.id, why: `price not shown on ${url}` });
    else apply(o, f, text, "ai-extracted");
  }
}
// ---------- second source ----------
// Prices the vendor-page check couldn't confirm are compared with LiteLLM's open-source price list.
// A match confirms the current price; a mismatch goes to a person. The second source never changes a price by itself.
report.confirmed = [];
const SECOND = pricing.secondarySource && pricing.secondarySource.raw;
if (SECOND) {
  let alt = null;
  try {
    alt = FIXTURES ? JSON.parse(await fs.readFile(path.join(FIXTURES, "litellm.json"), "utf8")) : await (await fetch(SECOND)).json();
  } catch (e) { if (!FIXTURES) report.links.push(`second source could not be read: ${e.message}`); }
  if (alt) {
    const drop = (list, id) => { const i = list.findIndex(x => x.id === id); if (i >= 0) list.splice(i, 1); };
    const softReview = id => report.review.find(r => r.id === id && !/^change over|^new /.test(r.why));
    for (const o of pricedItems(pricing)) {
      const open = report.failed.some(f => f.id === o.id) || softReview(o.id) || report.manual.some(m => m.id === o.id);
      const e = o.altKey && alt[o.altKey];
      if (!open || !e) continue;
      const per1M = v => typeof v === "number" ? +(v * 1e6).toFixed(4) : null;
      const s = { pin: per1M(e.input_cost_per_token), pout: per1M(e.output_cost_per_token), perImage: typeof e.output_cost_per_image === "number" ? e.output_cost_per_image : null,
        perMinute: typeof e.input_cost_per_second === "number" ? +(e.input_cost_per_second * 60).toFixed(6) : null, perSecond: e.output_cost_per_second ?? null,
        perSearch: e.search_context_cost_per_query?.search_context_size_medium ?? null };
      const keys = Object.keys(o.prices).filter(k => s[k] !== null && s[k] !== undefined);
      if (!keys.length) continue;
      drop(report.failed, o.id); drop(report.review, o.id); drop(report.manual, o.id);
      const same = keys.every(k => Math.abs(s[k] - o.prices[k]) <= Math.max(1e-6, o.prices[k] * 0.01));
      if (same) { o.verifiedOn = today; o.method = "second-source"; report.confirmed.push({ id: o.id, name: o.name, key: o.altKey }); }
      else report.review.push({ id: o.id, name: o.name, why: `LiteLLM (${o.altKey}) shows ${JSON.stringify(Object.fromEntries(keys.map(k => [k, s[k]])))} but the site uses ${JSON.stringify(Object.fromEntries(keys.map(k => [k, o.prices[k]])))}. Check the vendor page and update by hand` });
    }
  }
}

// link check for the "check it yourself" links shown to users
if (!FIXTURES) for (const v of Object.values(pricing.vendors)) for (const p of v.pricingPages) {
  try { const r = await fetch(p.url, { method: "GET", redirect: "follow" }); if (!r.ok) report.links.push(`${p.url} returned HTTP ${r.status}`); }
  catch (e) { report.links.push(`${p.url} failed: ${e.message}`); }
}

if (report.applied.length) pricing.lastUpdated = today;
if (!report.failed.length) pricing.lastChecked = today;  // prices were read; review items wait for a person
pricing.lastRun = today;

const lines = [`# Price check ${today}`, "",
  `Applied: ${report.applied.length} · Unchanged: ${report.unchanged.length} · Confirmed by second source: ${report.confirmed.length} · Needs review: ${report.review.length} · Could not check: ${report.failed.length} · New models found: ${report.newModels.length}`, ""];
if (report.applied.length) lines.push("## Applied", ...report.applied.map(a => `- **${a.name}**: ${JSON.stringify(a.before)} → ${JSON.stringify(a.after)} (evidence: "${a.evidence}")`), "");
if (report.review.length) lines.push("## Needs a person", ...report.review.map(r => `- **${r.name}**: ${r.why}.${r.found ? ` Extracted: ${JSON.stringify(r.found)}` : ""}`), "");
if (report.failed.length) lines.push("## Could not check", ...report.failed.map(f => `- ${f.id}: ${f.why}`), "");
if (report.newModels.length) lines.push("## New models found (not added; add to site/pricing.json if wanted)", ...report.newModels.map(n => `- **${n.name}**: $${n.pin} in / $${n.pout} out per 1M (${n.url}; \"${n.evidence}\")`), "");
if (report.links.length) lines.push("## Broken links", ...report.links.map(l => `- ${l}`), "");
if (report.confirmed.length) lines.push("## Confirmed by second source (LiteLLM)", ...report.confirmed.map(c => `- ${c.name} (${c.key})`), "");
if (report.manual.length) lines.push("## Checked by hand (not automated)", ...report.manual.map(m => `- ${m.name}: ${m.why}`), "");
if (report.newModels.length) lines.push("To stop a new model being reported again, add it to the site or leave it in seenModels: merging this pull request records them.", "");
pricing.seenModels = [...new Set([...(pricing.seenModels || []), ...report.newModels.map(n => n.name)])].sort();
const md = lines.join("\n");
console.log(md);
if (!DRY) { await fs.writeFile(DATA, JSON.stringify(pricing, null, 2) + "\n"); await fs.writeFile(REPORT, md + "\n"); }
if (process.env.GITHUB_OUTPUT) await fs.appendFile(process.env.GITHUB_OUTPUT,
  `changed=${report.applied.length > 0}\nneeds_review=${report.review.length + report.failed.length + report.links.length + report.newModels.length > 0}\n`);
reportCost("price check");
