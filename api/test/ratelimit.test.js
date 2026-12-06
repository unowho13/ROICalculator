import test from "node:test";
import assert from "node:assert/strict";
import { createRateLimiter, memoryStore, deriveSalt, hashIp, clientIp, hourKey, dayKey } from "../src/lib/ratelimit.js";

const salt = deriveSalt("secret");
const headers = h => new Map(Object.entries(h));

test("blocks the 6th request from one IP within an hour, allows it the next hour", async () => {
  let t = new Date("2026-12-06T10:15:00Z");
  const check = createRateLimiter({ store: memoryStore(), salt, perIpHour: 5, globalDay: 100, now: () => t });
  for (let i = 0; i < 5; i++) assert.equal((await check("203.0.113.7")).allowed, true);
  assert.deepEqual(await check("203.0.113.7"), { allowed: false, reason: "ip_limit" });
  assert.equal((await check("203.0.113.8")).allowed, true, "other visitors unaffected");
  t = new Date("2026-12-06T11:00:00Z");
  assert.equal((await check("203.0.113.7")).allowed, true);
});

test("enforces the global daily cap", async () => {
  const check = createRateLimiter({ store: memoryStore(), salt, perIpHour: 5, globalDay: 3, now: () => new Date("2026-12-06T10:00:00Z") });
  for (let i = 1; i <= 3; i++) assert.equal((await check("198.51.100." + i)).allowed, true);
  assert.deepEqual(await check("198.51.100.9"), { allowed: false, reason: "global_limit" });
});

test("no IP means no submission", async () => {
  const check = createRateLimiter({ store: memoryStore(), salt, perIpHour: 5, globalDay: 3 });
  assert.deepEqual(await check(""), { allowed: false, reason: "no_ip" });
});

test("stores only a keyed hash, never the IP", async () => {
  const store = memoryStore();
  const check = createRateLimiter({ store, salt, perIpHour: 5, globalDay: 3, now: () => new Date("2026-12-06T10:00:00Z") });
  await check("203.0.113.7");
  const keys = [...store.map.keys()].join(" ");
  assert.equal(keys.includes("203.0.113.7"), false);
  assert.ok(keys.includes(hashIp("203.0.113.7", salt)));
  assert.notEqual(hashIp("203.0.113.7", salt), hashIp("203.0.113.7", deriveSalt("other")), "hash depends on the secret");
});

test("cleanup removes old buckets only", async () => {
  const store = memoryStore();
  await store.increment("h-2026120608", "a"); await store.increment("h-2026120610", "b");
  await store.increment("d-20261205", "all"); await store.increment("d-20261206", "all");
  const now = new Date("2026-12-06T10:05:00Z");
  await store.deleteBefore(hourKey(now), dayKey(now));
  assert.deepEqual([...store.map.keys()].sort(), ["d-20261206|all", "h-2026120610|b"]);
});

test("client IP: platform header first, ports stripped, XFF last entry as fallback", () => {
  assert.equal(clientIp(headers({ "x-client-ip": "203.0.113.7", "x-forwarded-for": "1.1.1.1" })), "203.0.113.7");
  assert.equal(clientIp(headers({ "x-forwarded-for": "9.9.9.9, 203.0.113.7:51234" })), "203.0.113.7");
  assert.equal(clientIp(headers({ "x-forwarded-for": "[2001:db8::1]:443" })), "2001:db8::1");
  assert.equal(clientIp(headers({ "x-client-ip": "2001:db8::1" })), "2001:db8::1");
  assert.equal(clientIp(headers({})), "");
});
