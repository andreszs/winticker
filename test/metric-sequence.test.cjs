const test = require("node:test");
const assert = require("node:assert/strict");
const { metricGroups, metricsFromLegacySequence, normalizeMetrics } = require("../lib/metric-sequence.cjs");

test("groups the chosen values into one continuous-tape item", () => {
  assert.deepEqual(metricGroups(["percent", "price"], "tape"), [["percent", "price"]]);
  assert.deepEqual(metricGroups(["percent", "price"], "rotate"), [["percent"], ["price"]]);
});

test("rotates through up to three chosen values in display order", () => {
  assert.deepEqual(metricGroups(["volume", "percent", "change"], "rotate"), [["percent"], ["change"], ["volume"]]);
  assert.deepEqual(metricGroups(["price", "volume"], "tape"), [["price", "volume"]]);
});

test("keeps single value selections as one item", () => {
  assert.deepEqual(metricGroups(["percent"], "tape"), [["percent"]]);
  assert.deepEqual(metricGroups(["price"], "rotate"), [["price"]]);
});

test("normalizes selections to between one and three known values", () => {
  assert.deepEqual(normalizeMetrics([]), ["percent"]);
  assert.deepEqual(normalizeMetrics(["bogus"]), ["percent"]);
  assert.deepEqual(normalizeMetrics(["price", "price", "volume"]), ["price", "volume"]);
  assert.deepEqual(normalizeMetrics(["volume", "change", "price", "percent"]), ["percent", "price", "change"]);
  assert.deepEqual(normalizeMetrics("percent"), ["percent"]);
});

test("maps the former metric sequence presets", () => {
  assert.deepEqual(metricsFromLegacySequence("percent"), ["percent"]);
  assert.deepEqual(metricsFromLegacySequence("price"), ["price"]);
  assert.deepEqual(metricsFromLegacySequence("percent-price"), ["percent", "price"]);
  assert.deepEqual(metricsFromLegacySequence("market-details"), ["percent", "price", "change"]);
  assert.equal(metricsFromLegacySequence("unknown"), null);
  assert.deepEqual(metricGroups("percent-price", "rotate"), [["percent"], ["price"]]);
});
