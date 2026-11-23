const test = require("node:test");
const assert = require("node:assert/strict");
const { quotePriceChanged } = require("../lib/quote-pulse.cjs");

test("only pulses a quote when its displayed price actually changes", () => {
  assert.equal(quotePriceChanged(null, { price: 100 }), false);
  assert.equal(quotePriceChanged({ price: 100 }, { price: 100 }), false);
  assert.equal(quotePriceChanged({ price: "100.00" }, { price: 100 }), false);
  assert.equal(quotePriceChanged({ price: 100 }, { price: 100.01 }), true);
});
