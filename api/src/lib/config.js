// Settings come from the Functions app's settings (Azure) or local.settings.json (your machine). None are secrets
// except TURNSTILE_SECRET, which in Azure is a Key Vault reference: @Microsoft.KeyVault(SecretUri=...).
import { parseList } from "./hosts.js";

export const QUEUE_TTL_SECONDS = 35 * 24 * 60 * 60; // outlasts a database paused until the 1st of next month

export function readConfig(env = process.env) {
  const int = (v, def) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : def);
  return {
    allowedOrigins: parseList(env.CONTACT_ALLOWED_ORIGINS),     // hosts, e.g. applied-ai-center.com
    turnstileSecret: env.TURNSTILE_SECRET || "",
    turnstileHostnames: parseList(env.TURNSTILE_HOSTNAMES || env.CONTACT_ALLOWED_ORIGINS),
    turnstileAction: env.TURNSTILE_ACTION || "contact",
    perIpHour: int(env.RATE_LIMIT_PER_IP_HOUR, 5),
    globalDay: int(env.RATE_LIMIT_GLOBAL_DAY, 100),
    queueName: env.CONTACT_QUEUE_NAME || "contact-submissions",
    failedQueueName: env.CONTACT_FAILED_QUEUE_NAME || "contact-failed",
    sqlServer: env.SQL_SERVER || "",
    sqlDatabase: env.SQL_DATABASE || "",
    tableName: env.RATE_LIMIT_TABLE_NAME || "ratelimit",
    queueServiceUri: env.STORAGE_QUEUE_SERVICE_URI || "",       // https://<account>.queue.core.windows.net
    tableServiceUri: env.STORAGE_TABLE_SERVICE_URI || "",       // https://<account>.table.core.windows.net
    storageConnectionString: env.STORAGE_CONNECTION_STRING || "", // local Azurite only, never in Azure
  };
}

/** Settings the Save function needs. */
export function missingSaveSettings(c) {
  const missing = [];
  if (!c.sqlServer) missing.push("SQL_SERVER");
  if (!c.sqlDatabase) missing.push("SQL_DATABASE");
  if (!c.storageConnectionString && !c.queueServiceUri) missing.push("STORAGE_QUEUE_SERVICE_URI");
  return missing;
}

/** Names of missing settings for the Submit function (for the logs). Values are never logged. */
export function missingSettings(c) {
  const missing = [];
  if (!c.allowedOrigins.length) missing.push("CONTACT_ALLOWED_ORIGINS");
  if (!c.turnstileSecret) missing.push("TURNSTILE_SECRET");
  if (!c.storageConnectionString && !c.queueServiceUri) missing.push("STORAGE_QUEUE_SERVICE_URI");
  if (!c.storageConnectionString && !c.tableServiceUri) missing.push("STORAGE_TABLE_SERVICE_URI");
  return missing;
}
