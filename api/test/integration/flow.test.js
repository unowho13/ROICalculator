// End-to-end with real SQL Server and Azurite: Submit -> queue -> Save -> SQL, database outages, the failed
// queue, insert-only permissions, injection text, duplicate delivery and the Table-backed rate limiter.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import sql from "mssql";
import { QueueClient } from "@azure/storage-queue";
import { TableClient } from "@azure/data-tables";
import { enabled, AZURITE, setupDatabase, teardownDatabase, uniqueQueue, decode } from "./helpers.js";
import { createSubmitHandler } from "../../src/lib/submit.js";
import { createSaveHandler, MAX_AGE_SECONDS } from "../../src/lib/save.js";
import { createSqlInsert } from "../../src/lib/sql.js";
import { queueSender, createEnqueue, tableStore } from "../../src/lib/storage.js";
import { createRateLimiter, deriveSalt, hourKey, dayKey } from "../../src/lib/ratelimit.js";
import { safeLogger } from "../../src/lib/log.js";

const skip = enabled ? false : "set SQL_SA_PASSWORD and start SQL Server + Azurite to run";
let ctx, queue, failed, insert;
const lines = [];
const log = safeLogger((l, line) => lines.push(line));

before(async () => {
  if (!enabled) return;
  ctx = await setupDatabase();
  queue = new QueueClient(AZURITE, uniqueQueue("contact-submissions"));
  failed = new QueueClient(AZURITE, uniqueQueue("contact-failed"));
  insert = createSqlInsert(ctx.appConfig);
});
after(async () => {
  if (!enabled) return;
  await insert.close();
  await queue.deleteIfExists(); await failed.deleteIfExists();
  await teardownDatabase(ctx);
});

const rows = async () => (await ctx.admin.request().query("SELECT Id, ReceivedAt, Name, Email, Message FROM contact.Submissions")).recordset;
const saver = (ins = insert, onRequeue) => createSaveHandler({
  insert: ins,
  requeue: async (m, delay, ttl) => { onRequeue?.(delay, ttl); await queueSender(queue)(m, { delaySeconds: 0, ttlSeconds: ttl }); }, // 0: tests can't wait
  deadLetter: (m, ttl) => queueSender(failed)(m, { ttlSeconds: ttl }),
  log,
});
const take = async () => {
  const [m] = (await queue.receiveMessages({ numberOfMessages: 1 })).receivedMessageItems;
  if (m) await queue.deleteMessage(m.messageId, m.popReceipt);
  return m;
};
const request = body => ({
  method: "POST",
  headers: new Map(Object.entries({ origin: "https://applied-ai-center.com", "content-type": "application/json", "x-client-ip": "203.0.113.5" })),
  text: async () => JSON.stringify(body),
});

test("full path: form submission is queued for 35 days, then saved to SQL exactly as sent", { skip }, async () => {
  const submit = createSubmitHandler({
    allowedOrigins: ["applied-ai-center.com"],
    verifyCaptcha: async () => ({ ok: true, reason: "ok" }),
    rateLimit: async () => ({ allowed: true, reason: "ok" }),
    enqueue: createEnqueue(queue),
    log, newId: () => "0d9e8f7a-6b5c-4d3e-8f1a-2b3c4d5e6f70",
  });
  const sent = { name: "Grace Hopper", email: "grace@example.com", message: "First line\nSecond line ✓", turnstileToken: "t" };
  const res = await submit(request(sent));
  assert.equal(res.status, 202);

  const m = await take();
  const life = (m.expiresOn - m.insertedOn) / 1000;
  assert.ok(Math.abs(life - MAX_AGE_SECONDS) < 5, `queue TTL ${life}s`);
  assert.equal(await saver()(decode(m)), "saved");

  const [row] = (await rows()).filter(r => r.Id.toLowerCase() === "0d9e8f7a-6b5c-4d3e-8f1a-2b3c4d5e6f70");
  assert.deepEqual([row.Name, row.Email, row.Message], [sent.name, sent.email, sent.message]);
});

test("database down: message re-queued, nothing lost, saved once SQL is back", { skip }, async () => {
  const down = createSqlInsert({ ...ctx.appConfig, port: 1, connectionTimeout: 2000 }); // nothing listens on port 1
  const id = "1a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d";
  const delays = [];
  const record = { id, receivedAt: new Date().toISOString(), name: "Down Test", email: "down@example.com", message: "while paused" };

  assert.equal(await saver(down, d => delays.push(d))(record), "requeued");
  const again = decode(await take());
  assert.equal(again.attempt, 1);
  assert.equal(await saver(down, d => delays.push(d))(again), "requeued");
  assert.deepEqual(delays, [60, 120], "waits grow");

  const back = decode(await take());
  assert.equal(back.attempt, 2);
  assert.equal(await saver()(back), "saved");
  assert.equal((await rows()).filter(r => r.Id.toLowerCase() === id).length, 1);
  await down.close();
});

