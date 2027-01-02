// Calculation checks for the ROI calculator page (T01–T12 from the v1.4 review, T13–T19 from the v1.5 corrections, T20–T26 input bounds and display caps in 1.8, T27 specialty models, T28 Common and All view, T29 Analyze an image).
// Runs the real page in a headless browser and checks its own scenario() results.
// Needs Playwright with Chromium installed (not a project dependency):  npm run test-calc
import { createRequire } from "module";
import { fileURLToPath } from "url";
import path from "path";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { console.error("Playwright isn't installed. Install it (npm i -g playwright && npx playwright install chromium) and run again."); process.exit(2); }

const page = "file://" + path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../site/tools/ai-agent-roi-calculator/index.html");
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

// ---- v1.5 corrections (third review): T13–T19 ----
// T13 value capture per action: +100 hrs and −20 hrs at 75% capture and $55/hr → 80 net hrs, (100 × 75% − 20) × $55 = $3,025
r = await pg.evaluate(() => { const S = T({review: 10, capture: 0.75, rate: 55}, {qa: {on: true, vol: 100, saved: 70}, rag: {on: true, vol: 120, saved: 0}}); return {hrs: S.hrs, value: S.value}; });
check("T13", "net hours", 80, r.hrs);
check("T13", "value, capture only on the saving action", 3025, r.value);
// T14 all actions negative at 25% capture → charged in full
r = await pg.evaluate(() => T({review: 10, capture: 0.25}, {rag: {on: true, vol: 120, saved: 0}}).value);
check("T14", "all-negative value not discounted", -1200, r);
// T15 actions that net to zero hours → value negative (saving discounted, added work in full); zero inputs stay zero
r = await pg.evaluate(() => { const S = T({review: 10, capture: 0.75}, {qa: {on: true, vol: 100, saved: 22}, rag: {on: true, vol: 120, saved: 0}});
  return {hrs: S.hrs, value: S.value, zero: T({}, {}).value}; });
