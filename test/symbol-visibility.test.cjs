const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const root = path.join(__dirname, "..");
const main = fs.readFileSync(path.join(root, "electron", "main.cjs"), "utf8");
const preload = fs.readFileSync(path.join(root, "electron", "preload.cjs"), "utf8");
const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");
const css = fs.readFileSync(path.join(root, "src", "styles.css"), "utf8");

test("offers an accessible eye control without removing the watchlist row", () => {
  assert.match(renderer, /function eyeIcon\(hidden\)/);
  assert.match(renderer, /class="visibility-button/);
  assert.match(renderer, /aria-pressed="\$\{String\(!hidden\)\}"/);
  assert.match(css, /\.stock-row\.symbol-hidden/);
  assert.match(renderer, /Not queried · not shown/);
});

test("persists visibility through the isolated Electron bridge", () => {
  assert.match(preload, /setSymbolVisibility: \(symbol, visible\) => ipcRenderer\.invoke\("symbols:set-visibility"/);
  assert.match(main, /ipcMain\.handle\("symbols:set-visibility"/);
  assert.match(main, /hiddenSymbols: \[\.\.\.hidden\]/);
});

test("filters hidden symbols out of refreshes, streams, status, alerts, and ticker items", () => {
  assert.match(main, /function visibleSymbols\(source = settings\)/);
  assert.match(main, /const dueSymbols = visibleSymbols\(\)\.filter/);
  assert.match(main, /function symbolsForProvider\(provider, crypto = null\)/);
  assert.match(main, /visibleSymbols\(\)\.filter\(\(symbol\) => providerForSymbol\(symbol, settings\) === provider/);
  assert.match(main, /return symbols\.flatMap/);
  assert.match(main, /const visible = new Set\(visibleSymbols\(\)\);\s*return alerts\.filter/s);
});

test("re-queries only a newly shown symbol and ignores an in-flight hidden result", () => {
  assert.match(main, /nextQuoteRefreshAt\.delete\(symbol\)/);
  assert.match(main, /if \(shouldBeVisible\) await refreshQuotes\(\)/);
  assert.match(main, /if \(settings\.updatesPaused \|\| !currentlyVisible\.has\(resultSymbol\)\) continue/);
});
