// The Submit handler: checks the request, the CAPTCHA and the rate limit, then puts the submission on the queue.
// It never touches SQL, so a paused database can't lose a submission. All dependencies are passed in, so the
// unit tests run it with fakes and no Azure at all.
import { validateSubmission } from "./validate.js";
import { originAllowed } from "./hosts.js";
import { clientIp } from "./ratelimit.js";
import { json, failure, corsHeaders, SECURITY_HEADERS, PUBLIC_MESSAGES } from "./respond.js";

export const MAX_BODY_BYTES = 16 * 1024;

/**
 * @param {{
 *   allowedOrigins: string[],
 *   verifyCaptcha: (token:string, ref:string) => Promise<{ok:boolean, reason:string}>,
 *   rateLimit: (ip:string) => Promise<{allowed:boolean, reason:string}>,
 *   enqueue: (record:object) => Promise<void>,
 *   log: ReturnType<import("./log.js").safeLogger>,
 *   newId: () => string,
 *   now?: () => Date,
 * }} d
 */
export function createSubmitHandler(d) {
  const now = d.now ?? (() => new Date());

  return async function handle(req) {
    const started = Date.now();
    const ref = d.newId();
    const origin = req.headers.get("origin") || "";
    const done = (res, outcome, reason, fields) => {
      d.log[res.status >= 500 ? "error" : "info"]("contact_submit", {
        ref, outcome, reason, status: res.status, ms: Date.now() - started, fields,
      });
      return res;
    };

    if (req.method === "OPTIONS") {
      if (!originAllowed(origin, d.allowedOrigins)) return done({ status: 403, headers: { ...SECURITY_HEADERS } }, "preflight_denied", "origin");
      return done({ status: 204, headers: { ...SECURITY_HEADERS, ...corsHeaders(origin, d.allowedOrigins) } }, "preflight_ok", "ok");
    }
    if (req.method !== "POST") return done(failure(405, "unsupported", ref, origin, d.allowedOrigins), "rejected", "method");

    // Only our own pages may post. Browsers always send Origin on a cross-site POST.
    if (!originAllowed(origin, d.allowedOrigins)) return done(failure(403, "unsupported", ref, origin, d.allowedOrigins), "rejected", "origin");

    // JSON only: this also forces a CORS preflight, which blocks simple cross-site form posts.
    const type = (req.headers.get("content-type") || "").toLowerCase();
    if (!type.startsWith("application/json")) return done(failure(415, "unsupported", ref, origin, d.allowedOrigins), "rejected", "content_type");

    const declared = Number(req.headers.get("content-length") || 0);
    if (declared > MAX_BODY_BYTES) return done(failure(413, "invalid", ref, origin, d.allowedOrigins), "rejected", "too_large");

    let body;
    try {
      const text = await req.text();
      if (Buffer.byteLength(text, "utf8") > MAX_BODY_BYTES) return done(failure(413, "invalid", ref, origin, d.allowedOrigins), "rejected", "too_large");
      body = JSON.parse(text);
    } catch {
      return done(failure(400, "invalid", ref, origin, d.allowedOrigins, { form: "invalid" }), "rejected", "bad_json");
    }

    const v = validateSubmission(body);
    if (!v.ok) {
      const fields = Object.keys(v.errors);
      if (fields.length === 1 && fields[0] === "captcha") return done(failure(403, "captcha", ref, origin, d.allowedOrigins), "rejected", "captcha_missing");
      return done(failure(400, "invalid", ref, origin, d.allowedOrigins, v.errors), "rejected", "validation", fields);
    }

    try {
      // CAPTCHA first, so bots that fail it can't use up the daily cap that real visitors share.
      const captcha = await d.verifyCaptcha(v.token, ref);
      if (!captcha.ok) return done(failure(403, "captcha", ref, origin, d.allowedOrigins), "rejected", captcha.reason);

      const limit = await d.rateLimit(clientIp(req.headers));
      if (!limit.allowed) return done(failure(429, "rate_limited", ref, origin, d.allowedOrigins), "rejected", limit.reason);
    } catch {
      return done(failure(503, "busy", ref, origin, d.allowedOrigins), "error", "check_failed");
    }

    try {
      await d.enqueue({ id: ref, receivedAt: now().toISOString(), ...v.value });
    } catch {
      return done(failure(503, "busy", ref, origin, d.allowedOrigins), "error", "enqueue_failed");
    }
    return done(json(202, { ok: true, code: "received", message: PUBLIC_MESSAGES.received, ref }, origin, d.allowedOrigins), "queued", "ok");
  };
}
