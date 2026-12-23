// Records what each Claude API call in a weekly job costs, for Joel's own budgeting (not shown on the site).
// Prices come from site/pricing.json (the calculator's own list prices), keyed by the model the API reports.
// Web search is billed at $10 per 1,000 searches. Totals go to the run log and the run's job summary.
import fs from "node:fs";

const SEARCH_USD = 10 / 1000;
const calls = [];
let models = [];
try { models = JSON.parse(fs.readFileSync(new URL("../site/pricing.json", import.meta.url), "utf8")).models || []; } catch {}

function rate(model) {
  const base = String(model || "").replace(/-\d{8}$/, "");
  const m = models.find(x => x.altKey === base) || models.find(x => x.altKey === "claude-opus-5-5");
  return { pin: m?.prices?.pin ?? 0, pout: m?.prices?.pout ?? 0, cache: m?.cacheFactor ?? 0.1 };
}

export function record(label, res) {
  const u = res?.usage || {};
  const r = rate(res?.model);
  const input = u.input_tokens || 0, output = u.output_tokens || 0;
  const cacheRead = u.cache_read_input_tokens || 0, cacheWrite = u.cache_creation_input_tokens || 0;
  const searches = u.server_tool_use?.web_search_requests || 0;
  const usd = (input * r.pin + cacheWrite * r.pin * 1.25 + cacheRead * r.pin * r.cache + output * r.pout) / 1e6 + searches * SEARCH_USD;
  calls.push({ label, model: res?.model || "?", input, output, cacheRead, cacheWrite, searches, usd });
}

export function report(job) {
  if (!calls.length) { console.log(`Claude API cost (${job}): no Claude calls this run`); return 0; }
  const total = calls.reduce((s, c) => s + c.usd, 0);
  const rows = calls.map(c => `| ${c.label} | ${c.model} | ${c.input + c.cacheRead + c.cacheWrite} | ${c.output} | ${c.searches} | $${c.usd.toFixed(3)} |`).join("\n");
  const md = `### Claude API cost (${job})\n\n| Call | Model | Input tokens | Output tokens | Web searches | Cost |\n|---|---|---|---|---|---|\n${rows}\n| **Total** | | | | | **$${total.toFixed(3)}** |\n\nEstimated from list prices in site/pricing.json; the Claude Console usage page is the bill of record.\n`;
  console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  return total;
}
