const test = require("node:test");
const assert = require("node:assert/strict");
const { fetchQuotes, parseYahooQuote, YAHOO_MAX_CONCURRENCY } = require("../lib/quote-service.cjs");

test("parses a Yahoo chart response and calculates daily change", () => {
  const quote = parseYahooQuote("AAPL", {
    chart: {
      result: [{
        meta: {
          regularMarketPrice: 210,
          regularMarketDayHigh: 212,
          regularMarketDayLow: 198,
          regularMarketVolume: 1234567,
          chartPreviousClose: 200,
          currency: "USD",
          shortName: "Apple Inc.",
          fullExchangeName: "NasdaqGS",
          instrumentType: "EQUITY",
          exchangeTimezoneName: "America/New_York",
          marketState: "REGULAR",
        },
      }],
    },
  }, new Date("2026-11-20T12:00:00Z"));
  assert.equal(quote.price, 210);
  assert.equal(quote.change, 10);
  assert.equal(quote.changePercent, 5);
  assert.equal(quote.dayHigh, 212);
  assert.equal(quote.dayLow, 198);
  assert.equal(quote.volume, 1234567);
  assert.equal(quote.instrumentType, "EQUITY");
  assert.equal(quote.exchangeTimezone, "America/New_York");
  assert.equal(quote.fetchedAt, "2026-11-20T12:00:00.000Z");
});

test("rejects a response without a market price", () => {
  assert.throws(() => parseYahooQuote("NOPE", { chart: { result: [] } }), /No quote data/);
});

test("uses the latest extended-hours price only when enabled", () => {
  const payload = {
    chart: { result: [{
      meta: {
        regularMarketPrice: 103,
        chartPreviousClose: 99,
        tradingPeriods: {
          pre: [[{ start: 100, end: 200 }]],
          regular: [[{ start: 200, end: 400 }]],
          post: [[{ start: 400, end: 500 }]],
        },
      },
      timestamp: [150, 250, 350, 450],
      indicators: { quote: [{ close: [100, 101, 103, 104], volume: [10, 20, 30, 40] }] },
    }] },
  };
  const extended = parseYahooQuote("TEST", payload, new Date(450_000), { showExtendedHours: true });
  assert.equal(extended.session, "POST");
  assert.equal(extended.price, 104);
  assert.equal(extended.volume, 100);
  assert.equal(Object.hasOwn(extended, "series"), false);

  const regular = parseYahooQuote("TEST", payload, new Date(450_000), { showExtendedHours: false });
  assert.equal(regular.price, 103);
  assert.equal(Object.hasOwn(regular, "series"), false);
});

test("reads sessions from currentTradingPeriod when tradingPeriods is a bare array", () => {
  // Shape Yahoo returns for non-US listings such as BHP.AX.
  const meta = {
    regularMarketPrice: 52,
    chartPreviousClose: 53,
    tradingPeriods: [[{ start: 200, end: 400 }]],
    currentTradingPeriod: {
      pre: { start: 100, end: 200 },
      regular: { start: 200, end: 400 },
      post: { start: 400, end: 400 },
    },
  };
  const at = (seconds) => parseYahooQuote("BHP.AX", { chart: { result: [{ meta }] } }, new Date(seconds * 1000));
  assert.equal(at(150).marketState, "PRE");
  assert.equal(at(300).marketState, "REGULAR");
  assert.equal(at(300).regularStart, 200);
  assert.equal(at(450).marketState, "CLOSED");
});

test("preserves HTTP status and Retry-After metadata for scheduling", async () => {
  const [result] = await fetchQuotes(["AAPL"], {
    fetchImpl: async () => ({
      ok: false,
      status: 429,
      headers: { get: (name) => name === "retry-after" ? "120" : null },
    }),
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 429);
  assert.equal(result.retryAfterMs, 120_000);
});

test("bounds concurrent Yahoo requests without dropping instruments", async () => {
  let active = 0;
  let peak = 0;
  const symbols = Array.from({ length: 19 }, (_, index) => `SYM${index}`);
  const results = await fetchQuotes(symbols, {
    fetchImpl: async (url) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 2));
      active -= 1;
      const symbol = decodeURIComponent(new URL(url).pathname.split("/").pop());
      return {
        ok: true,
        json: async () => ({ chart: { result: [{ meta: { regularMarketPrice: 100, shortName: symbol } }] } }),
      };
    },
  });
  assert.equal(results.length, symbols.length);
  assert.equal(results.every((result) => result.ok), true);
  assert.equal(peak, YAHOO_MAX_CONCURRENCY);
});