check("T15", "net hours zero", 0, r.hrs);
check("T15", "value −$300 (20 × 75% − 20) × $60", -300, r.value);
check("T15", "no inputs → zero", 0, r.zero);
// T16 chart geometry for −$3,000, +$5,000 and $0
r = await pg.evaluate(() => { const parts = [{k: "AI usage", v: 2000, c: "#111"}];
  const one = v => { const svg = costValueSVG(parts, v, 400, PAL_PRINT); const paths = [...svg.matchAll(/<path d="([^"]+)" style="fill:([^;"]+)/g)];
    const val = paths.find(x => /Value/.test(svg.slice(svg.indexOf(x[0]), svg.indexOf("</path>", svg.indexOf(x[0])))));
    return {nan: /NaN|Infinity/.test(svg), neg: !!val && val[2] === PAL_PRINT.neg, pos: !!val && val[2] === PAL_PRINT.val, leftward: !!val && /^M[\d.]+,[\d.]+ h-/.test(val[1]), label: svg.includes(fmt$(v)), none: !val}; };
  return {n: one(-3000), p: one(5000), z: one(0)}; });
check("T16", "−$3,000 drawn left, red, labeled", true, r.n.neg && r.n.leftward && r.n.label && !r.n.nan);
check("T16", "+$5,000 drawn right, green, labeled", true, r.p.pos && !r.p.leftward && r.p.label && !r.p.nan);
check("T16", "$0 labeled with no bar", true, r.z.none && r.z.label && !r.z.nan);
// T17 outcome mode reconciles in every case: current cost − post-AI cost = value − running cost
r = await pg.evaluate(() => { const o = {maint: 300, outCount: 100, outCost: 10, outResolved: 0.6, outResidual: 2, outFail: 0.25}; T(o, {}, "outcome");
  const p = {...inputs(), ...o, cache: 0, rate: 60, success: 1, capture: 1, ramp: 0, build: 0, platformMonthly: 0, ops: 0, licenses: 0, retest: 0, phone: 0, extFixed: 0, extVar: 0, prodChance: 1, overhead: 0, discount: 0, duration: 0};
  return ["cv", "op"].map(k => { const cp = caseParams(p, k), S = scenario("foundry", cp); return S.outN * cp.outCost - S.postAI - (S.value - S.monthly); }); });
check("T17", "conservative reconciles", 0, r[0]);
check("T17", "optimistic reconciles", 0, r[1]);
// T18 production chance 60%: main NPV risk-adjusted, platform comparison labeled "if launched" on screen and in the PDF
r = await pg.evaluate(() => { applyTemplate("support"); $("prodChance").value = 60; render();
  const out = {main: $("co-npv-h").textContent, plat: $("pc-npv-h").textContent, pdf: (buildReport(), $("report").innerHTML.includes("<th>NPV if launched</th>"))};
  $("prodChance").value = 100; render(); out.full = $("pc-npv-h").textContent; return out; });
check("T18", "case table", "Risk-adj. NPV", r.main);
check("T18", "platform table", "NPV if launched", r.plat);
check("T18", "PDF platform table", true, r.pdf);
check("T18", "at 100% just NPV", "NPV", r.full);
// T19 phased 4-month build: no benefit during the build (presentation changes leave cash flow alone)
r = await pg.evaluate(() => T({build: 40000, duration: 4, buildPhase: "even", capture: 0.75}, {qa: {on: true, vol: 1000, saved: 10}}).series.slice(0, 5).map(Math.round).join(","));
check("T19", "months 0–4 spend only", "0,-10000,-20000,-30000,-40000", r);

// T20–T24 (v1.8 input bounds and labels): typed values outside a field's range are held to it
r = await pg.evaluate(() => { applyTemplate("support"); state.platform = "foundry"; render(); setMode("time");
  const set = (id, v) => { $(id).value = v; }; set("maint", -5000); set("capture", 150); set("cache", 150); set("overhead", -150); set("disc", -150); set("growVol", -150); set("horizon", 0);
  const p = inputs(); set("maint", 1500); set("capture", 75); set("cache", 40); set("overhead", 15); set("disc", 8); set("growVol", 0); set("horizon", 24);
  return [p.maint, p.capture, p.cache, p.overhead, p.disc, p.growVol, p.horizon].join(","); });
check("T20", "maint, capture, cache, overhead, disc, growVol, horizon clamped", "0,1,0.95,0,0,-0.5,6", r);
r = await pg.evaluate(() => { const S = T({}, {qa: {on: true, vol: 100, saved: 10}}); return isFinite(S.npv) && isFinite(S.roi); });
check("T21", "no NaN results", true, r);
r = await pg.evaluate(() => [plural("call"), plural("inquiry"), plural("pull request review"), plural("box"), plural("day")].join(","));
check("T22", "plural outcome labels", "calls,inquiries,pull request reviews,boxes,days", r);
r = await pg.evaluate(() => { applyTemplate("custom"); render(); const out = [$("t-roi").textContent, $("t-npv").textContent, $("t-roi-sub").textContent]; applyTemplate("support"); render(); return out.join("|"); });
check("T23", "no actions: no financial results", "—|—|No actions turned on", r);
r = await pg.evaluate(() => { applyTemplate("support"); $("rate").value = 0; render(); const v = $("verdict").innerText; $("rate").value = 45; render(); return /produces no value/.test(v); });
check("T24", "zero value verdict", true, r);

r = await pg.evaluate(() => [fmtPct(11.4), fmtPct(-12), fmtPct(1.88)].join("|"));
check("T25", "ROI display cap", ">1,000%|<−1,000%|188%", r);
r = await pg.evaluate(() => { applyTemplate("support"); state.platform = "foundry"; setMode("time"); $("prodChance").value = 10; render(); const v = $("verdict").innerText; $("prodChance").value = 100; render(); return v.startsWith("Too risky"); });
check("T26", "verdict uses risk-adjusted NPV", true, r);
// Specialty models (cybersecurity, healthcare, legal...) are never recommended, even when they are the cheapest or the only option left.
r = await pg.evaluate(() => {
  const saved = P.models; const cheap = {...saved.find(m => m.platforms.includes("openai") && !m.specialty), id: "t27", name: "T27 specialty", specialty: "cybersecurity", prices: {pin: 0.0001, pout: 0.0001}};
  P.models = [...saved, cheap]; applyTemplate("support"); const a = recommend("openai").m.id;
  P.models = saved.map(m => m.platforms.includes("openai") ? {...m, specialty: m.specialty || "test"} : m); const b = recommend("openai").m?.specialty ? "fallback" : "other";
  P.models = saved; render(); return [a !== "t27", b].join("|");
});
check("T27", "specialty models never recommended (falls back only if nothing else)", "true|fallback", r);

// T28 Common and All view: display only. Anything switched on is always visible, and results don't depend on the view.
r = await pg.evaluate(() => {
  const rows = () => [...document.querySelectorAll("#actions input[data-k=on]")].map(x => x.dataset.a), prof = () => document.querySelectorAll("#profiles tr").length;
  const out = {}, tiles = () => ["t-run", "t-value", "t-roi", "t-npv"].map(id => $(id).textContent).join("|");
  const extra = ACTIONS.filter(a => !a.common).map(a => a.id), common = ACTIONS.filter(a => a.common).map(a => a.id);
  applyTemplate("support"); state.platform = "foundry"; $("view-common").click();
  out.common = rows().join() === common.join() && prof() === common.length; const t = tiles();
  $("view-all").click(); out.all = rows().length === ACTIONS.length && prof() === ACTIONS.length; out.same = t === tiles();
  out.extras = extra.every(id => { const box = document.querySelector(`#actions input[data-a="${id}"][data-k=on]`); $("view-all").click(); document.querySelector(`#actions input[data-a="${id}"][data-k=on]`).click(); $("view-common").click();
    const shown = rows().includes(id), before = tiles(); $("view-all").click(); const ok = shown && before === tiles(); ACTIONS.find(a => a.id === id).on = false; return ok; });
  applyTemplate("voice"); $("view-common").click(); out.template = rows().includes("voice") && !rows().includes("image");
  const box = document.querySelector('#actions input[data-a="voice"][data-k=vol]'); box.value = 1234; box.dispatchEvent(new Event("input"));
  const vr = scenario("foundry", inputs(), pickModels("foundry")).rows.find(x => x.a.id === "voice"); out.cost = box.closest("tr").cells[4].textContent === fmt$(vr.u * 1234);
  // Edits in the token table reach the right action when rows are hidden
  state.platform = "copilotstudio"; render(); const m = document.querySelector('#profiles input[data-a="voice"][data-k=minutes]'); out.used = !m.classList.contains("unused"); m.value = 9; m.dispatchEvent(new Event("input")); out.edit = ACTIONS.find(a => a.id === "voice").minutes === 9;
  state.platform = "foundry"; applyTemplate("support"); render(); return out;
});
for (const [k, label] of Object.entries({common: "Common shows only common actions, in both tables", all: "All shows every action", same: "results identical in both views", extras: "a switched-on extra stays visible in Common, same results", template: "a template's extra action shows in Common", cost: "cost cell belongs to the right row when rows are hidden", used: "token table marks the right fields", edit: "token table edits the right action"})) check("T28", label, true, r[k]);

// T29 Analyze an image: 1,000 photos × (2,000 in × $3 + 300 out × $15) / 1M = $10.50 with no caching; Copilot Studio (2 + 1.5 × 2.3) credits
r = await pg.evaluate(() => { const a = {vision: {on: true, vol: 1000, saved: 5}}, saved = P.models; applyTemplate("custom");
  const m = {...saved[0], id: "t29", specialty: undefined, textOnly: false, prices: {pin: 3, pout: 15}};
  T({}, a); const p = {...inputs(), cache: 0, overhead: 0, discount: 0}, act = ACTIONS.find(x => x.id === "vision"), cr = P.copilotStudioCredits;
  const out = {cost: 1000 * unitCost(act, "foundry", m, null, null, p), cs: unitCost(act, "copilotstudio", m, null, null, {...p, m365: false}), want: (cr.generativeAnswer + cr.aiToolStandardPer1kTokens * 2.3) * plat("copilotstudio").creditPrice,
    gh: unitCost(act, "github", m, null, null, p), hrs: T({}, a).hrs, time: 1000 * 5 / 60};
  P.models = [...saved.map(x => x), {...m, id: "t29b", name: "T29 text only", platforms: ["openai", "bedrock"], tier: "Fast", textOnly: true, prices: {pin: 0.00001, pout: 0.00001}}];
  out.rec = P.platforms.filter(x => SUPPORT[x.id].includes("vision") && x.billing !== "credits").every(x => !recommend(x.id).m.textOnly);
  ACTIONS.forEach(x => x.on = x.id === "qa"); out.back = recommend("openai").m.id === "t29b";
  P.models = saved; applyTemplate("support"); render(); return out; });
check("T29", "image analysis tokens × price", 10.5, r.cost);
check("T29", "image analysis on Copilot Studio", r.want, r.cs, 1e-9);
check("T29", "not offered on GitHub Copilot", null, r.gh);
check("T29", "hours saved", r.time, r.hrs);
check("T29", "text-only models not recommended for images", true, r.rec);
check("T29", "text-only models still recommended for other work", true, r.back);

// T30 Transcription, computer use, deep research, classifying and video: each cost worked out by hand, no caching, overhead or discount
r = await pg.evaluate(() => { applyTemplate("custom"); const p = {...inputs(), cache: 0, overhead: 0, discount: 0, m365: false}, m = {...P.models[0], prices: {pin: 1, pout: 5}}, A = id => ACTIONS.find(a => a.id === id), u = (id, pid, q = p) => unitCost(A(id), pid, m, null, null, q);
  const lists = {transcriptionModels: [{id: "tr", name: "tr", platforms: ["openai"], prices: {perMinute: 0.01}}], videoModels: [{id: "v2", name: "v2", platforms: ["google"], prices: {perSecond: 0.4}}, {id: "v1", name: "v1", platforms: ["google"], prices: {perSecond: 0.1}}],
    decisionModels: [{id: "d", name: "d", platforms: ["openai"], prices: {pin: 0.1, pout: 0}}], searchPrices: [{id: "s", name: "s", platforms: ["openai"], prices: {perSearch: 0.014}}]};
  const keep = Object.fromEntries(Object.keys(lists).map(k => [k, P[k]])); Object.assign(P, lists);
  const cr = P.copilotStudioCredits, cp = plat("copilotstudio").creditPrice;
  const o = {tr: u("transcribe", "openai"), comp: u("computer", "openai"), res: u("research", "openai"), cls: u("classify", "openai"), clsCache: u("classify", "openai", {...p, cache: 0.5}), clsText: u("classify", "anthropic"), vid: u("video", "google"),
    csComp: u("computer", "copilotstudio"), csWant: 20 * cr.agentAction * cp, csM365: u("computer", "copilotstudio", {...p, m365: true}) > 0, csCls: u("classify", "copilotstudio"), csClsWant: (cr.generativeAnswer + cr.aiToolStandardPer1kTokens * 1.01) * cp, na: [u("video", "openai"), u("transcribe", "anthropic"), u("research", "github")].every(x => x === null)};
  state.extra = {video: {google: "v2"}}; o.pick = u("video", "google"); Object.assign(P, keep);
  // Share link keeps the pick; recommendation skips models without computer use
  state.platform = "google"; A("video").on = A("computer").on = true; state.extra = {video: {google: "veo31"}}; render(); const before = scenario("google", inputs(), pickModels("google")).ai, snap = JSON.parse(JSON.stringify(snapshot())); applyTemplate("support"); restore(snap); render();
  o.link = state.extra.video.google === "veo31" && scenario("google", inputs(), pickModels("google")).ai === before; o.sel = $("x-video").value === "veo31";
  $("use-rec").click(); o.reset = $("x-video").value === "veo31lite"; o.cu = P.platforms.filter(x => x.billing !== "credits" && SUPPORT[x.id].includes("computer")).every(x => !recommend(x.id).m.noComputerUse);
  state.platform = "foundry"; applyTemplate("support"); render(); o.hidden = !$("xmodels").children.length; return o; });
check("T30", "transcription 30 min × $0.01", 0.3, r.tr, 1e-9);
check("T30", "computer use 20 steps × (20,000 × $1 + 200 × $5) / 1M", 0.42, r.comp, 1e-9);
check("T30", "deep research 250K × $1 + 60K × $5 + 80 searches × $0.014", 1.67, r.res, 1e-9);
check("T30", "classify 1,000 tokens × $0.10 per 1M", 0.0001, r.cls, 1e-12);
check("T30", "classify: no caching discount on decision models", r.cls, r.clsCache, 1e-12);
check("T30", "classify falls back to the text model", 0.00105, r.clsText, 1e-12);
check("T30", "video 3 tries × 8 s × $0.10, cheapest by default", 2.4, r.vid, 1e-9);
check("T30", "video with a picked model", 9.6, r.pick, 1e-9);
check("T30", "computer use on Copilot Studio", r.csWant, r.csComp, 1e-9);
check("T30", "classify on Copilot Studio", r.csClsWant, r.csCls, 1e-9);
for (const [k, label] of Object.entries({csM365: "Microsoft 365 license doesn't waive computer use", na: "not offered where there's no price", link: "share link keeps the video model", sel: "selector shows the pick", reset: "Use recommended resets it", cu: "models without computer use not recommended for it", hidden: "extra selectors hidden when not needed"})) check("T30", label, true, r[k]);

check("—", "page errors", 0, errors.filter(e => !/fetch|Failed to load/i.test(e)).length);
await browser.close();
console.log(fails ? `\n${fails} check(s) failed` : "\nAll checks passed");
process.exit(fails ? 1 : 0);
