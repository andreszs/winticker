const DEFAULT_SETTINGS = Object.freeze({
  symbols: ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL"],
  rotationSeconds: 5,
  refreshMinutes: 5,
  launchAtLogin: false,
  theme: "system",
  showTitle: false,
  showExtendedHours: true,
  matrixFont: "screen",
  showPercentage: true,
});

const ALLOWED_REFRESH_MINUTES = new Set([1, 5, 15, 30]);
const ALLOWED_THEMES = new Set(["system", "light", "dark"]);
const ALLOWED_MATRIX_FONTS = new Set(["screen", "print"]);
const SYMBOL_PATTERN = /^[A-Z0-9.^=-]{1,15}$/;

function normalizeSymbol(value) {
  return String(value ?? "").trim().toUpperCase();
}

function normalizeSettings(input = {}) {
  const rawSymbols = Array.isArray(input.symbols) ? input.symbols : DEFAULT_SETTINGS.symbols;
  const symbols = [...new Set(rawSymbols.map(normalizeSymbol).filter((symbol) => SYMBOL_PATTERN.test(symbol)))].slice(0, 10);
  return {
    symbols: symbols.length ? symbols : [...DEFAULT_SETTINGS.symbols],
    rotationSeconds: DEFAULT_SETTINGS.rotationSeconds,
    refreshMinutes: ALLOWED_REFRESH_MINUTES.has(Number(input.refreshMinutes))
      ? Number(input.refreshMinutes)
      : DEFAULT_SETTINGS.refreshMinutes,
    launchAtLogin: Boolean(input.launchAtLogin),
    theme: ALLOWED_THEMES.has(input.theme) ? input.theme : DEFAULT_SETTINGS.theme,
    showTitle: Boolean(input.showTitle),
    showExtendedHours: input.showExtendedHours !== false,
    matrixFont: ALLOWED_MATRIX_FONTS.has(input.matrixFont) ? input.matrixFont : DEFAULT_SETTINGS.matrixFont,
    showPercentage: input.showPercentage !== false,
  };
}

module.exports = {
  DEFAULT_SETTINGS,
  SYMBOL_PATTERN,
  normalizeSettings,
  normalizeSymbol,
};
