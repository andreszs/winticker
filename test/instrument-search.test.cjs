const test = require("node:test");
const assert = require("node:assert/strict");
const { inferInstrumentMetadata, normalizeInstrument, searchYahooInstruments, uniqueInstruments } = require("../lib/instrument-search.cjs");

test("normalizes supported Yahoo instruments and rejects unrelated result types", () => {
  assert.deepEqual(normalizeInstrument({
    symbol: "spy",
    longname: "State Street SPDR S&P 500 ETF Trust",
    quoteType: "ETF",
    exchDisp: "NYSEArca",
  }), {
    symbol: "SPY",
    name: "State Street SPDR S&P 500 ETF Trust",
    type: "etf",
    typeLabel: "ETF",
    exchange: "NYSEArca",
    currency: "",
  });
  assert.equal(normalizeInstrument({ symbol: "ES=F", quoteType: "FUTURE" }).typeLabel, "Future");
  assert.equal(normalizeInstrument({ symbol: "AAPL240621C00200000", quoteType: "OPTION" }), null);
  assert.equal(normalizeInstrument({ symbol: "^GSPC", shortName: "S&P 500", instrumentType: "INDEX" }).name, "S&P 500");
});

test("searches Yahoo by name or symbol and returns unique supported results", async () => {
  let requestedUrl = "";
  const items = await searchYahooInstruments("apple", {
    fetchImpl: async (url) => {
      requestedUrl = String(url);
      return {
        ok: true,
        json: async () => ({ quotes: [
          { symbol: "AAPL", longname: "Apple Inc.", quoteType: "EQUITY", exchDisp: "NASDAQ", isYahooFinance: true },
          { symbol: "AAPL", shortname: "Duplicate", quoteType: "EQUITY", isYahooFinance: true },
          { symbol: "AAPU", longname: "Direxion Daily AAPL Bull 2X Shares", quoteType: "ETF", exchDisp: "NASDAQ", isYahooFinance: true },
          { symbol: "SAAPL=F", shortname: "Apple Futures", quoteType: "FUTURE", isYahooFinance: true },
          { symbol: "AAPL240621C00200000", shortname: "Apple call", quoteType: "OPTION", isYahooFinance: true },
        ] }),
      };
    },
  });
  assert.match(requestedUrl, /q=apple/);
  assert.deepEqual(items.map((item) => [item.symbol, item.type]), [["AAPL", "equity"], ["AAPU", "etf"], ["SAAPL=F", "future"]]);
});

test("deduplicates a mixed popular list while preserving relevance order", () => {
  const result = uniqueInstruments([
    { symbol: "BTC-USD", name: "Bitcoin USD", type: "cryptocurrency" },
    { symbol: "BTC-USD", name: "Duplicate", type: "cryptocurrency" },
    { symbol: "^GSPC", name: "S&P 500", type: "index" },
  ]);
  assert.deepEqual(result.map((item) => item.symbol), ["BTC-USD", "^GSPC"]);
});

test("infers useful market and type metadata while a full name is loading", () => {
  assert.deepEqual(inferInstrumentMetadata("7203.T"), {
    symbol: "7203.T", name: "7203.T", type: "equity", typeLabel: "Stock", exchange: "Tokyo", currency: "JPY",
  });
  assert.equal(inferInstrumentMetadata("0700.HK").exchange, "Hong Kong");
  assert.equal(inferInstrumentMetadata("^GSPC").typeLabel, "Index");
  assert.equal(inferInstrumentMetadata("EURUSD=X").typeLabel, "Currency");
  assert.equal(inferInstrumentMetadata("BTC-USD").typeLabel, "Crypto");
  assert.equal(inferInstrumentMetadata("GC=F").typeLabel, "Future");
});
