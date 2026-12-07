// Azure Functions entry points (Node.js v4 programming model).
//   POST/OPTIONS /api/contact  - the form posts here
//   GET          /api/health   - for deploy checks; says only whether settings are complete
//   queue contact-submissions  - Save: writes each submission to SQL (retries while the database sleeps), then
//                                emails the owner a heads-up with no visitor data (optional, NOTIFY_* settings)
//   timer, hourly              - deletes old rate-limit hashes
import { app } from "@azure/functions";
import { randomUUID } from "node:crypto";
import { readConfig, missingSettings, missingSaveSettings } from "../lib/config.js";
import { createSubmitHandler } from "../lib/submit.js";
import { verifyTurnstile } from "../lib/turnstile.js";
import { createRateLimiter, deriveSalt, hourKey, dayKey } from "../lib/ratelimit.js";
import { queueClient, queueSender, createEnqueue, tableClient, tableStore } from "../lib/storage.js";
import { createSaveHandler } from "../lib/save.js";
import { sqlConfig, createSqlInsert } from "../lib/sql.js";
import { safeLogger } from "../lib/log.js";
import { notifyConfig, createNotifier } from "../lib/notify.js";
import { SECURITY_HEADERS } from "../lib/respond.js";

let built;
function build(context) {
  if (built) return built;
  const c = readConfig();
  const missing = missingSettings(c);
  const store = missing.length ? null : tableStore(tableClient(c));
  built = {
    c, missing, store,
    handler: missing.length ? null : createSubmitHandler({
      allowedOrigins: c.allowedOrigins,
      verifyCaptcha: (token, ref) => verifyTurnstile(token, {
        secret: c.turnstileSecret, hostnames: c.turnstileHostnames, action: c.turnstileAction, idempotencyKey: ref,
      }),
      rateLimit: createRateLimiter({ store, salt: deriveSalt(c.turnstileSecret), perIpHour: c.perIpHour, globalDay: c.globalDay }),
      enqueue: createEnqueue(queueClient(c)),
      log: safeLogger((level, line) => context[level](line)),
      newId: randomUUID,
    }),
  };
  return built;
}

let saver;
function buildSaver(context) {
  if (saver) return saver;
  const c = readConfig();
  const missing = missingSaveSettings(c);
  const send = missing.length ? null : queueSender(queueClient(c));
  const sendFailed = missing.length ? null : queueSender(queueClient(c, c.failedQueueName));
  saver = {
    missing,
    handler: missing.length ? null : createSaveHandler({
      insert: createSqlInsert(sqlConfig()),
      requeue: (msg, delaySeconds, ttlSeconds) => send(msg, { delaySeconds, ttlSeconds }),
      deadLetter: (msg, ttlSeconds) => sendFailed(msg, { ttlSeconds }),
      log: safeLogger((level, line) => context[level](line)),
      notify: createNotifier(notifyConfig()), // null (off) unless the NOTIFY_* settings are present
    }),
  };
  return saver;
}

app.http("contact", {
  methods: ["POST", "OPTIONS"],
  authLevel: "anonymous",
  route: "contact",
  handler: async (request, context) => {
    const b = build(context);
    if (!b.handler) {
      context.error(JSON.stringify({ event: "config_missing", fields: b.missing }));
      return { status: 503, headers: { ...SECURITY_HEADERS }, body: JSON.stringify({ ok: false, code: "busy" }) };
    }
    return b.handler(request);
  },
});

app.http("health", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "health",
  handler: async (_request, context) => {
    const ok = build(context).missing.length === 0 && buildSaver(context).missing.length === 0;
    return { status: ok ? 200 : 503, headers: { ...SECURITY_HEADERS }, body: JSON.stringify({ ok }) };
  },
});

// The queue trigger signs in with the managed identity through the setting ContactStorage__queueServiceUri
// (locally: ContactStorage = an Azurite connection string). The handler always finishes normally after it has
// saved, re-queued or parked the message, so the runtime's own poison queue is only a last resort.
app.storageQueue("saveSubmission", {
  queueName: "contact-submissions",
  connection: "ContactStorage",
  handler: async (message, context) => {
    const s = buildSaver(context);
    if (!s.handler) {
      context.error(JSON.stringify({ event: "config_missing", fields: s.missing }));
      throw new Error("config_missing"); // runtime retries, then its poison queue keeps the message
    }
    await s.handler(message);
  },
});

app.timer("ratelimitCleanup", {
  schedule: "0 5 * * * *", // five past every hour
  handler: async (_timer, context) => {
    const b = build(context);
    if (!b.store) return;
    const t = new Date();
    const deleted = await b.store.deleteBefore(hourKey(t), dayKey(t));
    context.log(JSON.stringify({ event: "ratelimit_cleanup", outcome: "ok", count: deleted }));
  },
});
