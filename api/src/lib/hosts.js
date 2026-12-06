// Host and origin allow-lists. A pattern is an exact host ("applied-ai-center.com") or a host with "*" standing for
// letters, digits and hyphens inside ONE label, for dev previews ("proud-sand-0d8d5250f-*.eastus2.5.azurestaticapps.net").
// "*" never matches a dot, so "evil.com.attacker.net" can't sneak through.

export function parseList(value) {
  return String(value ?? "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
}

export function hostMatches(host, patterns) {
  if (typeof host !== "string" || !host) return false;
  const h = host.toLowerCase();
  return patterns.some(p => (p.includes("*") ? toRegex(p).test(h) : p === h));
}

/** Origin header must be exactly https://<allowed host> (no path, no port, no http). */
export function originAllowed(origin, patterns) {
  if (typeof origin !== "string") return false;
  const m = /^https:\/\/([a-z0-9.-]+)$/i.exec(origin);
  return !!m && hostMatches(m[1], patterns);
}

function toRegex(pattern) {
  const escaped = pattern.split("*").map(s => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[a-z0-9-]+");
  return new RegExp("^" + escaped + "$");
}
