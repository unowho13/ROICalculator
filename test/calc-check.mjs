// Calculation checks for the ROI calculator page (scenarios T01–T12 from the v1.4 review).
// Runs the real page in a headless browser and checks its own scenario() results.
// Needs Playwright with Chromium installed (not a project dependency):  npm run test-calc
import { createRequire } from "module";
import { fileURLToPath } from "url";
import path from "path";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { console.error("Playwright isn't installed. Install it (npm i -g playwright && npx playwright install chromium) and run again."); process.exit(2); }

const page = "file://" + path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../site/index.html");
const browser = await chromium.launch();
const ctx = await browser.newContext();
const pg = await ctx.newPage();
const errors = [];
pg.on("pageerror", e => errors.push(e.message));
await pg.goto(page);
await pg.waitForFunction(() => typeof P !== "undefined" && P && document.getElementById("t-run").textContent);

let fails = 0;
const check = (id, name, expected, actual, tol = 0.01) => {
  const ok = typeof expected === "number" ? Math.abs(expected - actual) <= tol : expected === actual;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"} ${id} ${name}: expected ${expected}, got ${actual}`);
};

// Helper run inside the page: a clean base input set with every cost at 0, actions off
const setup = `(() => {
  window.T = (over = {}, acts = {}, mode = "time", pid = "foundry") => {
    state.mode = mode;
    ACTIONS.forEach(a => { Object.assign(a, a.base, {base: a.base, on: false}); Object.assign(a, acts[a.id] || {}); });
    const p = {...inputs(), cache: 0, rate: 60, success: 1, capture: 1, ramp: 0, build: 0, platformMonthly: 0, maint: 0, ops: 0, licenses: 0, retest: 0, phone: 0,
      extFixed: 0, extVar: 0, prodChance: 1, overhead: 0, discount: 0, horizon: 24, disc: 0, duration: 0, review: 0, remediate: 0, buildPhase: "upfront",
      growVol: 0, growRate: 0, growCost: 0, outCount: 0, outCost: 0, outResolved: 0, outResidual: 0, outFail: 0, ...over};
    return scenario(pid, p);
  };
})()`;
await pg.evaluate(setup);

// T01 signed time: action A +100 hrs, action B −20 hrs → +80 hrs
let r = await pg.evaluate(() => { const S = T({review: 10}, {qa: {on: true, vol: 100, saved: 70}, rag: {on: true, vol: 120, saved: 0}}); return {hrs: S.hrs, value: S.value}; });
check("T01", "net hours, +100 and −20", 80, r.hrs);
check("T01", "value at $60/hr, 100% capture", 4800, r.value);
// T02 all-negative time → negative hours and labor charged in full (capture not applied)
r = await pg.evaluate(() => { const S = T({review: 10, capture: 0.5}, {rag: {on: true, vol: 120, saved: 0}}); return {hrs: S.hrs, value: S.value}; });
check("T02", "net hours", -20, r.hrs);
check("T02", "value (−20 × $60, capture ignored)", -1200, r.value);
// T03 negative outcome: $5k saved on resolved, $8k extra on failed → −$3k
r = await pg.evaluate(() => T({outCount: 1000, outCost: 10, outResolved: 0.5, outResidual: 0, outFail: 1.6}, {}, "outcome").value);
check("T03", "outcome value", -3000, r);
r = await pg.evaluate(() => T({outCount: 1000, outCost: 10, outResolved: 0.5, outResidual: 0, outFail: 2}, {}, "outcome").value);
check("T03", "review example (200% extra)", -5000, r);
// T04 comparable cost per outcome: $300 running, 100 outcomes, 60 resolved at $2, 40 unresolved with 25% extra → $9.20
r = await pg.evaluate(() => { const S = T({maint: 300, outCount: 100, outCost: 10, outResolved: 0.6, outResidual: 2, outFail: 0.25}, {}, "outcome");
  return {per: S.perOutcome, monthly: S.monthly, recon: 100 * 10 - S.postAI - (S.value - S.monthly)}; });
