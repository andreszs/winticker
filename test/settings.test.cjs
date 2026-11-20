const test = require("node:test");
const assert = require("node:assert/strict");
const { DEFAULT_SETTINGS, normalizeSettings, normalizeSymbol } = require("../lib/settings.cjs");

test("normalizes symbols and removes duplicates", () => {
  const settings = normalizeSettings({ symbols: [" aapl ", "MSFT", "aapl", "bad symbol"] });
  assert.deepEqual(settings.symbols, ["AAPL", "MSFT"]);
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
  const settings = normalizeSettings({ rotationSeconds: 7, refreshMinutes: 2, theme: "neon" });
  assert.equal(settings.rotationSeconds, DEFAULT_SETTINGS.rotationSeconds);
  assert.equal(settings.refreshMinutes, DEFAULT_SETTINGS.refreshMinutes);
  assert.equal(settings.theme, DEFAULT_SETTINGS.theme);
});

test("keeps tray rotation fixed at five seconds", () => {
  assert.equal(normalizeSettings({ rotationSeconds: 30 }).rotationSeconds, 5);
});

test("keeps the optional band title disabled by default", () => {
  assert.equal(normalizeSettings({}).showTitle, false);
  assert.equal(normalizeSettings({ showTitle: true }).showTitle, true);
});

test("includes extended hours by default and allows disabling them", () => {
  assert.equal(normalizeSettings({}).showExtendedHours, true);
  assert.equal(normalizeSettings({ showExtendedHours: false }).showExtendedHours, false);
});

test("uses Matrix Sans Screen and percentage change by default", () => {
  assert.equal(normalizeSettings({}).matrixFont, "screen");
  assert.equal(normalizeSettings({ matrixFont: "print" }).matrixFont, "print");
  assert.equal(normalizeSettings({ matrixFont: "unknown" }).matrixFont, "screen");
  assert.equal(normalizeSettings({}).showPercentage, true);
  assert.equal(normalizeSettings({ showPercentage: false }).showPercentage, false);
});
