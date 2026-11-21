const test = require("node:test");
const assert = require("node:assert/strict");
const { nextMarketRefreshAt } = require("../lib/market-schedule.cjs");

test("keeps refreshing cryptocurrency at the configured interval", () => {
  const now = Date.parse("2026-11-21T12:00:00Z");
  assert.equal(nextMarketRefreshAt({ instrumentType: "CRYPTOCURRENCY", session: "REGULAR" }, { now, refreshMinutes: 5 }), now + 5 * 60_000);
});

test("refreshes an open equity at the configured interval", () => {
  const now = Date.parse("2026-11-20T15:00:00Z");
  assert.equal(nextMarketRefreshAt({ instrumentType: "EQUITY", session: "REGULAR" }, { now, refreshMinutes: 5 }), now + 5 * 60_000);
});

test("backs off closed securities and currencies instead of polling every interval", () => {
  const now = Date.parse("2026-11-21T12:00:00Z");
  const equity = nextMarketRefreshAt({ instrumentType: "EQUITY", session: "CLOSED" }, { now, refreshMinutes: 5 });
  const currency = nextMarketRefreshAt({ instrumentType: "CURRENCY", session: "CLOSED" }, { now, refreshMinutes: 5 });
  assert.equal(equity, now + 6 * 60 * 60_000);
  assert.equal(currency, now + 2 * 60 * 60_000);
});

test("wakes at a known upcoming market session before the safety check", () => {
  const now = Date.parse("2026-11-20T13:00:00Z");
  const preStart = Math.floor(Date.parse("2026-11-20T14:00:00Z") / 1000);
  assert.equal(nextMarketRefreshAt({ instrumentType: "EQUITY", session: "CLOSED", preStart }, { now, refreshMinutes: 5 }), preStart * 1000);
});

test("does not poll extended sessions when extended hours are disabled", () => {
  const now = Date.parse("2026-11-20T13:00:00Z");
  const regularStart = Math.floor(Date.parse("2026-11-20T14:30:00Z") / 1000);
  assert.equal(nextMarketRefreshAt({ instrumentType: "EQUITY", session: "PRE", regularStart }, {
    now,
    refreshMinutes: 5,
    showExtendedHours: false,
  }), regularStart * 1000);
});