test("wrong credentials count as a temporary problem (fix config, nothing lost)", { skip }, async () => {
  const bad = createSqlInsert({ ...ctx.appConfig, password: "wrong-" + ctx.appConfig.password });
  const record = { id: "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e", receivedAt: new Date().toISOString(), name: "N", email: "n@example.com", message: "m" };
  assert.equal(await saver(bad)(record), "requeued");
  assert.equal(await saver()(decode(await take())), "saved");
  await bad.close();
});

test("data SQL rejects goes to the failed queue intact", { skip }, async () => {
  const record = { id: "3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f", receivedAt: new Date().toISOString(), name: "", email: "x@example.com", message: "m" };
  assert.equal(await saver()(record), "dead_letter");
  const [m] = (await failed.receiveMessages()).receivedMessageItems;
  assert.equal(decode(m).id, record.id);
  assert.ok((m.expiresOn - m.insertedOn) / 1000 > MAX_AGE_SECONDS - 60);
});

test("a message delivered twice makes one row", { skip }, async () => {
  const record = { id: "4d5e6f7a-8b9c-4d0e-9f1a-2b3c4d5e6f7a", receivedAt: new Date().toISOString(), name: "Twice", email: "t@example.com", message: "m" };
  assert.equal(await saver()(record), "saved");
  assert.equal(await saver()(record), "saved");
  assert.equal((await rows()).filter(r => r.Id.toLowerCase() === record.id).length, 1);
});

test("injection text is stored as plain text", { skip }, async () => {
  const evil = "'); DROP TABLE contact.Submissions;-- <script>alert(1)</script>";
  const record = { id: "5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b", receivedAt: new Date().toISOString(), name: "Robert'); DROP TABLE x;--", email: "bobby@example.com", message: evil };
  assert.equal(await saver()(record), "saved");
  const [row] = (await rows()).filter(r => r.Id.toLowerCase() === record.id);
  assert.equal(row.Message, evil);
  assert.equal(row.Name, record.name);
});

test("the API's database user can insert through the procedure and do nothing else", { skip }, async () => {
  const app = await new sql.ConnectionPool(ctx.appConfig).connect();
  try {
    for (const q of [
      "SELECT TOP 1 * FROM contact.Submissions",
      "DELETE FROM contact.Submissions",
      "UPDATE contact.Submissions SET Name = N'x'",
      "INSERT INTO contact.Submissions (Id, ReceivedAt, Name, Email, Message) VALUES (NEWID(), SYSUTCDATETIME(), N'a', N'a@b.co', N'm')",
      "SELECT TOP 1 * FROM contact.SchemaVersion",
      "SELECT TOP 1 name FROM sys.tables WHERE name = 'Submissions'",
      "DROP TABLE contact.Submissions",
      "CREATE TABLE dbo.x (a int)",
    ]) {
      let err;
      try {
        const r = await app.request().query(q);
        if (q.includes("sys.tables")) assert.equal(r.recordset.length, 0, "metadata is hidden too");
        else assert.fail("should have been denied: " + q);
      } catch (e) { err = e; }
      if (!q.includes("sys.tables")) assert.ok([229, 262, 3701, 1088].includes(err?.number), `${q} -> ${err?.number} ${err?.message}`);
    }
  } finally { await app.close(); }
});

test("rate limiter on real Table storage: 6th request in an hour is blocked; cleanup removes old hashes", { skip }, async () => {
  const name = "ratelimit" + Math.random().toString(36).slice(2, 8);
  const client = TableClient.fromConnectionString(AZURITE, name, { allowInsecureConnection: true });
  const store = tableStore(client);
  const t = new Date("2026-12-06T10:15:00Z");
  const check = createRateLimiter({ store, salt: deriveSalt("s"), perIpHour: 5, globalDay: 100, now: () => t });
  const results = await Promise.all(Array.from({ length: 6 }, () => check("203.0.113.9")));
  assert.equal(results.filter(r => r.allowed).length, 5, "concurrent requests still counted exactly");
  const later = new Date("2026-12-07T12:00:00Z");
  await store.deleteBefore(hourKey(later), dayKey(later));
  let left = 0;
  for await (const _ of client.listEntities()) left++;
  assert.equal(left, 0);
  await client.deleteTable();
});

test("logs from all of the above contain no personal data", { skip }, async () => {
  const text = lines.join("\n");
  assert.ok(lines.length > 5);
  for (const v of ["Grace", "grace@example.com", "Second line", "down@example.com", "DROP TABLE", "203.0.113"]) assert.equal(text.includes(v), false, v);
});
