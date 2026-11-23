const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "src", "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "src", "styles.css"), "utf8");
const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");

test("offers explicit alphabetical sorting beside the add action", () => {
  assert.match(html, /id="sortSymbolsButton"[^>]+title="Sort instruments alphabetically"/);
  assert.match(html, /Sort A–Z/);
  assert.match(renderer, /localeCompare\(right\.dataset\.symbol/);
  assert.match(renderer, /elements\.watchlist\.replaceChildren\(\.\.\.rows\)/);
});

test("commits a picker selection only once and rejects symbols already in the watchlist", () => {
  assert.match(renderer, /if \(!selected\.length \|\| elements\.instrumentConfirmButton\.disabled\) return;/);
  assert.match(renderer, /elements\.instrumentConfirmButton\.disabled = true;\s+state\.picker\.selected\.clear\(\);/);
  assert.match(renderer, /const existingSymbols = new Set\(currentSymbols\(\)\);/);
  assert.match(renderer, /if \(existingSymbols\.has\(item\.symbol\)\) return false;/);
});

test("turns the numbered tile into a hover drag handle", () => {
  assert.match(renderer, /class="drag-handle"[^>]+draggable="true"/);
  assert.match(renderer, /addEventListener\("dragstart"/);
  assert.match(renderer, /addEventListener\("dragover"/);
  assert.match(renderer, /addEventListener\("dragend"/);
  assert.match(css, /\.stock-row:hover \.grip-icon/);
  assert.match(css, /\.stock-row\.dragging/);
});

test("supports accessible keyboard reordering and marks the watchlist dirty", () => {
  assert.match(renderer, /event\.altKey/);
  assert.match(renderer, /"ArrowUp", "ArrowDown"/);
  assert.match(renderer, /moveRowWithKeyboard/);
  assert.match(renderer, /if \(changed\) setDirty\(\)/);
});
