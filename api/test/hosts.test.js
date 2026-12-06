import test from "node:test";
import assert from "node:assert/strict";
import { parseList, hostMatches, originAllowed } from "../src/lib/hosts.js";

const prod = parseList("applied-ai-center.com");
const dev = parseList("proud-sand-0d8d5250f-*.eastus2.5.azurestaticapps.net, localhost");

test("exact host only on prod", () => {
  assert.equal(originAllowed("https://applied-ai-center.com", prod), true);
  for (const o of ["http://applied-ai-center.com", "https://www.applied-ai-center.com", "https://applied-ai-center.com.evil.net",
    "https://applied-ai-center.com:8443", "https://applied-ai-center.com/x", "null", "", undefined]) {
    assert.equal(originAllowed(o, prod), false, String(o));
  }
});

test("wildcard matches one label only", () => {
  assert.equal(hostMatches("proud-sand-0d8d5250f-41.eastus2.5.azurestaticapps.net", dev), true);
  assert.equal(hostMatches("proud-sand-0d8d5250f-a.b.eastus2.5.azurestaticapps.net", dev), false);
  assert.equal(hostMatches("proud-sand-0d8d5250f-.eastus2.5.azurestaticapps.net", dev), false);
  assert.equal(hostMatches("proud-sand-0d8d5250f-41.eastus2.5.azurestaticapps.net.evil.com", dev), false);
  assert.equal(hostMatches("PROUD-SAND-0D8D5250F-41.EASTUS2.5.AZURESTATICAPPS.NET", dev), true);
});

test("prod list never matches a preview site", () => {
  assert.equal(originAllowed("https://proud-sand-0d8d5250f-41.eastus2.5.azurestaticapps.net", prod), false);
});
