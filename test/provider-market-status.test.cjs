const test = require("node:test");
const assert = require("node:assert/strict");
const {
  ALPACA_PHASE_SAFETY_MS,
  FINNHUB_STATUS_TTL_MS,
  STATUS_RETRY_TTL_MS,
  failedMarketStatus,
  parseAlpacaMarketClock,
  parseFinnhubMarketStatus,
} = require("../lib/provider-market-status.cjs");

const now = Date.parse("2026-11-21T14:00:00Z");

test("maps Alpaca phases directly and waits until the announced transition", () => {
  const states = { pre: "PRE", core: "REGULAR", post: "POST", closed: "CLOSED", lunch: "CLOSED" };
  for (const [phase, expected] of Object.entries(states)) {
    const status = parseAlpacaMarketClock({ clocks: [{ phase, phase_until: "2026-11-21T15:00:00Z", market: { mic: "IEX" } }] }, { now });
    assert.equal(status.marketState, expected);
    assert.equal(status.nextCheckAt, Date.parse("2026-11-21T15:00:00Z") + ALPACA_PHASE_SAFETY_MS);
  }
});

test("maps Finnhub sessions directly and caches each exchange for five minutes", () => {
  const states = { "pre-market": "PRE", regular: "REGULAR", "post-market": "POST" };
  for (const [session, expected] of Object.entries(states)) {
    const status = parseFinnhubMarketStatus({ exchange: "US", isOpen: true, session }, { now });
    assert.equal(status.marketState, expected);
    assert.equal(status.nextCheckAt, now + FINNHUB_STATUS_TTL_MS);
  }
  assert.equal(parseFinnhubMarketStatus({ exchange: "US", isOpen: false, session: null }, { now }).marketState, "CLOSED");
});

test("uses no icon and a short retry cache when a status request fails", () => {
  const status = failedMarketStatus({ now });
  assert.equal(status.marketState, null);
  assert.equal(status.nextCheckAt, now + STATUS_RETRY_TTL_MS);
});
