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
  assert.match(renderer, /\.replace\(\/\\s\*\\\(HTTP\\s\+\\d\{3\}\\\)\/gi, ""\)/);
  assert.match(renderer, /retry in \$\{minutes\}:/);
  assert.match(renderer, /renderFailureCountdowns\(\)/);
});

test("keeps HTTP status in the detail dialog and explains when no response exists", () => {
  assert.match(renderer, /\? `HTTP \$\{httpStatus\}`/);
  assert.match(renderer, /"No HTTP response received"/);
});

test("keeps permanent provider errors visible without an automatic retry countdown", () => {
  assert.match(main, /permanentError: failure\?\.permanent === true/);
  assert.match(main, /failure\?\.permanent && !force/);
  assert.match(renderer, /if \(failure\.permanentError\) return failureLabel\(failure\)/);
});

test("shows instrument type, market, currency, and name in every watchlist row", () => {
  assert.match(renderer, /"\.cell-type"\)\.textContent = instrument\.typeLabel/);
  assert.match(renderer, /"\.cell-exchange"\)\.textContent = instrument\.exchange/);
  assert.match(renderer, /"\.cell-currency"\)\.textContent = instrument\.currency/);
  assert.match(renderer, /querySelector\("small"\)\.textContent = instrument\.name/);
  assert.match(renderer, /const instruments = symbols\.map\(\(symbol\) => instrumentDetails\(symbol\)\)/);
});
