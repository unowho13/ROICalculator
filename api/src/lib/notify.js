// New-message email to the site owner, sent through Azure Communication Services (ACS) Email right after a
// submission is saved. The email carries NO visitor data (no name, email or message): only a reference and the
// steps to read it in the database. Optional: with any NOTIFY_* setting missing, nothing is sent.
// In Azure it signs in as the Functions app's managed identity (role: Communication and Email Service Owner).
import { EmailClient } from "@azure/communication-email";
import { ManagedIdentityCredential } from "@azure/identity";

export function notifyConfig(env = process.env) {
  return {
    endpoint: env.NOTIFY_ACS_ENDPOINT || "",   // https://<name>.<region>.communication.azure.com
    from: env.NOTIFY_FROM || "",               // DoNotReply@<guid>.azurecomm.net
    to: env.NOTIFY_TO || "",                   // the owner's inbox; kept in app settings, never in the repo
    database: env.SQL_DATABASE || "the contact database",
  };
}

export const notifyEnabled = c => Boolean(c.endpoint && c.from && c.to);

export function buildEmail(c, ref) {
  const subject = "You have a new applied-ai-center.com form submission";
  const plainText = [
    "You have a new contact form submission.",
    "",
    "To read it:",
    `1. In the Azure portal, open the SQL database ${c.database}.`,
    "2. Open Query editor and sign in with Microsoft Entra.",
    "3. Run: SELECT * FROM contact.Submissions ORDER BY SavedAt DESC;",
    "",
    `Reference: ${ref}`,
  ].join("\n");
  return {
    senderAddress: c.from,
    content: { subject, plainText },
    recipients: { to: [{ address: c.to }] },
  };
}

/** Returns notify(ref) or null when not configured. `client` is injectable for tests. */
export function createNotifier(c, client) {
  if (!notifyEnabled(c)) return null;
  const email = client ?? new EmailClient(c.endpoint, new ManagedIdentityCredential());
  return async ref => {
    await email.beginSend(buildEmail(c, ref)); // accepted for delivery; no need to wait for the inbox
  };
}
