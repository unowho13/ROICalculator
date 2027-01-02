import assert from "node:assert/strict";
import { candidates, toMarkdown, addModel, family } from "../scripts/model-candidates.mjs";
import { newModels, indexLiteLLM, addStatus } from "../scripts/whats-new.mjs";

const today = new Date().toISOString().slice(0, 10);
const e = (pin, pout, extra = {}) => ({ mode: "chat", input_cost_per_token: pin / 1e6, output_cost_per_token: pout / 1e6, cache_read_input_token_cost: pin / 2e7, ...extra });
const lite = {
  "claude-opus-5-5": e(4, 20), "claude-opus-5-6": e(4, 20), "global.anthropic.claude-opus-5-6": e(4, 20), "claude-opus-5": e(5, 25),
  "gemini/gemini-helium": e(1.5, 7.5), "github_copilot/gemini-helium": e(1.5, 7.5),
  "azure_ai/MAI-Code-1.1-Flash": e(0.2, 1.2), "github_copilot/mai-code-1.1-flash": e(0.2, 1.2, { deprecation_date: "2026-12-18" }),
  "meta/muse-spark-1.1": e(1.25, 4.25),
};
const pricing = { models: [{ id: "opus55", name: "Claude Opus 5.5", vendor: "Anthropic", altKey: "claude-opus-5-5", platforms: ["anthropic"], prices: { pin: 4, pout: 20 } }] };
const scores = new Map([["claude opus 5.5", { score: 168 }], ["claude opus 5.6", { score: 170 }]]);
const list = candidates({ pricing, lite, scores, today });
const by = Object.fromEntries(list.map(c => [c.base, c]));

assert.deepEqual(family("claude-opus-5-6"), { family: "claude-opus", version: [5, 6] });
assert.equal(by["claude-opus-5-5"], undefined, "a listed model is not a candidate");
assert.equal(by["claude-opus-5-6"].pick, "Add");
assert.deepEqual(by["claude-opus-5-6"].platforms, ["anthropic", "bedrock"]);
assert.equal(by["claude-opus-5"].pick, "Skip", "superseded by a newer version");
assert.equal(by["gemini-helium"].pick, "Hold", "no score yet");
assert.deepEqual(by["mai-code-1-1-flash"].platforms, ["foundry"], "retired platform left out");
assert.equal(by["muse-spark-1-1"], undefined, "not on a tracked platform");
assert.equal(candidates({ pricing, lite, scores, today, decisions: { "gemini-helium": { decision: "skip" } } }).some(c => c.base === "gemini-helium"), false, "decided models are not listed again");
assert.equal(candidates({ pricing, lite, scores: null, today }).find(c => c.base === "claude-opus-5-6").pick, "Hold", "no picks to add without scores");
assert.match(toMarkdown(list), /Suggested: add/);
assert.equal(toMarkdown([]), "");
const p = structuredClone(pricing);
addModel(p, by["claude-opus-5-6"], today);
assert.deepEqual(p.models.map(m => m.id), ["claude-opus-5-6", "opus55"], "placed next to the model it follows");
assert.equal(p.models[0].cacheFactor, 0.05);
assert.equal(p.models[0].textOnly, true, "a model the price list doesn't mark as reading images is flagged");
assert.equal(addModel(structuredClone(pricing), { ...by["claude-opus-5-6"], textOnly: false }, today).textOnly, undefined);
const mai = newModels(indexLiteLLM(lite), {}, pricing).find(n => n.name === "MAI Code 1.1 Flash");
assert.deepEqual(mai.platforms, ["foundry"], "What's New leaves out platforms that retired the model");
assert.equal(candidates({ pricing, lite, scores, today, decisions: { "gemini-helium": { decision: "hold" } } }).some(c => c.base === "gemini-helium"), true, "held models stay on the list");
const row = n => `| ${n} | V | $1 / $2 | Claude API |`;
const shown = addStatus(["| Model | Vendor | Price per 1M tokens (in / out) | Where you can use it |", "|---|---|---|---|", row("Claude Opus 5.5"), row("MAI Code 1.1 Flash"), row("Gemini Helium"), "", row("other table")].join("\n"),
  pricing, { "mai-code-1-1-flash": { decision: "skip", on: "2026-12-23", why: "retired" } }).split("\n");
