const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "src", "index.html"), "utf8");
const renderer = fs.readFileSync(path.join(__dirname, "..", "src", "renderer.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "..", "src", "styles.css"), "utf8");

test("provides a quote error details dialog with provider response fields", () => {
  assert.match(html, /id="quoteErrorModal"[^>]+hidden/);
  assert.match(html, /id="quoteErrorResponse"/);
  assert.match(renderer, /function openQuoteErrorModal/);
  assert.match(renderer, /failure\.errorDetail \|\| "The provider did not return additional details\."/);
});

test("makes row failures keyboard-accessible and visually clickable", () => {
  assert.match(renderer, /setAttribute\("role", "button"\)/);
  assert.match(renderer, /\["Enter", " "\]/);
  assert.match(css, /\.quote-preview \.quote-error-link/);
});
