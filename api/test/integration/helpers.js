// Test-only helpers for the integration tests. They need a SQL Server container and Azurite (see
// .github/workflows/contact-api.yml, or run both with Docker locally). The sa password comes from the
// environment, generated per run; it is never in the repo.
import sql from "mssql";
import { readFileSync } from "node:fs";
import { randomBytes, randomUUID } from "node:crypto";

export const enabled = !!process.env.SQL_SA_PASSWORD;
export const AZURITE = process.env.AZURITE_CONNECTION_STRING || "UseDevelopmentStorage=true";
const HOST = process.env.SQL_HOST || "localhost";
const PORT = Number(process.env.SQL_PORT) || 1433;

const base = { server: HOST, port: PORT, options: { encrypt: true, trustServerCertificate: true }, connectionTimeout: 15000 };
export const DB = "contacttest_" + randomBytes(3).toString("hex");

export async function admin(database = "master") {
  return new sql.ConnectionPool({ ...base, database, user: "sa", password: process.env.SQL_SA_PASSWORD }).connect();
}

/** Runs a migration file the way SSMS / the portal query editor would: batches split on GO lines. */
export async function runScript(pool, path) {
  const batches = readFileSync(path, "utf8").split(/^\s*GO\s*$/im).map(b => b.trim()).filter(Boolean);
  for (const b of batches) await pool.request().batch(b);
}

/** Fresh database + migration + a SQL login standing in for the managed identity, in the insert-only role. */
export async function setupDatabase() {
  const m = await admin();
  await m.request().batch(`CREATE DATABASE [${DB}]`);
  await m.close();
  const a = await admin(DB);
  await runScript(a, new URL("../../../db/migrations/001-create-contact.sql", import.meta.url).pathname);
  await runScript(a, new URL("../../../db/migrations/001-create-contact.sql", import.meta.url).pathname); // twice: must be safe
  const appUser = "contact_app_" + randomBytes(3).toString("hex");
  const appPassword = "T" + randomBytes(16).toString("hex") + "!a1";
  const m2 = await admin();
  await m2.request().batch(`CREATE LOGIN [${appUser}] WITH PASSWORD = '${appPassword}', CHECK_POLICY = OFF`);
  await m2.close();
  await a.request().batch(`CREATE USER [${appUser}] FOR LOGIN [${appUser}]; ALTER ROLE contact_writer ADD MEMBER [${appUser}];`);
  const appConfig = { ...base, database: DB, user: appUser, password: appPassword, connectionTimeout: 5000, requestTimeout: 10000, pool: { max: 2, min: 0 } };
  return { admin: a, appConfig, appUser };
}

export async function teardownDatabase(ctx) {
  await ctx.admin.close();
  const m = await admin();
  await m.request().batch(`ALTER DATABASE [${DB}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${DB}]; DROP LOGIN [${ctx.appUser}];`);
  await m.close();
}

export const uniqueQueue = prefix => `${prefix}-${randomUUID().slice(0, 8)}`;
export const decode = m => JSON.parse(Buffer.from(m.messageText, "base64").toString("utf8"));