assert.equal(shown[1], "|---|---|---|---|---|");
assert.match(shown[2], /\| Yes \|$/);
assert.match(shown[3], /\| No: retired \|$/);
assert.match(shown[4], /\| Not yet: held until it has an independent benchmark score \|$/);
assert.equal(shown[6], row("other table"), "other tables are left alone");
// Weekly rule (Joel, 2027-01-02): a new, unscored release that follows a listed model is added; older unscored ones are held.
const lite2 = { ...lite, "claude-opus-5-7": e(4, 20), "claude-mythos-5-2": e(8, 40) };
const old = "2026-01-01";
const r = candidates({ pricing, lite: lite2, scores, today, firstSeen: { "claude-mythos-5-2": old } });
const b2 = Object.fromEntries(r.map(c => [c.base, c]));
assert.equal(b2["claude-opus-5-6"].pick, "Skip", "5.6 superseded by the new 5.7");
assert.equal(b2["claude-opus-5-7"].pick, "Add", "new release following a listed model is added before it has a score");
assert.match(b2["claude-opus-5-7"].why, /follows Claude Opus 5.5/);
assert.equal(b2["claude-mythos-5-2"].pick, "Hold", "older model with no score is held");
assert.equal(candidates({ pricing, lite: lite2, scores, today, firstSeen: { "claude-opus-5-7": old } }).find(c => c.base === "claude-opus-5-7").pick, "Hold", "no longer new: held until scored");
assert.equal(candidates({ pricing, lite: lite2, scores: null, today }).find(c => c.base === "claude-opus-5-7").pick, "Hold", "nothing added when scores can't be read");
assert.match(candidates({ pricing, lite: lite2, scores, today }).find(c => c.base === "claude-mythos-5-2").why, /new model line/, "a new line with no listed predecessor waits for a score");
assert.match(toMarkdown([], [b2["claude-opus-5-7"]]), /Added automatically this week/);
// Specialty models (Joel, 2027-01-02): domain models are added as options (never recommended); capability models are pointed out.
const lite3 = { ...lite, "gpt-6-cyber": e(30, 150), "gpt-6-2-cyber": e(40, 200), "gpt-live-1-2": e(1, 4), "gpt-6-3-astra-law": e(8, 40) };
const r3 = Object.fromEntries(candidates({ pricing, lite: lite3, scores: null, today }).map(c => [c.base, c]));
assert.equal(r3["gpt-6-2-cyber"].pick, "Add", "newest specialty model is added even without scores");
assert.equal(r3["gpt-6-2-cyber"].kind, "specialty");
assert.equal(r3["gpt-6-cyber"].pick, "Skip", "older specialty version is skipped");
assert.equal(r3["gpt-live-1-2"].pick, "Note", "capability model is pointed out, not added");
assert.equal(r3["gpt-6-3-astra-law"].area, "legal");
const p3 = structuredClone(pricing); addModel(p3, r3["gpt-6-2-cyber"], today);
assert.equal(p3.models.find(m => m.id === "gpt-6-2-cyber").specialty, "cybersecurity", "specialty flag keeps it out of recommendations");
assert.match(toMarkdown(Object.values(r3)), /pointed out, not added/);
// Too specialized (Joel, 2027-01-02): life sciences research models are never added, including later versions.
const lite4 = { ...lite, "gpt-6-rosalind": e(10, 50), "gpt-7-rosalind": e(10, 50), "gemini/gemini-robotics-er-2-preview": e(2, 10), "gemini/gemini-robotics-er-2-streaming-preview": e(2, 10) };
const r4 = Object.fromEntries(candidates({ pricing, lite: lite4, scores, today }).map(c => [c.base, c]));
assert.equal(r4["gpt-7-rosalind"].pick, "Skip");
assert.match(r4["gpt-7-rosalind"].why, /too specialized/);
// Robotics is reported in What's New (previews included) and never added.
assert.equal(r4["gemini-robotics-er-2"].pick, "Note");
const robo = s => newModels(indexLiteLLM(lite4), s, pricing).filter(n => n.area === "robotics");
assert.equal(robo({}).length, 1, "the streaming variant isn't listed separately");
assert.equal(robo({ specialtyTracked: true })[0].backlog, true, "already on sale when robotics tracking started");
assert.equal(robo({ specialtyTracked: true, roboticsTracked: true })[0].backlog, false);
const st = addStatus(["| Model | Vendor | Specialty | Price per 1M tokens (in / out) | Where you can use it |", "|---|---|---|---|---|", "| GPT-7 Rosalind | O | life sciences | $1 | x |", "| Gemini Robotics Er 2 Preview | G | robotics | $1 | x |"].join("\n"), pricing, {}).split("\n");
assert.match(st[2], /too specialized/);
assert.match(st[3], /hardware/);
console.log("model-candidates: all tests passed");
