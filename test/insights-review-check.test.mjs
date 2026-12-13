import assert from "node:assert/strict";
import { reviewStatus } from "../scripts/insights-review-check.mjs";

const state = { every: 5, lastReviewPostCount: 6, exclude: ["whats-new-in-ai-models.md"] };
const files = n => [...Array.from({ length: n }, (_, i) => `post-${i}.md`), "whats-new-in-ai-models.md", "notes.txt"];

assert.equal(reviewStatus(files(7), state).count, 7, "What's New and non-markdown files are not counted");
assert.equal(reviewStatus(files(10), state).due, false, "10 posts: not due yet");
assert.equal(reviewStatus(files(11), state).due, true, "11 posts: due (6 + 5)");
assert.equal(reviewStatus(files(11), { ...state, lastReviewPostCount: 11 }).due, false, "after the review is recorded: not due");
console.log("insights-review-check: 4 tests passed");