check("T04", "running cost", 300, r.monthly);
check("T04", "cost per outcome with the agent", 9.2, r.per);
check("T04", "baseline − after = value − running cost", 0, r.recon);
// T05 per-platform hosting defaults and overrides
r = await pg.evaluate(() => { state.hosting = {}; const p = inputs(); const a = [hostFor("foundry", {...p, platformMonthly: defHost("foundry")}), hostFor("anthropic", p)];
  state.platform = "anthropic"; render(); $("platformMonthly").value = 700; $("platformMonthly").dispatchEvent(new Event("input"));
  state.platform = "foundry"; render(); const f = num("platformMonthly"); state.platform = "anthropic"; render(); const c = num("platformMonthly");
  const cmpFoundry = scenario("foundry", inputs()).hosting; state.platform = "foundry"; render(); state.hosting = {}; render();
  return {a, f, c, cmpFoundry}; });
check("T05", "Foundry default", 1500, r.a[0]);
check("T05", "Claude API default", 500, r.a[1]);
check("T05", "Foundry unchanged after editing Claude API", 1500, r.f);
check("T05", "Claude API override restored", 700, r.c);
check("T05", "comparison uses Foundry's own hosting", 1500, r.cmpFoundry);
// T06 ledger reconciliation and cash flow
r = await pg.evaluate(() => { const S = T({platformMonthly: 800, maint: 1200, ops: 300, licenses: 100, retest: 2400, phone: 0.01, extFixed: 500, extVar: 200, build: 10000, horizon: 12},
  {qa: {on: true, vol: 1000, saved: 3}, voice: {on: true, vol: 100, saved: 5}});
  return {sum: S.ledger.reduce((s, x) => s + x.v, 0), total: S.monthly, end: S.series[12], expect: -10000 + 12 * (S.value - S.monthly)}; });
check("T06", "ledger rows sum to total", r.total, r.sum);
check("T06", "cash flow = monthly net × 12 − build", r.expect, r.end, 0.5);
// T07 external tools: $500 fixed + $200 usage-based; month 1 of a 2-month ramp → $600
r = await pg.evaluate(() => { const a = {qa: {on: true, vol: 1000, saved: 0}};
  const S1 = T({ramp: 2, extFixed: 500, extVar: 200}, a), S0 = T({ramp: 2}, a);
  return {full: S1.monthly - S0.monthly, m1: (S0.series[1] - S0.series[0]) - (S1.series[1] - S1.series[0])}; });
check("T07", "external cost at full volume", 700, r.full);
check("T07", "external cost at 50% ramp", 600, r.m1);
// T08 phased build: $40k evenly over 4 months, nothing earned before go-live
r = await pg.evaluate(() => { const S = T({build: 40000, duration: 4, buildPhase: "even", ramp: 3, disc: 0.08}, {qa: {on: true, vol: 1000, saved: 10}});
  const U = T({build: 40000, duration: 4, buildPhase: "upfront", ramp: 3, disc: 0.08}, {qa: {on: true, vol: 1000, saved: 10}});
  return {s: S.series.slice(0, 6), npvHigher: S.npv > U.npv, roiSame: Math.abs(S.roi - U.roi) < 1e-9, fail: S.failNpv}; });
check("T08", "months 0–4", "0,-10000,-20000,-30000,-40000", r.s.slice(0, 5).map(Math.round).join(","));
check("T08", "benefit starts after go-live", true, r.s[5] > r.s[4]);
check("T08", "phasing raises NPV, ROI unchanged", true, r.npvHigher && r.roiSame);
check("T08", "failure case uses discounted spend", true, r.fail > -40000 && r.fail < -39000);
// T09 growth at 0% leaves results unchanged; positive growth raises value
r = await pg.evaluate(() => { const a = {qa: {on: true, vol: 1000, saved: 10}}, o = {build: 20000, ramp: 3, maint: 1000, horizon: 36, disc: 0.08};
  const B = T(o, a), Z = T({...o, growVol: 0, growRate: 0, growCost: 0}, a), G = T({...o, growVol: 0.1}, a);
  return {same: B.npv === Z.npv && B.payback === Z.payback, grows: G.totB > B.totB}; });
