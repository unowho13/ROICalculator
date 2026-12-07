import test from "node:test";
import assert from "node:assert/strict";
import { notifyConfig, notifyEnabled, buildEmail, createNotifier } from "../src/lib/notify.js";
import { createSaveHandler } from "../src/lib/save.js";
import { safeLogger } from "../src/lib/log.js";

const REF = "6f1c2b9e-1d2a-4c3b-9e8f-0a1b2c3d4e5f";
const env = { NOTIFY_ACS_ENDPOINT: "https://acs.example.communication.azure.com", NOTIFY_FROM: "DoNotReply@x.azurecomm.net", NOTIFY_TO: "owner@example.com", SQL_DATABASE: "sqldb-contact-prod" };
const msg = { id: REF, receivedAt: "2026-12-06T12:00:00.000Z", name: "Ada Visitor", email: "ada@visitor.test", message: "secret words" };

test("off unless all three NOTIFY_* settings are present", () => {
  assert.equal(notifyEnabled(notifyConfig(env)), true);
  for (const k of ["NOTIFY_ACS_ENDPOINT", "NOTIFY_FROM", "NOTIFY_TO"]) {
    assert.equal(createNotifier(notifyConfig({ ...env, [k]: "" })), null, k);
  }
});

test("email has the subject, the steps and the reference, and no visitor data", () => {
  const e = buildEmail(notifyConfig(env), REF);
  assert.equal(e.content.subject, "You have a new applied-ai-center.com form submission");
  assert.match(e.content.plainText, /sqldb-contact-prod/);
  assert.match(e.content.plainText, /Query editor/);
  assert.match(e.content.plainText, /SELECT \* FROM contact\.Submissions/);
  assert.match(e.content.plainText, new RegExp(REF));
  assert.deepEqual(e.recipients.to, [{ address: "owner@example.com" }]);
  assert.equal(e.senderAddress, "DoNotReply@x.azurecomm.net");
});

function saver(notify, insert = async () => {}) {
  const lines = [];
  const handle = createSaveHandler({
    insert, requeue: async () => {}, deadLetter: async () => {},
    log: safeLogger((l, line) => lines.push(line)), notify, now: () => new Date("2026-12-06T12:05:00Z"),
  });
  return { handle, lines };
}

test("a saved message sends one email with only the reference", async () => {
  const sent = [];
  const notify = createNotifier(notifyConfig(env), { beginSend: async m => { sent.push(m); } });
  const s = saver(notify);
  assert.equal(await s.handle(msg), "saved");
  assert.equal(sent.length, 1);
  const all = JSON.stringify(sent) + s.lines.join("\n");
  for (const pii of ["Ada Visitor", "ada@visitor.test", "secret words"]) assert.ok(!all.includes(pii), pii);
  assert.ok(s.lines.some(l => l.includes('"contact_notify"') && l.includes('"sent"')));
});

test("an email failure is logged and the message still counts as saved (no re-queue, no retry)", async () => {
  const s = saver(async () => { throw Object.assign(new Error("ada@visitor.test bounced"), { code: "EMAIL_DOWN" }); });
  assert.equal(await s.handle(msg), "saved");
  const line = s.lines.find(l => l.includes("contact_notify"));
  assert.match(line, /"failed"/);
  assert.ok(!line.includes("ada@visitor.test"));
});

test("no email when the save fails or the row already existed", async () => {
  let calls = 0;
  const notify = async () => { calls++; };
  await saver(notify, async () => { throw Object.assign(new Error("asleep"), { number: 40613 }); }).handle(msg);
  await saver(notify, async () => { throw Object.assign(new Error("dup"), { number: 2627 }); }).handle(msg);
  assert.equal(calls, 0);
});
