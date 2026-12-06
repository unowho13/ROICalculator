import test from "node:test";
import assert from "node:assert/strict";
import { createSaveHandler, parseMessage, classify, backoffSeconds, MAX_AGE_SECONDS, MAX_DELAY_SECONDS } from "../src/lib/save.js";
import { safeLogger } from "../src/lib/log.js";

const ID = "6f1c2b9e-1d2a-4c3b-9e8f-0a1b2c3d4e5f";
const msg = (o = {}) => ({ id: ID, receivedAt: "2026-12-06T12:00:00.000Z", name: "Ada", email: "ada@example.com", message: "Hi", ...o });
const sqlErr = number => Object.assign(new Error("sql says something with ada@example.com"), { number });
const netErr = code => Object.assign(new Error("connect failed"), { code });

function setup({ insert = async () => {}, at = "2026-12-06T12:05:00Z" } = {}) {
  const calls = { requeue: [], dead: [], inserted: [] }, lines = [];
  const handle = createSaveHandler({
    insert: async r => { calls.inserted.push(r); return insert(r); },
    requeue: async (m, delay, ttl) => { calls.requeue.push({ m, delay, ttl }); },
    deadLetter: async (m, ttl) => { calls.dead.push({ m, ttl }); },
    log: safeLogger((l, line) => lines.push(line)),
    now: () => new Date(at),
  });
  return { handle, calls, lines };
}

test("saves a message; the retry counter is not part of the row", async () => {
  const s = setup();
  assert.equal(await s.handle(msg({ attempt: 3 })), "saved");
  assert.deepEqual(s.calls.inserted, [msg()]);
});

test("accepts the JSON string form too", async () => {
  assert.equal(await setup().handle(JSON.stringify(msg())), "saved");
});

test("database asleep, paused or unreachable: re-queued with a growing wait, nothing lost", async () => {
  for (const err of [sqlErr(40613), sqlErr(40197), sqlErr(18456), sqlErr(229), netErr("ESOCKET"), netErr("ETIMEOUT"), new Error("odd")]) {
    const s = setup({ insert: async () => { throw err; } });
    assert.equal(await s.handle(msg({ attempt: 2 })), "requeued", String(err.number ?? err.code));
    const r = s.calls.requeue[0];
    assert.equal(r.m.attempt, 3);
    assert.equal(r.delay, 240);
    assert.equal(r.ttl, MAX_AGE_SECONDS - 300, "keeps the original 35-day deadline, not a fresh one");
    assert.deepEqual({ ...r.m, attempt: undefined }, { ...msg(), attempt: undefined });
  }
});

test("backoff doubles from 1 minute and caps at 6 hours", () => {
  assert.deepEqual([1, 2, 3, 4].map(backoffSeconds), [60, 120, 240, 480]);
  assert.equal(backoffSeconds(30), MAX_DELAY_SECONDS);
});

test("a database paused for the month keeps retrying until 35 days, then expires by design", async () => {
  const s = setup({ insert: async () => { throw sqlErr(40613); }, at: "2026-12-30T12:00:00Z" });
  assert.equal(await s.handle(msg({ attempt: 40 })), "requeued");
  assert.ok(s.calls.requeue[0].delay <= MAX_DELAY_SECONDS);
  const late = setup({ insert: async () => { throw sqlErr(40613); }, at: "2027-01-10T12:00:00Z" });
  assert.equal(await late.handle(msg({ attempt: 200 })), "expired");
  assert.equal(late.calls.requeue.length + late.calls.dead.length, 0);
});

test("the wait never runs past the deadline", async () => {
  const s = setup({ insert: async () => { throw sqlErr(40613); }, at: "2027-01-10T11:00:00Z" });
  await s.handle(msg({ attempt: 50 }));
  const r = s.calls.requeue[0];
  assert.ok(r.delay < r.ttl, `${r.delay} < ${r.ttl}`);
});

test("data SQL can never accept goes to the failed queue, kept until its deadline", async () => {
  for (const n of [547, 8152, 2628, 245, 50001]) {
    const s = setup({ insert: async () => { throw sqlErr(n); } });
    assert.equal(await s.handle(msg()), "dead_letter", String(n));
    assert.equal(s.calls.dead[0].ttl, MAX_AGE_SECONDS - 300);
    assert.equal(s.calls.requeue.length, 0);
  }
});

test("a duplicate key means an earlier attempt already saved it", async () => {
  assert.equal(await setup({ insert: async () => { throw sqlErr(2627); } }).handle(msg()), "saved");
});

test("unreadable messages are parked, not dropped", async () => {
  for (const raw of ["{nope", "null", JSON.stringify(msg({ id: "not-a-uuid" })), JSON.stringify(msg({ receivedAt: "x" })), JSON.stringify(msg({ email: 5 }))]) {
    const s = setup();
    assert.equal(await s.handle(raw), "dead_letter", raw);
    assert.equal(s.calls.dead[0].m, raw);
    assert.equal(s.calls.inserted.length, 0);
  }
});

test("parseMessage and classify basics", () => {
  assert.equal(parseMessage(msg()).attempt, 0);
  assert.equal(parseMessage(msg({ attempt: -1 })).attempt, 0);
  assert.equal(classify({ originalError: { info: { number: 547 } } }), "permanent");
  assert.equal(classify({}), "transient");
});

test("Save logs never contain personal data or SQL error text", async () => {
  const all = [];
  for (const insert of [async () => {}, async () => { throw sqlErr(40613); }, async () => { throw sqlErr(547); }]) {
    const s = setup({ insert });
    await s.handle(msg());
    all.push(...s.lines);
  }
  const text = all.join("\n");
  for (const v of ["Ada", "ada@example.com", "Hi\"", "sql says"]) assert.equal(text.includes(v), false, v);
  assert.match(text, /"reason":"sql_40613"/);
});
