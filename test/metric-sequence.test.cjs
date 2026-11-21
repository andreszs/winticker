const test = require("node:test");
const assert = require("node:assert/strict");
const { metricKinds } = require("../lib/metric-sequence.cjs");

test("groups percentage and price into one continuous-tape item", () => {
  assert.deepEqual(metricKinds("percent-price", "tape"), ["percent-price"]);
  assert.deepEqual(metricKinds("percent-price", "rotate"), ["percent", "price"]);
});

test("keeps the remaining metric sequences unchanged", () => {
  assert.deepEqual(metricKinds("percent", "tape"), ["percent"]);
  assert.deepEqual(metricKinds("price", "tape"), ["price"]);
  assert.deepEqual(metricKinds("market-details", "tape"), ["percent", "price", "change", "volume", "range", "session"]);
});