check("T09", "0% growth unchanged", true, r.same);
check("T09", "volume growth raises value", true, r.grows);
// T10 incomplete platform: every financial output marked not calculable
r = await pg.evaluate(() => { applyTemplate("support"); state.platform = "copilotstudio"; ACTIONS.find(a => a.id === "image").on = true; render();
  const out = {tiles: ["t-value", "t-roi", "t-npv", "t-pay"].map(id => $(id).textContent).join(""), chart: $("ch-cash").textContent.startsWith("Not calculable"),
    verdict: $("verdict").textContent.startsWith("Incomplete"), cases: $("cases-out").textContent.includes("Not calculable"),
    lead: JSON.stringify(leadData(summaryData())).includes("Not calculable")};
  ACTIONS.find(a => a.id === "image").on = false; state.platform = "foundry"; render(); return out; });
check("T10", "tiles", "————", r.tiles);
check("T10", "charts, verdict, cases, PDF and text", true, r.chart && r.verdict && r.cases && r.lead);
// T11 conservative case can go negative (no floor at zero)
r = await pg.evaluate(() => { const o = {success: 0.7, review: 1, remediate: 6}, a = {qa: {on: true, vol: 2000, saved: 4}};
  const base = T(o, a), cons = scenario("foundry", caseParams({...inputs(), ...o, cache: 0, rate: 60, capture: 1, ramp: 0, build: 0, platformMonthly: 0, maint: 0, ops: 0, licenses: 0, retest: 0, extFixed: 0, extVar: 0, duration: 0, overhead: 0, discount: 0, growVol: 0, growRate: 0, growCost: 0}, "cv"));
  return {base: base.value, cons: cons.value}; });
check("T11", "base value positive", true, r.base > 0);
check("T11", "conservative value negative", true, r.cons < 0);
// T12 share-link round trip of every new field
r = await pg.evaluate(async () => { applyTemplate("support"); render();
  const vals = {ops: 250, extFixed: 400, extVar: 150, growVol: 5, growRate: 3, growCost: 2, duration: 6, review: 3, remediate: 7, outFail: 20, cv_vol: -30};
  Object.entries(vals).forEach(([k, v]) => $(k).value = v); $("buildPhase").value = "even"; state.hosting.anthropic = 650; render();
  const code = await encodeState(); return {code, npv: $("t-npv").textContent}; });
const pg2 = await ctx.newPage();
await pg2.goto(page + "#s=" + r.code);
await pg2.waitForFunction(() => typeof P !== "undefined" && P && document.getElementById("t-npv").textContent);
await pg2.waitForTimeout(300);
const back = await pg2.evaluate(() => ({vals: ["ops", "extFixed", "extVar", "growVol", "growRate", "growCost", "duration", "review", "remediate", "outFail", "cv_vol"].map(k => $(k).value).join(","),
  phase: $("buildPhase").value, host: state.hosting.anthropic, npv: $("t-npv").textContent}));
check("T12", "fields restored", "250,400,150,5,3,2,6,3,7,20,-30", back.vals);
check("T12", "build timing and per-platform hosting restored", "even/650", back.phase + "/" + back.host);
check("T12", "same NPV after reload", r.npv, back.npv);

check("—", "page errors", 0, errors.filter(e => !/fetch|Failed to load/i.test(e)).length);
await browser.close();
console.log(fails ? `\n${fails} check(s) failed` : "\nAll checks passed");
process.exit(fails ? 1 : 0);
