import test from "node:test";
import assert from "node:assert/strict";
import { validateSubmission, LIMITS } from "../src/lib/validate.js";

const good = { name: "Ada Lovelace", email: "Ada@Example.com", message: "Hello\r\nthere", turnstileToken: "tok" };

test("accepts a normal submission and normalises it", () => {
  const r = validateSubmission(good);
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, { name: "Ada Lovelace", email: "ada@example.com", message: "Hello\nthere" });
  assert.equal(r.token, "tok");
});

test("rejects non-objects", () => {
  for (const b of [null, "x", 5, [], undefined]) assert.deepEqual(validateSubmission(b), { ok: false, errors: { form: "invalid" } });
});

test("rejects unknown extra fields (collect nothing else)", () => {
  const r = validateSubmission({ ...good, phone: "555" });
  assert.equal(r.ok, false);
  assert.equal(r.errors.form, "unexpected");
});

test("requires every field", () => {
  const r = validateSubmission({ name: " ", email: "", message: "\u200B", turnstileToken: "" });
  assert.deepEqual(r.errors, { name: "required", email: "required", message: "required", captcha: "required" });
});

test("rejects wrong types", () => {
  const r = validateSubmission({ name: 5, email: {}, message: ["x"], turnstileToken: "t" });
  assert.deepEqual(r.errors, { name: "invalid", email: "invalid", message: "invalid" });
});

test("enforces length limits (counted in characters, not bytes)", () => {
  assert.equal(validateSubmission({ ...good, name: "é".repeat(LIMITS.name) }).ok, true);
  assert.equal(validateSubmission({ ...good, name: "a".repeat(LIMITS.name + 1) }).errors.name, "too_long");
  assert.equal(validateSubmission({ ...good, message: "a".repeat(LIMITS.message + 1) }).errors.message, "too_long");
  assert.equal(validateSubmission({ ...good, email: "a".repeat(250) + "@x.co" }).errors.email, "too_long");
  assert.equal(validateSubmission({ ...good, turnstileToken: "t".repeat(LIMITS.token + 1) }).errors.captcha, "invalid");
});

test("blocks line breaks in name and email (header injection)", () => {
  assert.equal(validateSubmission({ ...good, name: "Ada\nBcc: x@y.com" }).errors.name, "invalid");
  assert.equal(validateSubmission({ ...good, email: "a@b.com\r\nBcc: x@y.com" }).errors.email, "invalid");
  assert.equal(validateSubmission({ ...good, name: "Ada\u2028Bob" }).errors.name, "invalid");
});

test("strips control, zero-width and bidi characters; keeps tabs and newlines in the message", () => {
  const r = validateSubmission({ ...good, name: "A\u0000d\u202Ea", message: "a\tb\n\u0007c\uFEFF" });
  assert.equal(r.value.name, "Ada");
  assert.equal(r.value.message, "a\tb\nc");
});

test("email format", () => {
  for (const e of ["a@b.co", "first.last+tag@sub.example.org"]) assert.equal(validateSubmission({ ...good, email: e }).ok, true, e);
  for (const e of ["plain", "a@b", "a@b.c", "a b@c.com", "a@@b.com", "<a@b.com>", "a@b.com,c@d.com", "\"a\"@b.com"]) {
    assert.equal(validateSubmission({ ...good, email: e }).errors?.email, "invalid", e);
  }
});

test("injection-looking text is allowed through as plain text (SQL uses parameters)", () => {
  const r = validateSubmission({ ...good, message: "'); DROP TABLE Submissions;-- <script>alert(1)</script>" });
  assert.equal(r.ok, true);
});
