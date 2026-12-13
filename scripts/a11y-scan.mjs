// Accessibility scan of every page in site/ (axe-core, WCAG 2.2 A/AA + best practice) plus the two
// Chrome DevTools form checks axe doesn't cover: form fields with no id/name, and text fields with no autocomplete.
// Also checks that no page scrolls sideways at 360, 390 and 430px phone widths.
// Never fails the build: it prints a report and writes a11y-report.json / a11y-report.md.
// Usage: node scripts/a11y-scan.mjs [baseUrl]   (default: serves ./site on a local port)
// Needs playwright and axe-core (npm i --no-save playwright axe-core).
import { createRequire } from "module";
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "fs";
import http from "http";
import path from "path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const SITE = path.resolve("site");
const pages = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = path.join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".html")) pages.push("/" + path.relative(SITE, p).replace(/\\/g, "/").replace(/(^|\/)index\.html$/, "$1"));
  }
})(SITE);
pages.sort();

let base = process.argv[2], server;
if (!base) {
  const types = { ".html": "text/html", ".json": "application/json", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png" };
  server = http.createServer((req, res) => {
    let p = path.join(SITE, decodeURIComponent(req.url.split("?")[0]));
    if (existsSync(p) && statSync(p).isDirectory()) p = path.join(p, "index.html");
    if (!p.startsWith(SITE) || !existsSync(p)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": types[path.extname(p)] || "application/octet-stream" });
    res.end(readFileSync(p));
  }).listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
}

const browser = await chromium.launch();
const findings = [];
for (const [viewport, colorScheme] of [[{ width: 1280, height: 900 }, "light"], [{ width: 390, height: 844 }, "light"], [{ width: 1280, height: 900 }, "dark"]]) {
  const ctx = await browser.newContext({ viewport, colorScheme, reducedMotion: "reduce" });
  for (const p of pages) {
    const pg = await ctx.newPage();
    await pg.route(/^https?:\/\/(?!127\.0\.0\.1|applied-ai-center\.com)/, r => r.abort()); // no analytics/CAPTCHA/3rd-party calls
    await pg.goto(base + p, { waitUntil: "load" });
    await pg.waitForTimeout(800);
    // Open every <details> so collapsed FAQ text is checked too
    await pg.evaluate(() => document.querySelectorAll("details").forEach(d => (d.open = true)));
    await pg.addScriptTag({ content: axeSource });
    const r = await pg.evaluate(async () => {
      const res = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] }, resultTypes: ["violations"] });
      const out = res.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map(n => n.target.join(" ")) }));
      const fields = [...document.querySelectorAll("input:not([type=hidden]),select,textarea")];
      const noId = fields.filter(f => !f.id && !f.name).map(f => f.outerHTML.slice(0, 80));
      if (noId.length) out.push({ id: "form-field-id-name", impact: "minor", help: "Form field should have an id or name attribute (Chrome DevTools)", nodes: noId });
      const textish = ["text", "email", "tel", "search", "url", "number", "password", ""];
      const noAc = fields.filter(f => f.tagName !== "SELECT" && (f.tagName === "TEXTAREA" || textish.includes(f.getAttribute("type") || "")) && !f.hasAttribute("autocomplete") && !(f.form && f.form.hasAttribute("autocomplete"))).map(f => f.outerHTML.slice(0, 80));
      if (noAc.length) out.push({ id: "form-field-autocomplete", impact: "minor", help: "Text field has no autocomplete attribute (Chrome DevTools)", nodes: noAc });
      return out;
    });
    for (const v of r) findings.push({ page: p, viewport: viewport.width + (colorScheme === "dark" ? " dark" : ""), ...v });
    await pg.close();
  }
  await ctx.close();
}
// Phone-width layout check (2026-12-13): the page must not scroll sideways at common phone widths.
// Content inside its own scroll box (e.g. a .tablewrap with overflow-x:auto) is fine and is skipped.
for (const width of [360, 390, 430]) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion: "reduce" });
  for (const p of pages) {
    const pg = await ctx.newPage();
    await pg.route(/^https?:\/\/(?!127\.0\.0\.1|applied-ai-center\.com)/, r => r.abort());
    await pg.goto(base + p, { waitUntil: "load" });
    await pg.waitForTimeout(500);
    const wide = await pg.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth <= vw + 1) return [];
      const clipped = el => { for (let a = el.parentElement; a; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o !== "visible" && a !== document.body && a !== document.documentElement) return true; } return false; };
      const over = [...document.body.querySelectorAll("*")].filter(el => el.getBoundingClientRect().right > vw + 1 && !clipped(el));
      const top = over.filter(el => !over.includes(el.parentElement));
      const name = el => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.classList.length ? "." + [...el.classList].join(".") : "");
      return [`page is ${document.documentElement.scrollWidth}px wide`, ...top.slice(0, 10).map(name)];
    });
    if (wide.length) findings.push({ page: p, viewport: String(width), id: "phone-overflow", impact: "serious", help: "Page scrolls sideways at phone width (content wider than the screen)", nodes: wide });
    await pg.close();
  }
  await ctx.close();
}
await browser.close();
server?.close();

// Merge desktop/phone duplicates
const key = f => `${f.page}|${f.id}`;
const merged = new Map();
for (const f of findings) {
  const m = merged.get(key(f));
  if (m) { m.viewports.add(f.viewport); f.nodes.forEach(n => m.nodes.add(n)); }
  else merged.set(key(f), { page: f.page, id: f.id, impact: f.impact, help: f.help, viewports: new Set([f.viewport]), nodes: new Set(f.nodes) });
}
const list = [...merged.values()].map(m => ({ ...m, viewports: [...m.viewports], nodes: [...m.nodes] }));
writeFileSync("a11y-report.json", JSON.stringify({ pages, issues: list.map(({ page, id, impact, help, nodes }) => ({ page, id, impact, help, count: nodes.length })) }, null, 1));
let md = `Scanned ${pages.length} pages at desktop and phone widths, light and dark mode, plus a sideways-scroll check at 360, 390 and 430px.\n\n`;
md += list.length ? "| Page | Rule | Impact | Elements |\n|---|---|---|---|\n" + list.map(m => `| ${m.page} | ${m.id}: ${m.help} | ${m.impact} | ${m.nodes.length} (\`${m.nodes[0].replace(/[|`]/g, "")}\`) |`).join("\n") + "\n" : "No issues found.\n";
writeFileSync("a11y-report.md", md);
console.log(md);
for (const m of list) console.log(`\n${m.page} ${m.id} [${m.viewports}]\n  ` + m.nodes.slice(0, 12).join("\n  "));
