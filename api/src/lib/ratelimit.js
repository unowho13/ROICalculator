// Rate limiting: at most N submissions per visitor IP per hour, and M per day for the whole form.
// The IP is never stored. We keep only a keyed hash (HMAC-SHA256) in a per-hour bucket, and buckets are deleted
// by the hourly cleanup, so a hash lives at most about 2 hours. The key is derived from the Turnstile secret,
// so nobody without Key Vault access can link a hash back to an IP by guessing.
import { createHmac } from "node:crypto";

export function deriveSalt(secret) {
  return createHmac("sha256", String(secret)).update("contact-rate-limit-v1").digest();
}

export function hashIp(ip, salt) {
  return createHmac("sha256", salt).update(ip).digest("hex").slice(0, 32);
}

/** Client IP as Azure's front end reports it. X-Client-IP is set by the platform (clients can't override it);
 *  the last X-Forwarded-For entry is the fallback. Ports are stripped. Returns "" if none. */
export function clientIp(headers) {
  const get = n => (typeof headers.get === "function" ? headers.get(n) : headers[n]) || "";
  let ip = get("x-client-ip").trim();
  if (!ip) ip = get("x-forwarded-for").split(",").map(s => s.trim()).filter(Boolean).at(-1) || "";
  if (/^\[.*\](:\d+)?$/.test(ip)) ip = ip.slice(1, ip.indexOf("]"));          // [IPv6]:port
  else if (/^[\d.]+:\d+$/.test(ip)) ip = ip.slice(0, ip.lastIndexOf(":"));   // IPv4:port
  return ip.length <= 64 ? ip : "";
}

export const hourKey = d => "h-" + d.toISOString().slice(0, 13).replace(/[-T]/g, "");  // h-YYYYMMDDHH
export const dayKey = d => "d-" + d.toISOString().slice(0, 10).replace(/-/g, "");      // d-YYYYMMDD

/**
 * @param {{store:{increment(pk:string, rk:string):Promise<number>}, salt:Buffer, perIpHour:number, globalDay:number, now?:()=>Date}} o
 * @returns {(ip:string)=>Promise<{allowed:boolean, reason:"ok"|"ip_limit"|"global_limit"|"no_ip"}>}
 */
export function createRateLimiter({ store, salt, perIpHour, globalDay, now = () => new Date() }) {
  return async function check(ip) {
    if (!ip) return { allowed: false, reason: "no_ip" };
    const t = now();
    const ipCount = await store.increment(hourKey(t), hashIp(ip, salt));
    if (ipCount > perIpHour) return { allowed: false, reason: "ip_limit" };
    const dayCount = await store.increment(dayKey(t), "all");
    if (dayCount > globalDay) return { allowed: false, reason: "global_limit" };
    return { allowed: true, reason: "ok" };
  };
}

/** In-memory store for tests and local runs. */
export function memoryStore() {
  const m = new Map();
  return {
    map: m,
    async increment(pk, rk) { const k = pk + "|" + rk; const n = (m.get(k) || 0) + 1; m.set(k, n); return n; },
    async deleteBefore(hourPk, dayPk) {
      for (const k of [...m.keys()]) {
        const pk = k.split("|")[0];
        if ((pk.startsWith("h-") && pk < hourPk) || (pk.startsWith("d-") && pk < dayPk)) m.delete(k);
      }
    },
  };
}
