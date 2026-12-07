// The Save handler: takes one queued submission and writes it to SQL through the insert-only procedure.
// It never loses a message:
//   - database asleep, paused for the month, unreachable or misconfigured -> put the message back on the queue
//     with a growing wait (1 min, 2, 4 ... up to 6 h) until it saves or reaches 35 days old
//   - a message SQL can never accept (bad data) -> "contact-failed" queue, kept for the rest of its 35 days, alert
// All dependencies are passed in, so tests run it with fakes or with real local SQL and Azurite.

export const MAX_AGE_SECONDS = 35 * 24 * 60 * 60;
export const MAX_DELAY_SECONDS = 6 * 60 * 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// SQL errors that mean "try again later". Unknown errors are treated the same way (never drop data on a guess).
const PERMANENT_SQL = new Set([
  547,         // CHECK constraint (bad data)
  245, 8114,   // conversion failed
  2628, 8152,  // value too long
  50001,       // our procedure's own "message too long"
]);
const DUPLICATE_SQL = new Set([2627, 2601]); // already saved by an earlier attempt: success

export function classify(err) {
  const n = err?.number ?? err?.originalError?.info?.number;
  if (DUPLICATE_SQL.has(n)) return "duplicate";
  if (PERMANENT_SQL.has(n)) return "permanent";
  return "transient";
}

/** A short code for the logs (never the error text, which can echo data). */
export function errorCode(err) {
  const n = err?.number ?? err?.originalError?.info?.number;
  if (n) return "sql_" + n;
  if (typeof err?.code === "string" && /^[A-Z_]{2,32}$/.test(err.code)) return err.code.toLowerCase();
  return "unknown";
}

export function backoffSeconds(attempt) {
  return Math.min(60 * 2 ** Math.max(0, attempt - 1), MAX_DELAY_SECONDS);
}

export function parseMessage(raw) {
  let m = raw;
  if (typeof m === "string") {
    try { m = JSON.parse(m); } catch { return null; }
  }
  if (!m || typeof m !== "object") return null;
  const t = Date.parse(m.receivedAt);
  if (!UUID.test(m.id) || Number.isNaN(t)) return null;
  for (const k of ["name", "email", "message"]) if (typeof m[k] !== "string") return null;
  const attempt = Number.isInteger(m.attempt) && m.attempt > 0 ? m.attempt : 0;
  return { id: m.id, receivedAt: m.receivedAt, name: m.name, email: m.email, message: m.message, attempt };
}

/**
 * @param {{
 *   insert: (record:{id:string,receivedAt:string,name:string,email:string,message:string}) => Promise<void>,
 *   requeue: (message:object, delaySeconds:number, ttlSeconds:number) => Promise<void>,
 *   deadLetter: (message:object|string, ttlSeconds:number) => Promise<void>,
 *   log: ReturnType<import("./log.js").safeLogger>,
 *   notify?: ((ref:string) => Promise<void>) | null,
 *   now?: () => Date,
 * }} d
 */
export function createSaveHandler(d) {
  const now = d.now ?? (() => new Date());

  // Best effort: the row is already saved, so a failed email is logged, never retried (no duplicate emails,
  // and the message is never put back on the queue because of email).
  async function notifyOwner(ref) {
    if (!d.notify) return;
    try {
      await d.notify(ref);
      d.log.info("contact_notify", { ref, outcome: "sent" });
    } catch (err) {
      d.log.warn("contact_notify", { ref, outcome: "failed", reason: errorCode(err) });
    }
  }

  return async function handle(raw) {
    const started = Date.now();
    const m = parseMessage(raw);
    if (!m) {
      await d.deadLetter(raw, MAX_AGE_SECONDS);
      d.log.error("contact_save", { outcome: "dead_letter", reason: "bad_message" });
      return "dead_letter";
    }
    const ref = m.id;
    const left = Math.floor((Date.parse(m.receivedAt) + MAX_AGE_SECONDS * 1000 - now().getTime()) / 1000);
    const attempt = m.attempt + 1;
    const { attempt: _drop, ...record } = m;

    try {
      await d.insert(record);
      d.log.info("contact_save", { ref, outcome: "saved", attempt, ms: Date.now() - started });
      await notifyOwner(ref);
      return "saved";
    } catch (err) {
      const kind = classify(err);
      const reason = errorCode(err);
      if (kind === "duplicate") {
        d.log.info("contact_save", { ref, outcome: "saved", reason: "already_saved", attempt });
        return "saved";
      }
      if (left <= 60) {
        // 35 days without a working database: dropped by design (stated retention).
        d.log.error("contact_save", { ref, outcome: "expired", reason, attempt });
        return "expired";
      }
      if (kind === "permanent") {
        await d.deadLetter({ ...record, attempt }, left);
        d.log.error("contact_save", { ref, outcome: "dead_letter", reason, attempt });
        return "dead_letter";
      }
      const delay = Math.min(backoffSeconds(attempt), left - 30);
      await d.requeue({ ...record, attempt }, delay, left);
      d.log.warn("contact_save", { ref, outcome: "requeued", reason, attempt, ms: delay });
      return "requeued";
    }
  };
}
