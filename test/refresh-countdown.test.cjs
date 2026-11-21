const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const main = fs.readFileSync(path.join(__dirname, "..", "electron", "main.cjs"), "utf8");

test("publishes and advances the actual automatic refresh deadline", () => {
  assert.match(main, /nextRefreshAt: nextAutomaticRefreshAt/);
  assert.match(main, /automaticRefreshJitterMs = randomInt\(0, 60_000\)/);
  assert.match(main, /nextAutomaticRefreshAt = nextCadenceAt/);
  assert.match(main, /setTimeout\(\(\) => \{\s*refreshTimer = null;\s*restartRefreshTimer\(\)/s);
  assert.match(main, /status:updated[^\n]+nextRefreshAt: nextAutomaticRefreshAt/);
});

test("does not let manual refresh bypass an active failure backoff", () => {
  assert.match(main, /if \(quoteFailureCounts\.has\(symbol\) && now < dueAt\) return false;/);
  assert.match(main, /retryDelayMs\(\{/);
});
