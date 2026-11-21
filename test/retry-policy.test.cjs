const test = require("node:test");
const assert = require("node:assert/strict");
const {
  MAX_BACKOFF_MS, nextCadenceAt, parseRetryAfter, retryDelayMs,
} = require("../lib/retry-policy.cjs");

test("parses Retry-After seconds and HTTP dates", () => {
  assert.equal(parseRetryAfter("120", 0), 120_000);
  assert.equal(parseRetryAfter("Thu, 01 Jan 1970 00:02:00 GMT", 30_000), 90_000);
  assert.equal(parseRetryAfter("not-a-date", 0), null);
});

test("backs off exponentially, respects Retry-After, and caps the exponential component", () => {
  assert.equal(retryDelayMs({ failureCount: 1, refreshMinutes: 1 }), 60_000);
  assert.equal(retryDelayMs({ failureCount: 3, refreshMinutes: 1 }), 240_000);
  assert.equal(retryDelayMs({ failureCount: 2, refreshMinutes: 1, retryAfterMs: 600_000 }), 600_000);
  assert.equal(retryDelayMs({ failureCount: 20, refreshMinutes: 5 }), MAX_BACKOFF_MS);
});

test("keeps an absolute cadence without drifting after work completes", () => {
  const anchor = 15_000;
  assert.equal(nextCadenceAt({ now: 0, anchor, intervalMs: 60_000 }), 75_000);
  assert.equal(nextCadenceAt({ now: 15_000, anchor, intervalMs: 60_000 }), 75_000);
  assert.equal(nextCadenceAt({ now: 76_500, anchor, intervalMs: 60_000 }), 135_000);
});
