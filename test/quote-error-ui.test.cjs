const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const main = fs.readFileSync(path.join(root, "electron", "main.cjs"), "utf8");
const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");

test("publishes structured quote failures with retry details", () => {
  assert.match(main, /errorStatus: failure\?\.status \|\| null/);
  assert.match(main, /retryAt: failure\?\.retryAt \|\| null/);
  assert.match(main, /failureMetric\(failure\)/);
});

test("shows quote errors and a live retry countdown in the watchlist", () => {
  assert.match(renderer, /quoteFailures: new Map\(\)/);
  assert.match(renderer, /HTTP \$\{failure\.errorStatus\}/);
  assert.match(renderer, /retry in \$\{minutes\}:/);
  assert.match(renderer, /renderFailureCountdowns\(\)/);
});
