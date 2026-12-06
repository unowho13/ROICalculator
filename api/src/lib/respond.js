// Every API response goes through here: fixed security headers, CORS only for allowed origins,
// and error bodies that never contain internal details (only a fixed code and a reference ID).
import { originAllowed } from "./hosts.js";

export const SECURITY_HEADERS = Object.freeze({
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
  "Referrer-Policy": "no-referrer",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Cross-Origin-Resource-Policy": "same-site",
});

// Messages the browser may show. Fixed text only.
export const PUBLIC_MESSAGES = Object.freeze({
  received: "Thanks, your message was received.",
  invalid: "Please check the highlighted fields.",
  captcha: "The human check didn't pass. Please try again.",
  rate_limited: "Too many messages from your connection. Please try again later.",
  busy: "The form is busy right now. Please try again later.",
  unsupported: "This request isn't supported.",
  error: "Something went wrong on our side. Please try again later.",
});

export function corsHeaders(origin, allowedOrigins) {
  if (!originAllowed(origin, allowedOrigins)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

export function json(status, body, origin, allowedOrigins, extra = {}) {
  return {
    status,
    headers: { ...SECURITY_HEADERS, ...corsHeaders(origin, allowedOrigins), ...extra },
    body: JSON.stringify(body),
  };
}

export function failure(status, code, ref, origin, allowedOrigins, fields) {
  const body = { ok: false, code, message: PUBLIC_MESSAGES[code] ?? PUBLIC_MESSAGES.error, ref };
  if (fields) body.fields = fields;
  return json(status, body, origin, allowedOrigins, status === 429 || status === 503 ? { "Retry-After": "3600" } : {});
}
