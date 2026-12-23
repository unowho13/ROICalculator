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
const mai = newModels(indexLiteLLM(lite), {}, pricing).find(n => n.name === "MAI Code 1.1 Flash");
assert.deepEqual(mai.platforms, ["foundry"], "What's New leaves out platforms that retired the model");
assert.equal(candidates({ pricing, lite, scores, today, decisions: { "gemini-helium": { decision: "hold" } } }).some(c => c.base === "gemini-helium"), true, "held models stay on the list");
const row = n => `| ${n} | V | $1 / $2 | Claude API |`;
const shown = addStatus(["| Model | Vendor | Price per 1M tokens (in / out) | Where you can use it |", "|---|---|---|---|", row("Claude Opus 5.5"), row("MAI Code 1.1 Flash"), row("Gemini Helium"), "", row("other table")].join("\n"),
  pricing, { "mai-code-1-1-flash": { decision: "skip", on: "2026-12-23", why: "retired" } }).split("\n");
assert.equal(shown[1], "|---|---|---|---|---|");
assert.match(shown[2], /\| Yes \|$/);
assert.match(shown[3], /\| No: retired \|$/);
assert.match(shown[4], /\| Not yet: waiting for a person to review it \|$/);
assert.equal(shown[6], row("other table"), "other tables are left alone");
console.log("model-candidates: all tests passed");
