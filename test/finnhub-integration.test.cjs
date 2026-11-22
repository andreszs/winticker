const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "src", "index.html"), "utf8");
const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");
const preload = fs.readFileSync(path.join(root, "electron", "preload.cjs"), "utf8");
const main = fs.readFileSync(path.join(root, "electron", "main.cjs"), "utf8");

test("offers Finnhub Stock with one encrypted API-key field and no webhook", () => {
  assert.match(html, /<option value="finnhub">Finnhub Stock · API key<\/option>/);
  assert.match(html, /id="finnhubApiKey"[^>]+type="password"/);
  assert.match(html, /no webhook URL is required/);
  assert.doesNotMatch(html, /id="finnhubWebhook/i);
});

test("verifies, stores, clears, and streams Finnhub through the isolated bridge", () => {
  assert.match(preload, /saveFinnhubApiKey/);
  assert.match(preload, /clearFinnhubApiKey/);
  assert.match(main, /verifyFinnhubApiKey\(apiKey\)/);
  assert.match(main, /persistFinnhubApiKey\(apiKey\)/);
  assert.match(main, /startFinnhubStream\(\)/);
  assert.match(renderer, /Finnhub API key verified and encrypted/);
});

test("preserves each provider when the other provider's credentials change", () => {
  assert.match(main, /const payload = readCredentialStore\(\);\s+payload\.alpaca =/s);
  assert.match(main, /const payload = readCredentialStore\(\);\s+payload\.finnhub =/s);
  assert.match(main, /delete payload\.alpaca/);
  assert.match(main, /delete payload\.finnhub/);
});
