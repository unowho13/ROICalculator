// Azure Storage adapters: the submission queue and the rate-limit table.
// In Azure they sign in with the Functions app's managed identity (no keys). Locally they use Azurite.
import { QueueClient, QueueServiceClient } from "@azure/storage-queue";
import { TableClient, odata } from "@azure/data-tables";
import { ManagedIdentityCredential } from "@azure/identity";
import { QUEUE_TTL_SECONDS } from "./config.js";

const credential = () => new ManagedIdentityCredential();

export function queueClient(c, name = c.queueName) {
  if (c.storageConnectionString) return new QueueClient(c.storageConnectionString, name);
  return new QueueServiceClient(c.queueServiceUri, credential()).getQueueClient(name);
}

/** Sends JSON (base64, as the Functions queue trigger expects). Creates the queue on first use. */
export function queueSender(client) {
  let ready;
  return async function send(body, { ttlSeconds = QUEUE_TTL_SECONDS, delaySeconds = 0 } = {}) {
    ready ??= client.createIfNotExists().catch(e => { ready = undefined; throw e; });
    await ready;
    const text = Buffer.from(typeof body === "string" ? body : JSON.stringify(body), "utf8").toString("base64");
    const ttl = Math.max(60, Math.floor(ttlSeconds));
    // Azure allows at most 7 days of invisibility, and it must end before the message expires.
    const visibilityTimeout = Math.max(0, Math.min(Math.floor(delaySeconds), 7 * 24 * 3600, ttl - 1));
    await client.sendMessage(text, { messageTimeToLive: ttl, visibilityTimeout });
  };
}

export function createEnqueue(client) {
  const send = queueSender(client);
  return record => send(record);
}

export function tableClient(c) {
  if (c.storageConnectionString) return TableClient.fromConnectionString(c.storageConnectionString, c.tableName, { allowInsecureConnection: true });
  return new TableClient(c.tableServiceUri, c.tableName, credential());
}

/** Counter store for the rate limiter, with optimistic concurrency so two instances can't lose a count. */
export function tableStore(client) {
  let ready;
  const ensure = () => (ready ??= client.createTable().catch(e => { if (e?.statusCode !== 409) { ready = undefined; throw e; } }));
  return {
    async increment(pk, rk) {
      await ensure();
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          const e = await client.getEntity(pk, rk);
          const n = Number(e.n) + 1;
          await client.updateEntity({ partitionKey: pk, rowKey: rk, n }, "Replace", { etag: e.etag });
          return n;
        } catch (err) {
          if (err?.statusCode === 404) {
            try { await client.createEntity({ partitionKey: pk, rowKey: rk, n: 1 }); return 1; }
            catch (e2) { if (e2?.statusCode !== 409) throw e2; }
          } else if (err?.statusCode !== 412) throw err;
        }
      }
      throw new Error("rate_limit_contention");
    },
    async deleteBefore(hourPk, dayPk) {
      await ensure();
      const filters = [
        odata`PartitionKey ge ${"h-"} and PartitionKey lt ${hourPk}`,
        odata`PartitionKey ge ${"d-"} and PartitionKey lt ${dayPk}`,
      ];
      let deleted = 0;
      for (const filter of filters) {
        for await (const e of client.listEntities({ queryOptions: { filter, select: ["PartitionKey", "RowKey"] } })) {
          await client.deleteEntity(e.partitionKey, e.rowKey);
          deleted++;
        }
      }
      return deleted;
    },
  };
}
