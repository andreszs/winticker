const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const main = fs.readFileSync(path.join(__dirname, "..", "electron", "main.cjs"), "utf8");

test("caches provider status per exchange and schedules its own refresh", () => {
  assert.match(main, /providerMarketStatusCache = new Map\(\)/);
  assert.match(main, /status\.nextCheckAt/);
  assert.match(main, /function scheduleProviderMarketStatusRefresh\(\)/);
  assert.match(main, /fetchAlpacaMarketClock/);
  assert.match(main, /fetchFinnhubMarketStatus/);
});

test("does not spend status calls on instruments whose quote provider rejected them", () => {
  assert.match(main, /const quotedSymbols = results\.filter\(\(result\) => result\.ok\)/);
  assert.match(main, /providerMarketStatusResolver\(\[\.\.\.quotes\.keys\(\)\]\)/);
});

test("applies only provider-reported state and never checks the PC clock hour", () => {
  assert.match(main, /marketState: status\?\.marketState \|\| null/);
  assert.doesNotMatch(main, /getHours\(|getUTCHours\(/);
});
