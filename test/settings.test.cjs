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

test("normalizes genuine matrix motion and content options", () => {
  const defaults = normalizeSettings({});
  assert.equal(defaults.displayMode, "rotate");
  assert.equal(defaults.transition, "vertical");
  assert.equal(defaults.motionSpeed, "classic");
  assert.equal(defaults.holdSeconds, 5);
  assert.equal(defaults.transitionScope, "quote");
  assert.equal(defaults.graphMode, "fixed");
  assert.equal(defaults.metricSequence, "percent");
  assert.equal(defaults.separator, "diamond");
  assert.equal(defaults.pauseOnHover, true);
  assert.equal(defaults.pulseOnUpdate, true);
  assert.equal(defaults.brightness, "standard");

  const customized = normalizeSettings({
    displayMode: "tape", transition: "dissolve", motionSpeed: "fast", holdSeconds: 8,
    scrollDirection: "right", transitionScope: "all", graphMode: "animated",
    metricSequence: "market-details", separator: "bar", pauseOnHover: false,
    pulseOnUpdate: false, brightness: "bright",
  });
  assert.equal(customized.displayMode, "tape");
  assert.equal(customized.transition, "dissolve");
  assert.equal(customized.motionSpeed, "fast");
  assert.equal(customized.holdSeconds, 8);
  assert.equal(customized.scrollDirection, "right");
  assert.equal(customized.transitionScope, "all");
  assert.equal(customized.graphMode, "animated");
  assert.equal(customized.metricSequence, "market-details");
  assert.equal(customized.separator, "bar");
  assert.equal(customized.pauseOnHover, false);
  assert.equal(customized.pulseOnUpdate, false);
  assert.equal(customized.brightness, "bright");
});
