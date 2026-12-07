const { DEFAULT_METRICS, metricsFromLegacySequence, normalizeMetrics } = require("./metric-sequence.cjs");

const DEFAULT_SETTINGS = Object.freeze({
  // A first-run mix of indices, stocks, crypto (Binance), FX and gold futures,
  // so the ticker keeps moving when US exchanges are closed.
  symbols: ["^GSPC", "^IXIC", "^DJI", "AAPL", "NVDA", "MSFT", "AMZN", "BTC-USD", "ETH-USD", "EURUSD=X", "GC=F"],
  hiddenSymbols: [],
  instruments: [],
  dataProvider: "yahoo",
  cryptoProvider: "binance",
  rotationSeconds: 5,
  refreshMinutes: 5,
  launchAtLogin: true,
  useAppBar: false,
  updatesPaused: false,
  theme: "system",
  showTitle: false,
  showExtendedHours: true,
  showPercentage: true,
  displayMode: "rotate",
  transition: "vertical",
  motionSpeed: "classic",
  holdSeconds: 5,
  scrollDirection: "left",
  metrics: DEFAULT_METRICS,
  pauseOnHover: true,
  pulseOnUpdate: true,
});

const ALLOWED_REFRESH_MINUTES = new Set([1, 2, 3, 5, 10]);
const ALLOWED_DATA_PROVIDERS = new Set(["yahoo", "alpaca", "finnhub"]);
const ALLOWED_CRYPTO_PROVIDERS = new Set(["binance", "alpaca", "yahoo"]);
const ALLOWED_THEMES = new Set(["system", "light", "dark"]);
const ALLOWED_DISPLAY_MODES = new Set(["rotate", "tape"]);
const ALLOWED_TRANSITIONS = new Set(["instant", "vertical", "wipe", "dissolve"]);
const ALLOWED_MOTION_SPEEDS = new Set(["slow", "classic", "fast"]);
const ALLOWED_HOLD_SECONDS = new Set([2, 5, 8, 15]);
const ALLOWED_SCROLL_DIRECTIONS = new Set(["left", "right"]);
const SYMBOL_PATTERN = /^[A-Z0-9.^=-]{1,15}$/;
const INSTRUMENT_TYPES = new Set(["equity", "etf", "index", "currency", "cryptocurrency", "future"]);

function normalizeSymbol(value) {
  return String(value ?? "").trim().toUpperCase();
}

function normalizeInstrument(value, allowedSymbols) {
  const symbol = normalizeSymbol(value?.symbol);
  if (!allowedSymbols.has(symbol) || !SYMBOL_PATTERN.test(symbol)) return null;
  const type = INSTRUMENT_TYPES.has(String(value?.type || "").toLowerCase())
    ? String(value.type).toLowerCase()
    : "equity";
  return {
    symbol,
    name: String(value?.name || symbol).trim().slice(0, 120) || symbol,
    type,
    typeLabel: ({ equity: "Stock", etf: "ETF", index: "Index", currency: "Currency", cryptocurrency: "Crypto", future: "Future" })[type],
    exchange: String(value?.exchange || "").trim().slice(0, 60),
    currency: String(value?.currency || "").trim().toUpperCase().slice(0, 8),
  };
}

function normalizeSettings(input = {}) {
  const rawSymbols = Array.isArray(input.symbols) ? input.symbols : DEFAULT_SETTINGS.symbols;
  const symbols = [...new Set(rawSymbols.map(normalizeSymbol).filter((symbol) => SYMBOL_PATTERN.test(symbol)))];
  const allowedSymbols = new Set(symbols.length ? symbols : DEFAULT_SETTINGS.symbols);
  const hiddenSymbols = [...new Set((Array.isArray(input.hiddenSymbols) ? input.hiddenSymbols : DEFAULT_SETTINGS.hiddenSymbols)
    .map(normalizeSymbol)
    .filter((symbol) => allowedSymbols.has(symbol)))];
  const seenInstruments = new Set();
  const instruments = (Array.isArray(input.instruments) ? input.instruments : DEFAULT_SETTINGS.instruments)
    .map((value) => normalizeInstrument(value, allowedSymbols))
    .filter((value) => value && !seenInstruments.has(value.symbol) && seenInstruments.add(value.symbol));
  // Older settings stored one preset ("metricSequence") or only a percentage flag.
  const metrics = Array.isArray(input.metrics)
    ? normalizeMetrics(input.metrics)
    : metricsFromLegacySequence(input.metricSequence)
      || (input.showPercentage === false ? ["price"] : [...DEFAULT_SETTINGS.metrics]);
  const holdSeconds = ALLOWED_HOLD_SECONDS.has(Number(input.holdSeconds))
    ? Number(input.holdSeconds)
    : DEFAULT_SETTINGS.holdSeconds;
  const useAppBar = input.useAppBar === true;
  return {
    symbols: symbols.length ? symbols : [...DEFAULT_SETTINGS.symbols],
    hiddenSymbols,
    instruments,
    dataProvider: ALLOWED_DATA_PROVIDERS.has(input.dataProvider) ? input.dataProvider : DEFAULT_SETTINGS.dataProvider,
    cryptoProvider: ALLOWED_CRYPTO_PROVIDERS.has(input.cryptoProvider) ? input.cryptoProvider : DEFAULT_SETTINGS.cryptoProvider,
    rotationSeconds: holdSeconds,
    refreshMinutes: ALLOWED_REFRESH_MINUTES.has(Number(input.refreshMinutes))
      ? Number(input.refreshMinutes)
      : DEFAULT_SETTINGS.refreshMinutes,
    launchAtLogin: typeof input.launchAtLogin === "boolean"
      ? input.launchAtLogin
      : DEFAULT_SETTINGS.launchAtLogin,
    useAppBar,
    updatesPaused: input.updatesPaused === true,
    theme: ALLOWED_THEMES.has(input.theme) ? input.theme : DEFAULT_SETTINGS.theme,
    showTitle: Boolean(input.showTitle),
    showExtendedHours: input.showExtendedHours !== false,
    showPercentage: metrics.includes("percent"),
    displayMode: useAppBar
      ? "tape"
      : ALLOWED_DISPLAY_MODES.has(input.displayMode) ? input.displayMode : DEFAULT_SETTINGS.displayMode,
    transition: ALLOWED_TRANSITIONS.has(input.transition) ? input.transition : DEFAULT_SETTINGS.transition,
    motionSpeed: ALLOWED_MOTION_SPEEDS.has(input.motionSpeed) ? input.motionSpeed : DEFAULT_SETTINGS.motionSpeed,
    holdSeconds,
    scrollDirection: ALLOWED_SCROLL_DIRECTIONS.has(input.scrollDirection) ? input.scrollDirection : DEFAULT_SETTINGS.scrollDirection,
    metrics,
    pauseOnHover: input.pauseOnHover !== false,
    pulseOnUpdate: input.pulseOnUpdate !== false,
  };
}

module.exports = {
  ALLOWED_CRYPTO_PROVIDERS,
  ALLOWED_DATA_PROVIDERS,
  DEFAULT_SETTINGS,
  SYMBOL_PATTERN,
  normalizeSettings,
  normalizeSymbol,
};
