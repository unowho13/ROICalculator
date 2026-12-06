import test from "node:test";
import assert from "node:assert/strict";
import { verifyTurnstile, SITEVERIFY_URL } from "../src/lib/turnstile.js";

const opts = (reply, extra = {}) => ({
  secret: "s3cret", hostnames: ["applied-ai-center.com"], action: "contact",
  fetchImpl: async (url, init) => {
    assert.equal(url, SITEVERIFY_URL);
    assert.equal(init.method, "POST");
    assert.equal(init.body.get("remoteip"), null, "no visitor IP is sent to Cloudflare");
    return typeof reply === "function" ? reply(init) : { ok: true, json: async () => reply };
  },
  ...extra,
});

test("passes a valid token for our hostname and action", async () => {
  const r = await verifyTurnstile("tok", opts({ success: true, hostname: "applied-ai-center.com", action: "contact" }));
  assert.deepEqual(r, { ok: true, reason: "ok" });
});

test("fails a rejected token", async () => {
  assert.equal((await verifyTurnstile("tok", opts({ success: false, "error-codes": ["invalid-input-response"] }))).reason, "token_rejected");
});

test("fails a reused or expired token", async () => {
  assert.equal((await verifyTurnstile("tok", opts({ success: false, "error-codes": ["timeout-or-duplicate"] }))).reason, "token_reused_or_expired");
});

test("fails a token solved on another site (preview token at prod)", async () => {
  const r = await verifyTurnstile("tok", opts({ success: true, hostname: "proud-sand-0d8d5250f-3.eastus2.5.azurestaticapps.net", action: "contact" }));
  assert.equal(r.reason, "wrong_hostname");
});

test("fails a token for a different action", async () => {
  assert.equal((await verifyTurnstile("tok", opts({ success: true, hostname: "applied-ai-center.com", action: "login" }))).reason, "wrong_action");
});

test("fails closed on Cloudflare errors, bad JSON and timeouts", async () => {
  assert.equal((await verifyTurnstile("t", opts(() => ({ ok: false, status: 500 })))).ok, false);
  assert.equal((await verifyTurnstile("t", opts(() => ({ ok: true, json: async () => { throw new SyntaxError("x"); } })))).ok, false);
  // AbortSignal.timeout doesn't hold the event loop open, so a keep-alive timer stands in for the pending network call.
  const slow = opts(init => new Promise((_, rej) => {
    const keep = setTimeout(() => {}, 2000);
    init.signal.addEventListener("abort", () => { clearTimeout(keep); rej(init.signal.reason); });
  }), { timeoutMs: 20 });
  assert.deepEqual(await verifyTurnstile("t", slow), { ok: false, reason: "siteverify_timeout" });
});

test("fails closed with no secret configured", async () => {
  assert.equal((await verifyTurnstile("t", { ...opts({}), secret: "" })).reason, "not_configured");
});
