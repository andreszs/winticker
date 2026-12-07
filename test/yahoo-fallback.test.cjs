const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const main = fs.readFileSync(path.join(root, "electron", "main.cjs"), "utf8");
const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");
const css = fs.readFileSync(path.join(root, "src", "styles.css"), "utf8");

test("routes symbols the configured provider cannot serve to Yahoo Finance", () => {
  assert.match(main, /return yahooFallbacks\.has\(symbol\) \? "yahoo" : providerForSymbol\(symbol, settings\);/);
  assert.match(main, /const provider = routedProvider\(symbol\);/);
  assert.match(main, /if \(classified\.permanent && failedProvider !== "yahoo"\) \{/);
  assert.match(main, /yahooFallbacks\.set\(result\.symbol, \{ provider: failedProvider, reason: classified\.message \}\);/);
  assert.match(main, /if \(fellBackToYahoo\) setTimeout\(\(\) => void refreshQuotes\(\), 0\);/);
});

test("tests the configured provider again on manual refresh or provider change", () => {
  assert.match(main, /if \(force\) yahooFallbacks\.clear\(\);/);
  assert.match(main, /clearProviderMarketStatus\(\);\s*yahooFallbacks\.clear\(\);/);
});

test("marks Yahoo fallback symbols in the watchlist table", () => {
  assert.match(main, /fallbackFrom: yahooFallbacks\.get\(symbol\)\?\.provider \|\| null/);
  assert.match(renderer, /fallback \? "via Yahoo"/);
  assert.match(css, /\.cell-status \.fallback/);
});
