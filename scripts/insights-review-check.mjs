// Is an Insights consistency review due? Prints JSON: {count, threshold, due, posts}.
// Counts insights/*.md, minus files listed in data/insights-review.json "exclude".
// Usage: node scripts/insights-review-check.mjs [insightsDir] [stateFile]
import fs from "node:fs";
import path from "node:path";

export function reviewStatus(files, state) {
  const posts = files.filter(f => f.endsWith(".md") && !(state.exclude || []).includes(f)).sort();
  const threshold = state.lastReviewPostCount + state.every;
  return { count: posts.length, last: state.lastReviewPostCount, threshold, due: posts.length >= threshold, lastReviewDate: state.lastReviewDate, posts };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2] || "insights";
  const state = JSON.parse(fs.readFileSync(process.argv[3] || "data/insights-review.json", "utf8"));
  console.log(JSON.stringify(reviewStatus(fs.readdirSync(dir).map(f => path.basename(f)), state)));
}
