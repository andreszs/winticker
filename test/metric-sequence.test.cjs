const test = require("node:test");
const assert = require("node:assert/strict");
const { metricGroups } = require("../lib/metric-sequence.cjs");

test("groups percentage and price into one continuous-tape item", () => {
  assert.deepEqual(metricGroups("percent-price", "tape"), [["percent", "price"]]);
  assert.deepEqual(metricGroups("percent-price", "rotate"), [["percent"], ["price"]]);
});

test("reduces market essentials and groups them only in continuous tape", () => {
  assert.deepEqual(metricGroups("market-details", "tape"), [["percent", "price", "change", "volume"]]);
  assert.deepEqual(metricGroups("market-details", "rotate"), [["percent"], ["price"], ["change"], ["volume"]]);
});

test("keeps single metric selections as one item", () => {
  assert.deepEqual(metricGroups("percent", "tape"), [["percent"]]);
  assert.deepEqual(metricGroups("price", "rotate"), [["price"]]);
});
