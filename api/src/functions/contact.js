// Azure Functions entry points (Node.js v4 programming model).
//   POST/OPTIONS /api/contact  - the form posts here
//   GET          /api/health   - for deploy checks; says only whether settings are complete
//   timer, hourly              - deletes old rate-limit hashes
import { app } from "@azure/functions";
import { randomUUID } from "node:crypto";
import { readConfig, missingSettings } from "../lib/config.js";
import { createSubmitHandler } from "../lib/submit.js";
import { verifyTurnstile } from "../lib/turnstile.js";
import { createRateLimiter, deriveSalt, hourKey, dayKey } from "../lib/ratelimit.js";
import { queueClient, createEnqueue, tableClient, tableStore } from "../lib/storage.js";
import { safeLogger } from "../lib/log.js";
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
    const ok = build(context).missing.length === 0;
    return { status: ok ? 200 : 503, headers: { ...SECURITY_HEADERS }, body: JSON.stringify({ ok }) };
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
