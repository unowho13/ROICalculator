import assert from "node:assert/strict";
import fs from "node:fs";
import { section, missing, addEntries } from "../scripts/specialized.mjs";
import { family } from "../scripts/model-candidates.mjs";

const real = JSON.parse(fs.readFileSync(new URL("../data/specialized.json", import.meta.url), "utf8"));
const caps = JSON.parse(fs.readFileSync(new URL("../data/capabilities.json", import.meta.url), "utf8")).capabilities;
const pricing = JSON.parse(fs.readFileSync(new URL("../site/pricing.json", import.meta.url), "utf8"));
for (const e of real) {
  assert.ok(e.sources.length && e.sources.every(s => s.url.startsWith("https://")), `${e.name} has sources`);
  assert.ok(!pricing.models.some(m => m.name === e.name || (e.covers || []).includes(m.id)), `${e.name} isn't in the calculator while the page says it's not`);
}
const md = section(real);
assert.match(md, /GPT-6 Rosalind/); assert.match(md, /too specialized/); assert.match(md, /\(\/contact\.html\)/);
assert.equal(section([]), "");
assert.deepEqual(missing(real, [{ base: "gpt-6-rosalind", name: "x", vendor: "OpenAI" }], caps), [], "Rosalind is covered");
const d = (name, url, id = null) => ({ id, name, vendor: "V", area: "a", released: null, what: "w", uses: "u", access: null, sources: [{ title: "t", url }] });
const urls = new Set(["https://ok", "http://plain"]), list = structuredClone(real);
const wanted = [{ id: "gpt-7-rosalind", name: "GPT-7 Rosalind" }];
const added = addEntries(list, [d("No Source", "https://made-up"), d("Insecure", "http://plain"), d("Gpt 7 Rosalind", "https://ok", "gpt-7-rosalind"), d("Star Mapper", "https://ok"), d("Star Mapper", "https://ok")], urls, wanted, family, "2027-02-01");
assert.deepEqual(added.map(e => e.name), ["GPT-7 Rosalind", "Star Mapper"]);
assert.ok(!list.some(e => e.name === "GPT-6 Rosalind"), "a newer version replaces the older one");
assert.ok(list.find(e => e.name === "GPT-7 Rosalind").covers.includes("life-sciences"));
assert.ok(!section([{ ...d("A <script> [x](y)", "https://ok"), on: "2027-01-01" }]).includes("<script>"), "markup is stripped");
console.log("specialized: all tests passed");
