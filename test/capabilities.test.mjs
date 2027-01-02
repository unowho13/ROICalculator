import assert from "node:assert/strict";
import fs from "node:fs";
import { newModes, addDrafts, decide, toMarkdown } from "../scripts/capabilities.mjs";

const real = JSON.parse(fs.readFileSync(new URL("../data/capabilities.json", import.meta.url), "utf8"));
const page = fs.readFileSync(new URL("../page.src.html", import.meta.url), "utf8");
const block = page.slice(page.indexOf("const ACTIONS = ["), page.indexOf("];", page.indexOf("const ACTIONS = [")));
const onPage = [...block.matchAll(/\{id:"([a-z-]+)"/g)].map(m => m[1]);
// The approval gate: an action can't be on the page unless the registry says it's live.
assert.deepEqual(onPage.sort(), real.capabilities.filter(c => c.status === "live").map(c => c.id).sort(), "page actions match the live capabilities");
assert.equal(new Set(real.capabilities.map(c => c.id)).size, real.capabilities.length, "ids are unique");

const reg = { plumbing: ["chat"], capabilities: [{ id: "image", name: "Generate an image", status: "live", modes: ["image_generation"] }, { id: "cells", name: "Cell research", status: "rejected" }] };
const e = (mode, litellm_provider = "openai") => ({ mode, litellm_provider });
const modes = newModes({ a: e("chat"), b: e("image_generation"), c: e("world_model"), d: e("other", "somebody"), sample_spec: e("x") }, reg);
assert.deepEqual(modes, [{ mode: "world_model", models: ["c"] }], "only unclaimed modes from tracked vendors");
const fig = url => ({ value: "1 | 2", basis: "sourced", url });
const draft = name => ({ name, mode: "world_model", what: "w", unit: "u", fit: "f", price: fig("https://ok"), usage: fig("https://made-up"), volume: fig(null), saved: fig(null), costEach: "$1", math: "m" });
const added = addDrafts(reg, [draft("Simulate a world"), draft("Cell Research"), draft("Simulate a world")], new Set(["https://ok"]), modes, "2027-01-04");
assert.deepEqual(added.map(c => [c.id, c.status]), [["simulate-a-world", "proposed"]], "proposed once; a rejected one is not proposed again");
assert.equal(added[0].draft.price.basis, "sourced");
assert.deepEqual(added[0].draft.usage, { value: "1 | 2", basis: "estimate" }, "a page the search didn't return is dropped");
assert.deepEqual(newModes({ c: e("world_model") }, reg), [], "a drafted mode isn't spotted again");
assert.match(toMarkdown(reg), /### Simulate a world/);
assert.match(toMarkdown(reg), /1 \\\| 2/, "table cells are escaped");
assert.throws(() => decide(reg, "simulate-a-world", "rejected"), /--why/);
assert.equal(decide(reg, "simulate-a-world", "rejected", "too specialized").status, "rejected");
assert.equal(toMarkdown(reg), "", "nothing waiting, no issue");
console.log("capabilities: all tests passed");
