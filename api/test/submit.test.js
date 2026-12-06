import test from "node:test";
import assert from "node:assert/strict";
import { createSubmitHandler, MAX_BODY_BYTES } from "../src/lib/submit.js";
import { safeLogger } from "../src/lib/log.js";
import { PUBLIC_MESSAGES } from "../src/lib/respond.js";

const ORIGIN = "https://applied-ai-center.com";
const MARK = { name: "Zed Markerson", email: "pii-marker-7731@example.com", message: "secret-message-marker-7731", ip: "203.0.113.77", token: "token-marker-7731" };

function setup(over = {}) {
  const lines = [];
  const queued = [];
  const d = {
    allowedOrigins: ["applied-ai-center.com"],
    verifyCaptcha: async () => ({ ok: true, reason: "ok" }),
    rateLimit: async () => ({ allowed: true, reason: "ok" }),
    enqueue: async r => { queued.push(r); },
    log: safeLogger((level, line) => lines.push(level + " " + line)),
    newId: () => "ref-1",
    now: () => new Date("2026-12-06T12:00:00Z"),
    ...over,
  };
  return { handle: createSubmitHandler(d), lines, queued };
}

function req({ method = "POST", origin = ORIGIN, type = "application/json", body, headers = {} } = {}) {
  const text = body === undefined
    ? JSON.stringify({ name: MARK.name, email: MARK.email, message: MARK.message, turnstileToken: MARK.token })
    : typeof body === "string" ? body : JSON.stringify(body);
  const h = new Map(Object.entries({ "x-client-ip": MARK.ip, ...(origin ? { origin } : {}), ...(type ? { "content-type": type } : {}), ...headers }));
  return { method, headers: h, text: async () => text };
}
const parse = r => JSON.parse(r.body);

test("happy path: 202, queued with server-set id and time, CORS for our origin", async () => {
  const s = setup();
  const r = await s.handle(req());
  assert.equal(r.status, 202);
  assert.deepEqual(parse(r), { ok: true, code: "received", message: PUBLIC_MESSAGES.received, ref: "ref-1" });
  assert.equal(r.headers["Access-Control-Allow-Origin"], ORIGIN);
  assert.deepEqual(s.queued, [{ id: "ref-1", receivedAt: "2026-12-06T12:00:00.000Z", name: MARK.name, email: MARK.email, message: MARK.message }]);
});

test("every response carries the security headers", async () => {
  const s = setup();
  for (const r of [await s.handle(req()), await s.handle(req({ body: "{" })), await s.handle(req({ method: "OPTIONS" }))]) {
    assert.equal(r.headers["Cache-Control"], "no-store");
    assert.equal(r.headers["X-Content-Type-Options"], "nosniff");
    assert.match(r.headers["Content-Security-Policy"], /default-src 'none'/);
  }
});

test("preflight: allowed origin gets CORS headers, others get none", async () => {
  const s = setup();
  const ok = await s.handle(req({ method: "OPTIONS" }));
  assert.equal(ok.status, 204);
  assert.equal(ok.headers["Access-Control-Allow-Methods"], "POST, OPTIONS");
  const bad = await s.handle(req({ method: "OPTIONS", origin: "https://evil.example" }));
  assert.equal(bad.status, 403);
  assert.equal(bad.headers["Access-Control-Allow-Origin"], undefined);
});

test("rejects other origins, missing origin, other methods and content types", async () => {
  const s = setup();
  assert.equal((await s.handle(req({ origin: "https://evil.example" }))).status, 403);
  assert.equal((await s.handle(req({ origin: "" }))).status, 403);
  assert.equal((await s.handle(req({ method: "GET" }))).status, 405);
  assert.equal((await s.handle(req({ type: "application/x-www-form-urlencoded" }))).status, 415);
  assert.equal((await s.handle(req({ type: "text/plain" }))).status, 415);
  assert.equal(s.queued.length, 0);
});

