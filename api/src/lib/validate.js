// Server-side validation for the contact form. The browser checks too, but only this check counts.
// Accepts exactly: name, email, message, turnstileToken. Anything else is rejected, so nothing extra is ever collected.

export const LIMITS = Object.freeze({ name: 100, email: 254, message: 5000, token: 2048 });
const ALLOWED_KEYS = new Set(["name", "email", "message", "turnstileToken"]);

// Control characters other than tab and line feed (C0, DEL, C1), plus zero-width and bidi-override characters
// that can disguise text when someone reads the submission later.
const UNSAFE_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
// Line breaks are never allowed in a name or email (they enable header injection if these are ever emailed).
const LINE_BREAKS = /[\r\n\u2028\u2029]/;
// Deliberately simple: one @, no spaces or quote/bracket characters, a dot in the domain, a 2+ letter ending.
const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]{2,}$/;

/**
 * @returns {{ ok: true, value: {name:string,email:string,message:string}, token: string }
 *         | { ok: false, errors: Record<string,string> }}
 * Error codes are fixed words ("required", "too_long", "invalid", "unexpected"), safe to show to the visitor.
 */
export function validateSubmission(body) {
  const errors = {};
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, errors: { form: "invalid" } };
  }
  for (const key of Object.keys(body)) {
    if (!ALLOWED_KEYS.has(key)) errors.form = "unexpected";
  }

  const name = clean(body.name, false);
  const email = clean(body.email, false);
  const message = clean(body.message, true);
  const token = typeof body.turnstileToken === "string" ? body.turnstileToken.trim() : "";

  check("name", name, LIMITS.name, errors);
  check("email", email, LIMITS.email, errors);
  check("message", message, LIMITS.message, errors);
  if (!errors.email && email.value && !EMAIL.test(email.value)) errors.email = "invalid";
  if (!token) errors.captcha = "required";
  else if (token.length > LIMITS.token) errors.captcha = "invalid";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { name: name.value, email: email.value.toLowerCase(), message: message.value }, token };
}

function clean(raw, multiline) {
  if (typeof raw !== "string") return { value: "", wrongType: raw !== undefined && raw !== null };
  let v = raw.normalize("NFC");
  if (!multiline && LINE_BREAKS.test(v)) return { value: v, lineBreak: true };
  v = v.replace(/\r\n?/g, "\n").replace(UNSAFE_CHARS, "").trim();
  if (!multiline) v = v.replace(/\s+/g, " ");
  return { value: v };
}

function check(field, c, max, errors) {
  if (c.wrongType || c.lineBreak) errors[field] = "invalid";
  else if (!c.value) errors[field] = "required";
  else if ([...c.value].length > max) errors[field] = "too_long";
}
