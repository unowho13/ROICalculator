// Server-side check of a Cloudflare Turnstile token. Fails closed: any doubt means "not verified".
// Docs: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
// No visitor IP is sent to Cloudflare (it's optional), so we share as little as possible.

import { hostMatches } from "./hosts.js";

export const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * @param {string} token  the token the widget gave the browser
 * @param {{secret:string, hostnames:string[] (patterns, see hosts.js), action:string, fetchImpl?:typeof fetch, timeoutMs?:number, idempotencyKey?:string}} opts
 * @returns {Promise<{ok:boolean, reason:string}>} reason is a short code for logs; never shown to visitors
 */
export async function verifyTurnstile(token, opts) {
  const { secret, hostnames, action, fetchImpl = fetch, timeoutMs = 5000, idempotencyKey } = opts;
  if (!secret) return { ok: false, reason: "not_configured" };
  const form = new URLSearchParams({ secret, response: token });
  if (idempotencyKey) form.set("idempotency_key", idempotencyKey);

  let data;
  try {
    const res = await fetchImpl(SITEVERIFY_URL, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { ok: false, reason: "siteverify_http_" + res.status };
    data = await res.json();
  } catch (e) {
    return { ok: false, reason: e?.name === "TimeoutError" ? "siteverify_timeout" : "siteverify_error" };
  }

  if (!data || data.success !== true) {
    const codes = Array.isArray(data?.["error-codes"]) ? data["error-codes"] : [];
    return { ok: false, reason: codes.includes("timeout-or-duplicate") ? "token_reused_or_expired" : "token_rejected" };
  }
  if (!hostMatches(data.hostname, hostnames)) return { ok: false, reason: "wrong_hostname" };
  if (action && data.action !== action) return { ok: false, reason: "wrong_action" };
  return { ok: true, reason: "ok" };
}
