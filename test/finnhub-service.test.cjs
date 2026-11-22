const test = require("node:test");
const assert = require("node:assert/strict");
const {
  applyFinnhubTrade,
  fetchFinnhubMarketStatus,
  fetchFinnhubQuotes,
  parseFinnhubQuote,
} = require("../lib/finnhub-service.cjs");

const payload = { c: 210, d: 10, dp: 5, h: 212, l: 198, o: 200, pc: 200, t: 1_795_260_000 };

test("normalizes a Finnhub quote without deriving a market session", () => {
  const quote = parseFinnhubQuote("AAPL", payload, {
    name: "Apple Inc.", type: "equity", exchange: "NASDAQ", currency: "USD",
  }, new Date("2026-11-21T15:00:00Z"));
  assert.equal(quote.price, 210);
  assert.equal(quote.changePercent, 5);
  assert.equal(quote.shortName, "Apple Inc.");
  assert.equal(quote.marketState, "UNKNOWN");
  assert.equal(quote.source, "finnhub");
});

test("sends the Finnhub key in a header instead of the request URL", async () => {
  let requestedUrl = "";
  const results = await fetchFinnhubQuotes(["AAPL", "MSFT"], "private-key", {
    fetchImpl: async (url, options) => {
      requestedUrl = String(url);
      assert.equal(options.headers["X-Finnhub-Token"], "private-key");
      return { ok: true, status: 200, json: async () => payload };
    },
  });
  assert.equal(results.every((result) => result.ok), true);
  assert.doesNotMatch(requestedUrl, /private-key/);
});

test("rejects Finnhub's empty quote response as unsupported", () => {
  assert.throws(() => parseFinnhubQuote("UNKNOWN", { c: 0, d: null, dp: null, h: 0, l: 0, o: 0, pc: 0, t: 0 }), /No Finnhub quote data/);
});

test("applies a streamed Finnhub trade to the latest quote", () => {
  const quote = parseFinnhubQuote("AAPL", payload);
  const updated = applyFinnhubTrade(quote, { s: "AAPL", p: 220, t: 1_795_260_001_000 }, new Date("2026-11-21T15:00:01Z"));
  assert.equal(updated.price, 220);
  assert.equal(updated.changePercent, 10);
  assert.equal(updated.fetchedAt, "2026-11-21T15:00:01.000Z");
});

test("preserves Finnhub's response message for an HTTP error", async () => {
  const [result] = await fetchFinnhubQuotes(["7203.T"], "private-key", {
    fetchImpl: async () => ({
      ok: false,
      status: 403,
      headers: { get: () => null },
      text: async () => JSON.stringify({ error: "You don't have access to this resource." }),
    }),
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 403);
  assert.equal(result.detail, "You don't have access to this resource.");
});

test("loads Finnhub's provider-reported session for an exchange", async () => {
  let requestedUrl = "";
  const status = await fetchFinnhubMarketStatus("US", "private-key", {
    now: Date.parse("2026-11-21T14:00:00Z"),
    fetchImpl: async (url, options) => {
      requestedUrl = String(url);
      assert.equal(options.headers["X-Finnhub-Token"], "private-key");
      return { ok: true, json: async () => ({ exchange: "US", isOpen: true, session: "pre-market" }) };
    },
  });
  assert.match(requestedUrl, /\/stock\/market-status\?exchange=US$/);
  assert.equal(status.marketState, "PRE");
  assert.equal(status.nextCheckAt, Date.parse("2026-11-21T14:05:00Z"));
});
