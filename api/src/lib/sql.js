// SQL adapter: one connection pool, the insert procedure, nothing else.
// In Azure it signs in as the Functions app's managed identity (no password). SQL_USER/SQL_PASSWORD exist only
// for the local and CI test container.
import sql from "mssql";
import { ManagedIdentityCredential } from "@azure/identity";

export function sqlConfig(env = process.env) {
  const base = {
    server: env.SQL_SERVER || "",
    database: env.SQL_DATABASE || "",
    port: Number(env.SQL_PORT) || 1433,
    connectionTimeout: 60000, // a sleeping serverless database can take about a minute to wake
    requestTimeout: 30000,
    pool: { max: 2, min: 0, idleTimeoutMillis: 30000 }, // idle connections close, so the database can pause
    options: { encrypt: true, trustServerCertificate: env.SQL_TRUST_SERVER_CERTIFICATE === "true" },
  };
  if (env.SQL_USER) return { ...base, user: env.SQL_USER, password: env.SQL_PASSWORD };
  return { ...base, authentication: { type: "token-credential", options: { credential: new ManagedIdentityCredential() } } };
}

export function createSqlInsert(config) {
  let pool;
  const connect = async () => {
    if (!pool) {
      pool = new sql.ConnectionPool(config);
      pool.on("error", () => { pool = undefined; });
      try { await pool.connect(); } catch (e) { pool = undefined; throw e; }
    }
    return pool;
  };
  const insert = async r => {
    const p = await connect();
    try {
      await p.request()
        .input("Id", sql.UniqueIdentifier, r.id)
        .input("ReceivedAt", sql.DateTime2(0), new Date(r.receivedAt))
        .input("Name", sql.NVarChar(100), r.name)
        .input("Email", sql.NVarChar(254), r.email)
        .input("Message", sql.NVarChar(sql.MAX), r.message)
        .execute("contact.InsertSubmission");
    } catch (e) {
      if (!e?.number) { try { await p.close(); } catch {} pool = undefined; } // connection-level failure: start fresh
      throw e;
    }
  };
  insert.close = async () => { if (pool) { const p = pool; pool = undefined; await p.close(); } };
  return insert;
}
