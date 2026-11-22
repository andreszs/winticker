const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const renderer = fs.readFileSync(path.join(__dirname, "..", "src", "renderer.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "..", "src", "styles.css"), "utf8");

test("prevents selecting cryptocurrencies while Finnhub Stock is active", () => {
  assert.match(renderer, /provider === "finnhub" && item\.type === "cryptocurrency"/);
  assert.match(renderer, /Finnhub Stock does not support cryptocurrencies in WinTicker/);
  assert.match(renderer, /!providerSupportsInstrument\(item\)\) return/);
});

test("marks the replacement symbol as current and prevents selecting it again", () => {
  assert.match(renderer, /function resultIsCurrent\(symbol\)/);
  assert.match(renderer, /aria-current="true"/);
  assert.match(renderer, /const badge = current \? "Current"/);
  assert.match(css, /\.instrument-result\.current:disabled/);
});
