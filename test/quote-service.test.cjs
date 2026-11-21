const test = require("node:test");
const assert = require("node:assert/strict");
const { downsampleSeries, fetchQuotes, parseYahooQuote } = require("../lib/quote-service.cjs");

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

test("builds an intraday series and filters extended-hours points when disabled", () => {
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
  assert.deepEqual(extended.series.map((point) => point.time), [150, 250, 350, 450]);

  const regular = parseYahooQuote("TEST", payload, new Date(450_000), { showExtendedHours: false });
  assert.equal(regular.price, 103);
  assert.deepEqual(regular.series.map((point) => point.time), [250, 350]);
});

test("downsamples long series while retaining the first and last points", () => {
  const points = Array.from({ length: 200 }, (_, index) => ({ time: index, price: index }));
  const result = downsampleSeries(points, 20);
  assert.equal(result.length, 20);
  assert.deepEqual(result[0], points[0]);
  assert.deepEqual(result.at(-1), points.at(-1));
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
