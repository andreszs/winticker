const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "src", "index.html"), "utf8");
const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");
const main = fs.readFileSync(path.join(root, "electron", "main.cjs"), "utf8");

test("offers an independent Binance crypto provider without credentials", () => {
  assert.match(html, /id="cryptoProvider"/);
  assert.match(html, /<option value="binance">Binance · live, no key<\/option>/);
  assert.match(html, /No account or API key required/);
  assert.match(renderer, /cryptoProvider: elements\.cryptoProvider\.value/);
});

test("streams Binance trades and tickers with bounded rendering and recovery", () => {
  assert.match(main, /@ticker/);
  assert.match(main, /@trade/);
  assert.match(main, /publishStreamUpdate\("binance"\), 250/);
  assert.match(main, /23 \* 60 \* 60 \* 1000 \+ 50 \* 60 \* 1000/);
  assert.match(main, /reconnectDelay\(binanceReconnectAttempts\+\+\)/);
  assert.match(main, /binanceSocket \|\| binanceReconnectTimer/);
  assert.match(main, /scheduleBinanceReconnect\(\);\s+resyncProvider\("binance"\)/);
  assert.match(main, /resyncProvider\("binance"\)/);
});
