const DEFAULT_SETTINGS = Object.freeze({
  symbols: ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL"],
  rotationSeconds: 5,
  refreshMinutes: 5,
  launchAtLogin: true,
  theme: "system",
  showTitle: false,
  showExtendedHours: true,
  matrixFont: "screen",
  showPercentage: true,
  displayMode: "rotate",
  transition: "vertical",
  motionSpeed: "classic",
  holdSeconds: 5,
  scrollDirection: "left",
  transitionScope: "quote",
  graphMode: "fixed",
  metricSequence: "percent",
  separator: "diamond",
  pauseOnHover: true,
  pulseOnUpdate: true,
  brightness: "standard",
});

const ALLOWED_REFRESH_MINUTES = new Set([1, 5, 15, 30]);
const ALLOWED_THEMES = new Set(["system", "light", "dark"]);
const ALLOWED_MATRIX_FONTS = new Set(["screen", "print"]);
const ALLOWED_DISPLAY_MODES = new Set(["rotate", "tape"]);
const ALLOWED_TRANSITIONS = new Set(["instant", "vertical", "wipe", "dissolve"]);
const ALLOWED_MOTION_SPEEDS = new Set(["slow", "classic", "fast"]);
const ALLOWED_HOLD_SECONDS = new Set([2, 5, 8, 15]);
const ALLOWED_SCROLL_DIRECTIONS = new Set(["left", "right"]);
const ALLOWED_TRANSITION_SCOPES = new Set(["all", "quote"]);
const ALLOWED_GRAPH_MODES = new Set(["fixed", "animated", "hidden"]);
const ALLOWED_METRIC_SEQUENCES = new Set(["percent", "price", "percent-price", "market-details"]);
const ALLOWED_SEPARATORS = new Set(["diamond", "dots", "bar", "blank"]);
const ALLOWED_BRIGHTNESS = new Set(["dim", "standard", "bright"]);
const SYMBOL_PATTERN = /^[A-Z0-9.^=-]{1,15}$/;

function normalizeSymbol(value) {
  return String(value ?? "").trim().toUpperCase();
}

function normalizeSettings(input = {}) {
  const rawSymbols = Array.isArray(input.symbols) ? input.symbols : DEFAULT_SETTINGS.symbols;
  const symbols = [...new Set(rawSymbols.map(normalizeSymbol).filter((symbol) => SYMBOL_PATTERN.test(symbol)))].slice(0, 10);
  const metricSequence = ALLOWED_METRIC_SEQUENCES.has(input.metricSequence)
    ? input.metricSequence
    : input.showPercentage === false ? "price" : DEFAULT_SETTINGS.metricSequence;
  const holdSeconds = ALLOWED_HOLD_SECONDS.has(Number(input.holdSeconds))
    ? Number(input.holdSeconds)
    : DEFAULT_SETTINGS.holdSeconds;
  return {
    symbols: symbols.length ? symbols : [...DEFAULT_SETTINGS.symbols],
    rotationSeconds: holdSeconds,
    refreshMinutes: ALLOWED_REFRESH_MINUTES.has(Number(input.refreshMinutes))
      ? Number(input.refreshMinutes)
      : DEFAULT_SETTINGS.refreshMinutes,
    launchAtLogin: typeof input.launchAtLogin === "boolean"
      ? input.launchAtLogin
      : DEFAULT_SETTINGS.launchAtLogin,
    theme: ALLOWED_THEMES.has(input.theme) ? input.theme : DEFAULT_SETTINGS.theme,
    showTitle: Boolean(input.showTitle),
    showExtendedHours: input.showExtendedHours !== false,
    matrixFont: ALLOWED_MATRIX_FONTS.has(input.matrixFont) ? input.matrixFont : DEFAULT_SETTINGS.matrixFont,
    showPercentage: metricSequence !== "price",
    displayMode: ALLOWED_DISPLAY_MODES.has(input.displayMode) ? input.displayMode : DEFAULT_SETTINGS.displayMode,
    transition: ALLOWED_TRANSITIONS.has(input.transition) ? input.transition : DEFAULT_SETTINGS.transition,
    motionSpeed: ALLOWED_MOTION_SPEEDS.has(input.motionSpeed) ? input.motionSpeed : DEFAULT_SETTINGS.motionSpeed,
    holdSeconds,
    scrollDirection: ALLOWED_SCROLL_DIRECTIONS.has(input.scrollDirection) ? input.scrollDirection : DEFAULT_SETTINGS.scrollDirection,
    transitionScope: ALLOWED_TRANSITION_SCOPES.has(input.transitionScope) ? input.transitionScope : DEFAULT_SETTINGS.transitionScope,
    graphMode: ALLOWED_GRAPH_MODES.has(input.graphMode) ? input.graphMode : DEFAULT_SETTINGS.graphMode,
    metricSequence,
    separator: ALLOWED_SEPARATORS.has(input.separator) ? input.separator : DEFAULT_SETTINGS.separator,
    pauseOnHover: input.pauseOnHover !== false,
    pulseOnUpdate: input.pulseOnUpdate !== false,
    brightness: ALLOWED_BRIGHTNESS.has(input.brightness) ? input.brightness : DEFAULT_SETTINGS.brightness,
  };
}

module.exports = {
  DEFAULT_SETTINGS,
  SYMBOL_PATTERN,
  normalizeSettings,
  normalizeSymbol,
};
