// Lighthouse check of every page in site/ against the live site (mobile, throttled, Lighthouse defaults).
// Performance is the median of 3 runs because single runs on CI machines are noisy.
// Flags a page when performance < 90 or accessibility, best practices or SEO < 100.
// Never fails: it adds its findings to a11y-report.json / a11y-report.md (written first by a11y-scan.mjs).
// Usage: node scripts/lighthouse-scan.mjs [baseUrl]   (default https://applied-ai-center.com)
// Needs lighthouse and a Chrome/Chromium (CHROME_PATH or Playwright's) - npm i --no-save lighthouse playwright
import { createRequire } from "module";
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "fs";
import path from "path";
const require = createRequire(import.meta.url);
const { default: lighthouse } = await import("lighthouse");
const chromeLauncher = await import("chrome-launcher");

const base = (process.argv[2] || "https://applied-ai-center.com").replace(/\/$/, "");
const SITE = path.resolve("site");
const pages = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = path.join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".html") && f !== "404.html") pages.push("/" + path.relative(SITE, p).replace(/\\/g, "/").replace(/(^|\/)index\.html$/, "$1"));
  }
})(SITE);
pages.sort();

let chromePath = process.env.CHROME_PATH;
if (!chromePath) try { chromePath = require("playwright").chromium.executablePath(); } catch {}
const chrome = await chromeLauncher.launch({ chromePath, chromeFlags: ["--headless=new", "--no-sandbox"] });
const opts = { port: chrome.port, output: "json", logLevel: "error",
  // Don't count scans in analytics or load the CAPTCHA
  blockedUrlPatterns: ["*umami*", "*challenges.cloudflare.com*"] };
const median = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const rows = [], issues = [];
for (const p of pages) {
  const runs = [];
  for (let i = 0; i < 3; i++) {
    try { runs.push((await lighthouse(base + p, opts)).lhr); } catch (e) { console.error(p, e.message); }
  }
  if (!runs.length) continue;
  const sc = k => median(runs.map(r => Math.round((r.categories[k]?.score ?? 0) * 100)));
  const s = { perf: sc("performance"), a11y: sc("accessibility"), bp: sc("best-practices"), seo: sc("seo") };
  const lcp = median(runs.map(r => r.audits["largest-contentful-paint"].numericValue)) / 1000;
  const cls = median(runs.map(r => r.audits["cumulative-layout-shift"].numericValue));
  rows.push({ page: p, ...s, lcp, cls });
  // When a page shifts, log what moved and why (from the run with the median CLS) so a drop can be traced.
  if (cls >= 0.1) {
    const r = runs.find(x => x.audits["cumulative-layout-shift"].numericValue === cls) || runs[0];
    for (const it of (r.audits["layout-shifts"]?.details?.items || []).slice(0, 5))
      console.log(`CLS ${p}: ${(it.score ?? 0).toFixed(3)} ${it.node?.selector || "?"} causes: ${(it.subItems?.items || []).map(c => c.cause).join(", ") || "none given"}`);
  }
  const low = [s.perf < 90 && `performance ${s.perf}`, s.a11y < 100 && `accessibility ${s.a11y}`, s.bp < 100 && `best practices ${s.bp}`, s.seo < 100 && `SEO ${s.seo}`].filter(Boolean);
  if (low.length) issues.push({ page: p, id: "lighthouse", impact: "moderate", help: `Lighthouse below target: ${low.join(", ")}`, count: 1 });
}
await chrome.kill();

let md = `\n### Lighthouse (mobile, ${base}, median of 3)\nTargets: performance 90+, accessibility, best practices and SEO 100.\n\n| Page | Perf | A11y | Best pr. | SEO | LCP | CLS |\n|---|---|---|---|---|---|---|\n`;
md += rows.map(r => `| ${r.page} | ${r.perf} | ${r.a11y} | ${r.bp} | ${r.seo} | ${r.lcp.toFixed(1)} s | ${r.cls.toFixed(3)} |`).join("\n") + "\n";
console.log(md);
const rep = existsSync("a11y-report.json") ? JSON.parse(readFileSync("a11y-report.json", "utf8")) : { pages, issues: [] };
rep.issues.push(...issues); rep.lighthouse = rows;
writeFileSync("a11y-report.json", JSON.stringify(rep, null, 1));
writeFileSync("a11y-report.md", (existsSync("a11y-report.md") ? readFileSync("a11y-report.md", "utf8") : "") + md);