test("rejects oversized bodies (declared or actual)", async () => {
  const s = setup();
  assert.equal((await s.handle(req({ headers: { "content-length": String(MAX_BODY_BYTES + 1) } }))).status, 413);
  assert.equal((await s.handle(req({ body: { name: "a", email: "a@b.co", message: "x".repeat(MAX_BODY_BYTES), turnstileToken: "t" } }))).status, 413);
});

test("bad JSON and validation errors return 400 with field codes only", async () => {
  const s = setup();
  const bad = await s.handle(req({ body: "{not json" }));
  assert.equal(bad.status, 400);
  const v = await s.handle(req({ body: { name: "", email: "nope", message: "hi", turnstileToken: "t" } }));
  assert.equal(v.status, 400);
  assert.deepEqual(parse(v).fields, { name: "required", email: "invalid" });
  assert.equal(parse(v).message, PUBLIC_MESSAGES.invalid);
});

test("CAPTCHA missing or failed: 403, nothing queued, rate limit not touched", async () => {
  let limited = 0;
  const s = setup({ verifyCaptcha: async () => ({ ok: false, reason: "token_rejected" }), rateLimit: async () => { limited++; return { allowed: true }; } });
  assert.equal((await s.handle(req())).status, 403);
  assert.equal((await s.handle(req({ body: { name: "a", email: "a@b.co", message: "m" } }))).status, 403);
  assert.equal(limited, 0, "bots that fail the CAPTCHA don't use up the shared daily cap");
  assert.equal(s.queued.length, 0);
});

test("rate limited: 429 with Retry-After", async () => {
  const s = setup({ rateLimit: async () => ({ allowed: false, reason: "ip_limit" }) });
  const r = await s.handle(req());
  assert.equal(r.status, 429);
  assert.equal(r.headers["Retry-After"], "3600");
  assert.equal(parse(r).message, PUBLIC_MESSAGES.rate_limited);
});

test("failures inside return a generic 503 with no internal detail", async () => {
  for (const over of [
    { enqueue: async () => { throw new Error("Storage account contactdev at 10.0.0.4 refused: AuthorizationFailure"); } },
    { verifyCaptcha: async () => { throw new Error("boom stack"); } },
    { rateLimit: async () => { throw new Error("table down"); } },
  ]) {
    const s = setup(over);
    const r = await s.handle(req());
    assert.equal(r.status, 503);
    assert.deepEqual(Object.keys(parse(r)).sort(), ["code", "message", "ok", "ref"]);
    assert.doesNotMatch(r.body, /Storage|10\.0|Authorization|boom|stack|table/);
  }
});

test("logs never contain the name, email, message, IP or token", async () => {
  const runs = [
    setup(), setup({ verifyCaptcha: async () => ({ ok: false, reason: "token_rejected" }) }),
    setup({ rateLimit: async () => ({ allowed: false, reason: "ip_limit" }) }),
    setup({ enqueue: async () => { throw new Error(`failed for ${MARK.email}`); } }),
  ];
  const all = [];
  for (const s of runs) {
    await s.handle(req());
    await s.handle(req({ body: { name: MARK.name, email: "bad " + MARK.email, message: MARK.message, turnstileToken: MARK.token } }));
    all.push(...s.lines);
  }
  assert.ok(all.length >= 8);
  const text = all.join("\n");
  for (const v of Object.values(MARK)) assert.equal(text.includes(v), false, `log leaked ${v}`);
  assert.match(text, /"ref":"ref-1"/);
});

test("the safe logger drops unknown fields and free text", () => {
  const lines = [];
  const log = safeLogger((l, line) => lines.push(line));
  log.info("x", { ref: "abc", email: MARK.email, reason: "has spaces and @", fields: ["email", "Bad Field!"] });
  assert.deepEqual(JSON.parse(lines[0]), { event: "x", ref: "abc", fields: ["email"] });
});
