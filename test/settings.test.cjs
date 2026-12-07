const test = require("node:test");
const assert = require("node:assert/strict");
const { DEFAULT_SETTINGS, normalizeSettings, normalizeSymbol } = require("../lib/settings.cjs");

test("normalizes symbols and removes duplicates", () => {
  const settings = normalizeSettings({ symbols: [" aapl ", "MSFT", "aapl", "bad symbol"] });
  assert.deepEqual(settings.symbols, ["AAPL", "MSFT"]);
});

test("keeps hidden instruments as a normalized subset of the watchlist", () => {
  const settings = normalizeSettings({
    symbols: ["AAPL", "MSFT", "NVDA"],
    hiddenSymbols: [" msft ", "REMOVED", "MSFT", "nvda"],
  });
  assert.deepEqual(settings.hiddenSymbols, ["MSFT", "NVDA"]);
  assert.deepEqual(normalizeSettings({ symbols: ["AAPL"] }).hiddenSymbols, []);
});

test("falls back to defaults when no valid symbols remain", () => {
  const settings = normalizeSettings({ symbols: ["", "bad symbol"] });
  assert.deepEqual(settings.symbols, DEFAULT_SETTINGS.symbols);
});

test("allows common Yahoo Finance symbol characters", () => {
  assert.equal(normalizeSymbol(" brk-b "), "BRK-B");
  assert.deepEqual(normalizeSettings({ symbols: ["^GSPC", "BTC-USD", "EURUSD=X"] }).symbols, ["^GSPC", "BTC-USD", "EURUSD=X"]);
});

test("rejects unsupported intervals and themes", () => {
  const settings = normalizeSettings({ rotationSeconds: 7, refreshMinutes: 4, theme: "neon" });
  assert.equal(settings.rotationSeconds, DEFAULT_SETTINGS.rotationSeconds);
  assert.equal(settings.refreshMinutes, DEFAULT_SETTINGS.refreshMinutes);
  assert.equal(settings.theme, DEFAULT_SETTINGS.theme);
});

test("accepts Alpaca as a data provider and rejects unknown providers", () => {
  assert.equal(normalizeSettings({ dataProvider: "alpaca" }).dataProvider, "alpaca");
  assert.equal(normalizeSettings({ dataProvider: "finnhub" }).dataProvider, "finnhub");
  assert.equal(normalizeSettings({ dataProvider: "unknown" }).dataProvider, "yahoo");
});

test("defaults crypto to Binance and accepts independent crypto providers", () => {
  assert.equal(normalizeSettings({}).cryptoProvider, "binance");
  assert.equal(normalizeSettings({ cryptoProvider: "alpaca" }).cryptoProvider, "alpaca");
  assert.equal(normalizeSettings({ cryptoProvider: "yahoo" }).cryptoProvider, "yahoo");
  assert.equal(normalizeSettings({ cryptoProvider: "unknown" }).cryptoProvider, "binance");
});

test("persists normalized metadata only for monitored instruments", () => {
  const settings = normalizeSettings({
    symbols: ["SPY", "7203.T"],
    instruments: [
      { symbol: "SPY", name: "SPDR S&P 500 ETF Trust", type: "ETF", exchange: "NYSEArca", currency: "usd" },
      { symbol: "REMOVED", name: "Removed", type: "equity" },
    ],
  });
  assert.deepEqual(settings.instruments, [{
    symbol: "SPY", name: "SPDR S&P 500 ETF Trust", type: "etf", typeLabel: "ETF", exchange: "NYSEArca", currency: "USD",
  }]);
});

test("allows only practical one-to-ten-minute refresh intervals", () => {
  assert.deepEqual([1, 2, 3, 5, 10].map((refreshMinutes) => normalizeSettings({ refreshMinutes }).refreshMinutes), [1, 2, 3, 5, 10]);
  assert.equal(normalizeSettings({ refreshMinutes: 15 }).refreshMinutes, DEFAULT_SETTINGS.refreshMinutes);
  assert.equal(normalizeSettings({ refreshMinutes: 30 }).refreshMinutes, DEFAULT_SETTINGS.refreshMinutes);
});

test("does not impose an artificial watchlist size limit", () => {
  const symbols = Array.from({ length: 12 }, (_, index) => `SYM${index}`);
  assert.equal(normalizeSettings({ symbols }).symbols.length, 12);
});

test("uses five seconds unless a supported hold time is selected", () => {
  assert.equal(normalizeSettings({ rotationSeconds: 30 }).rotationSeconds, 5);
  assert.equal(normalizeSettings({ holdSeconds: 8 }).rotationSeconds, 8);
});

test("keeps the optional band title disabled by default", () => {
  assert.equal(normalizeSettings({}).showTitle, false);
  assert.equal(normalizeSettings({ showTitle: true }).showTitle, true);
});

test("launches with Windows by default and allows opting out", () => {
  assert.equal(normalizeSettings({}).launchAtLogin, true);
  assert.equal(normalizeSettings({ launchAtLogin: false }).launchAtLogin, false);
});

test("keeps the top AppBar opt-in by default", () => {
  assert.equal(normalizeSettings({}).useAppBar, false);
  assert.equal(normalizeSettings({ useAppBar: true }).useAppBar, true);
  assert.equal(normalizeSettings({ useAppBar: "true" }).useAppBar, false);
});

test("keeps quote updates active by default and persists pause state", () => {
  assert.equal(normalizeSettings({}).updatesPaused, false);
  assert.equal(normalizeSettings({ updatesPaused: true }).updatesPaused, true);
});

