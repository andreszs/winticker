const test = require("node:test");
const assert = require("node:assert/strict");
const { groupSymbolsByProvider, providerForSymbol } = require("../lib/provider-routing.cjs");

const settings = {
  dataProvider: "finnhub",
  cryptoProvider: "binance",
  instruments: [
    { symbol: "AAPL", type: "equity" },
    { symbol: "BTC-USD", type: "cryptocurrency" },
  ],
};

test("routes traditional and crypto instruments to independent providers", () => {
  assert.equal(providerForSymbol("AAPL", settings), "finnhub");
  assert.equal(providerForSymbol("BTC-USD", settings), "binance");
  assert.deepEqual([...groupSymbolsByProvider(["AAPL", "BTC-USD"], settings)], [
    ["finnhub", ["AAPL"]],
    ["binance", ["BTC-USD"]],
  ]);
});
