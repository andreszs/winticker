const test = require("node:test");
const assert = require("node:assert/strict");
const {
  applyAlpacaStreamEvent,
  fetchAlpacaMarketClock,
  fetchAlpacaSnapshots,
  parseAlpacaSnapshot,
} = require("../lib/alpaca-service.cjs");

const snapshot = {
  latestTrade: { p: 212.5 },
  minuteBar: { c: 212.4 },
  dailyBar: { h: 214, l: 207, c: 212.4, v: 123456 },
  prevDailyBar: { c: 200 },
};

test("normalizes an Alpaca IEX snapshot without inventing a market session", () => {
  const quote = parseAlpacaSnapshot("AAPL", snapshot, new Date("2026-11-21T15:00:00Z"));
  assert.equal(quote.price, 212.5);
  assert.equal(quote.change, 12.5);
  assert.equal(quote.changePercent, 6.25);
  assert.equal(quote.volume, 123456);
  assert.equal(quote.marketState, "UNKNOWN");
  assert.equal(quote.session, "UNKNOWN");
  assert.equal(quote.source, "alpaca");
});

test("loads multiple Alpaca symbols in one REST request", async () => {
  let requestedUrl = "";
  const results = await fetchAlpacaSnapshots(["AAPL", "MSFT"], { keyId: "key", secretKey: "secret" }, {
    fetchImpl: async (url, options) => {
      requestedUrl = url;
      assert.equal(options.headers["APCA-API-KEY-ID"], "key");
      assert.equal(options.headers["APCA-API-SECRET-KEY"], "secret");
      return {
        ok: true,
        status: 200,
        json: async () => ({ AAPL: snapshot, MSFT: { ...snapshot, latestTrade: { p: 420 } } }),
      };
    },
  });
  assert.match(requestedUrl, /symbols=AAPL%2CMSFT/);
  assert.equal(results.length, 2);
  assert.equal(results.every((result) => result.ok), true);
  assert.equal(results[1].quote.price, 420);
});

test("applies pushed Alpaca trades without consuming another REST request", () => {
  const quote = parseAlpacaSnapshot("AAPL", snapshot);
  const updated = applyAlpacaStreamEvent(quote, { T: "t", S: "AAPL", p: 215 }, new Date("2026-11-21T15:00:01Z"));
  assert.equal(updated.price, 215);
  assert.equal(updated.changePercent, 7.5);
  assert.equal(updated.fetchedAt, "2026-11-21T15:00:01.000Z");
});

test("preserves Alpaca HTTP rate metadata", async () => {
  await assert.rejects(() => fetchAlpacaSnapshots(["AAPL"], { keyId: "key", secretKey: "secret" }, {
    fetchImpl: async () => ({
      ok: false,
      status: 429,
      headers: { get: (name) => name === "retry-after" ? "10" : null },
    }),
  }), (error) => error.status === 429 && error.retryAfterMs === 10_000);
});

test("isolates an invalid symbol when Alpaca rejects a mixed batch", async () => {
  const requested = [];
  const results = await fetchAlpacaSnapshots(["CVX", "RELIANCE.NS"], { keyId: "key", secretKey: "secret" }, {
    fetchImpl: async (url) => {
      requested.push(url);
      const symbols = new URL(url).searchParams.get("symbols");
      if (symbols === "CVX,RELIANCE.NS") return { ok: false, status: 400, headers: { get: () => null } };
      if (symbols === "CVX") return { ok: true, status: 200, json: async () => ({ CVX: snapshot }) };
      return { ok: false, status: 400, headers: { get: () => null } };
    },
  });
  assert.equal(requested.length, 3);
  assert.equal(results[0].ok, true);
  assert.equal(results[0].quote.symbol, "CVX");
  assert.equal(results[1].ok, false);
  assert.equal(results[1].symbol, "RELIANCE.NS");
});

test("loads Alpaca's provider-reported market phase from the v3 clock", async () => {
  let requestedUrl = "";
  const status = await fetchAlpacaMarketClock({ keyId: "key", secretKey: "secret" }, {
    now: Date.parse("2026-11-21T14:00:00Z"),
    fetchImpl: async (url, options) => {
      requestedUrl = String(url);
      assert.equal(options.headers["APCA-API-KEY-ID"], "key");
      assert.equal(options.headers["APCA-API-SECRET-KEY"], "secret");
      return { ok: true, json: async () => ({ clocks: [{ phase: "core", phase_until: "2026-11-21T21:00:00Z", market: { mic: "IEX" } }] }) };
    },
  });
  assert.match(requestedUrl, /\/v3\/clock\?markets=IEX$/);
  assert.equal(status.marketState, "REGULAR");
  assert.equal(status.nextCheckAt, Date.parse("2026-11-21T21:00:05Z"));
});