test("forces continuous tape whenever the top AppBar is active", () => {
  assert.equal(normalizeSettings({ useAppBar: true, displayMode: "rotate" }).displayMode, "tape");
  assert.equal(normalizeSettings({ useAppBar: false, displayMode: "rotate" }).displayMode, "rotate");
});

test("includes extended hours by default and allows disabling them", () => {
  assert.equal(normalizeSettings({}).showExtendedHours, true);
  assert.equal(normalizeSettings({ showExtendedHours: false }).showExtendedHours, false);
});

test("uses percentage change by default", () => {
  assert.equal(normalizeSettings({}).showPercentage, true);
  assert.equal(normalizeSettings({ showPercentage: false }).showPercentage, false);
});

test("normalizes genuine matrix motion and content options", () => {
  const defaults = normalizeSettings({});
  assert.equal(defaults.displayMode, "rotate");
  assert.equal(defaults.transition, "vertical");
  assert.equal(defaults.motionSpeed, "classic");
  assert.equal(defaults.holdSeconds, 5);
  assert.deepEqual(defaults.metrics, ["percent"]);
  assert.equal(Object.hasOwn(defaults, "metricSequence"), false);
  assert.equal(Object.hasOwn(defaults, "separator"), false);
  assert.equal(defaults.pauseOnHover, true);
  assert.equal(defaults.pulseOnUpdate, true);
  assert.equal(Object.hasOwn(defaults, "brightness"), false);

  const customized = normalizeSettings({
    displayMode: "tape", transition: "dissolve", motionSpeed: "fast", holdSeconds: 8,
    scrollDirection: "right", companionDisplay: "price-chart", previewMarketStates: true, graphMode: "animated",
    metrics: ["volume", "price"], separator: "bar", pauseOnHover: false,
    pulseOnUpdate: false, brightness: "bright",
  });
  assert.equal(customized.displayMode, "tape");
  assert.equal(customized.transition, "dissolve");
  assert.equal(customized.motionSpeed, "fast");
  assert.equal(customized.holdSeconds, 8);
  assert.equal(customized.scrollDirection, "right");
  assert.deepEqual(customized.metrics, ["price", "volume"]);
  assert.equal(customized.showPercentage, false);
  assert.equal(Object.hasOwn(customized, "separator"), false);
  assert.equal(customized.pauseOnHover, false);
  assert.equal(customized.pulseOnUpdate, false);
  assert.equal(Object.hasOwn(customized, "brightness"), false);

});

test("drops the retired brightness preference", () => {
  assert.equal(Object.hasOwn(normalizeSettings({ brightness: "dim" }), "brightness"), false);
  assert.equal(Object.hasOwn(normalizeSettings({ brightness: "bright" }), "brightness"), false);
});

test("drops retired graph and market-state preview preferences", () => {
  const settings = normalizeSettings({ companionDisplay: "none", previewMarketStates: true, graphMode: "animated" });
  assert.equal(Object.hasOwn(settings, "companionDisplay"), false);
  assert.equal(Object.hasOwn(settings, "previewMarketStates"), false);
  assert.equal(Object.hasOwn(settings, "graphMode"), false);
});

test("migrates the former metric sequence preset to individual values", () => {
  assert.deepEqual(normalizeSettings({ metricSequence: "percent-price" }).metrics, ["percent", "price"]);
  assert.deepEqual(normalizeSettings({ metricSequence: "market-details" }).metrics, ["percent", "price", "change"]);
  assert.deepEqual(normalizeSettings({ showPercentage: false }).metrics, ["price"]);
  assert.deepEqual(normalizeSettings({ metrics: [], metricSequence: "price" }).metrics, ["percent"]);
  assert.deepEqual(normalizeSettings({ metrics: ["percent", "price", "change", "volume"] }).metrics, ["percent", "price", "change"]);
  assert.equal(Object.hasOwn(normalizeSettings({ metricSequence: "price" }), "metricSequence"), false);
});

test("starts with a mixed default watchlist routed to Yahoo and Binance", () => {
  const { inferInstrumentMetadata } = require("../lib/instrument-search.cjs");
  const { providerForSymbol } = require("../lib/provider-routing.cjs");
  const settings = normalizeSettings({});
  assert.deepEqual(settings.symbols, ["^GSPC", "^IXIC", "^DJI", "AAPL", "NVDA", "MSFT", "AMZN", "BTC-USD", "ETH-USD", "EURUSD=X", "GC=F"]);
  const types = Object.fromEntries(settings.symbols.map((symbol) => [symbol, inferInstrumentMetadata(symbol).type]));
  assert.deepEqual(types, {
    "^GSPC": "index", "^IXIC": "index", "^DJI": "index", AAPL: "equity", NVDA: "equity", MSFT: "equity", AMZN: "equity",
    "BTC-USD": "cryptocurrency", "ETH-USD": "cryptocurrency", "EURUSD=X": "currency", "GC=F": "future",
  });
  const providers = Object.fromEntries(settings.symbols.map((symbol) => [symbol, providerForSymbol(symbol, settings)]));
  for (const symbol of ["BTC-USD", "ETH-USD"]) assert.equal(providers[symbol], "binance");
  for (const symbol of ["^GSPC", "^IXIC", "^DJI", "AAPL", "NVDA", "MSFT", "AMZN", "EURUSD=X", "GC=F"]) assert.equal(providers[symbol], "yahoo");
});
