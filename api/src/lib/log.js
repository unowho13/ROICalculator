// Logging with no personal data. Only these fields can ever reach a log line; anything else is dropped.
// Values must be short codes or numbers, never visitor input.
const ALLOWED = new Set(["event", "ref", "outcome", "reason", "status", "ms", "attempt", "fields"]);

export function safeLogger(sink) {
  const write = (level, event, data = {}) => {
    const entry = { event };
    for (const [k, v] of Object.entries(data)) {
      if (!ALLOWED.has(k)) continue;
      if (k === "fields") entry.fields = Array.isArray(v) ? v.filter(f => /^[a-z]{1,16}$/.test(f)) : undefined;
      else if (typeof v === "number" || typeof v === "boolean") entry[k] = v;
      else if (typeof v === "string" && /^[A-Za-z0-9_.:-]{1,64}$/.test(v)) entry[k] = v;
    }
    sink(level, JSON.stringify(entry));
  };
  return { info: (e, d) => write("info", e, d), warn: (e, d) => write("warn", e, d), error: (e, d) => write("error", e, d) };
}
