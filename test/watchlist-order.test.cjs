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
  assert.match(renderer, /compareSymbols\(left\.dataset\.symbol, right\.dataset\.symbol\)/);
  assert.match(renderer, /elements\.watchlist\.replaceChildren\(\.\.\.rows\)/);
});

test("offers a confirmed reset to the default watchlist", () => {
  const main = fs.readFileSync(path.join(root, "electron", "main.cjs"), "utf8");
  assert.match(html, /id="resetWatchlistButton"[^>]*>[\s\S]*?Reset to defaults\s*<\/button>/);
  assert.match(main, /defaultSymbols: \[\.\.\.DEFAULT_SETTINGS\.symbols\]/);
  assert.match(renderer, /resetWatchlistButton\.addEventListener\("click"/);
  assert.match(renderer, /confirm\(`Replace the watchlist with the \$\{symbols\.length\} default instruments\?/);
  assert.match(renderer, /saveSettings\(\{ \.\.\.settingsPayload\(symbols\), hiddenSymbols: \[\], instruments \}\)/);
  assert.match(renderer, /resetWatchlistButton\.disabled = state\.watchlistSaving \|\| !state\.defaultSymbols\.length \|\| watchlistMatchesDefaults\(\)/);
});

test("offers type-first sorting in stocks, ETFs, indices, currencies, crypto and futures order", () => {
  assert.match(html, /id="sortByTypeButton"[^>]+title="Sort by instrument type, then alphabetically"/);
  assert.match(html, /Type \+ A–Z/);
  assert.match(renderer, /INSTRUMENT_TYPE_ORDER = Object\.freeze\(\{ equity: 0, etf: 1, index: 2, currency: 3, cryptocurrency: 4, future: 5 \}\)/);
  assert.match(renderer, /leftRank - rightRank \|\| compareRowsAlphabetically/);
  assert.match(renderer, /sortByTypeButton\.addEventListener\("click"/);
});

test("keeps add and multi-select available without a ten-symbol ceiling", () => {
  assert.match(renderer, /elements\.addSymbolButton\.disabled = state\.watchlistSaving/);
  assert.match(renderer, /function pickerCapacity\(\) \{ return state\.picker\.replaceRow \? 1 : Infinity; \}/);
  assert.doesNotMatch(renderer, /up to 10 instruments|currentSymbols\(\)\.length >= 10/);
});

test("commits a picker selection only once and rejects symbols already in the watchlist", () => {
  assert.match(renderer, /if \(!selected\.length \|\| elements\.instrumentConfirmButton\.disabled\) return;/);
  assert.match(renderer, /elements\.instrumentConfirmButton\.disabled = true;\s+state\.picker\.selected\.clear\(\);/);
  assert.match(renderer, /const existingSymbols = new Set\(currentSymbols\(\)\);/);
  assert.match(renderer, /if \(existingSymbols\.has\(item\.symbol\)\) return false;/);
  assert.match(renderer, /uniqueSelected\.forEach\(\(item, offset\) => elements\.watchlist\.append/);
});

test("shows a compact gray handle on row hover and highlights only the handle itself", () => {
  assert.match(renderer, /class="drag-handle"[^>]+draggable="true"/);
  assert.doesNotMatch(renderer, /stock-index/);
  assert.match(renderer, /addEventListener\("dragstart"/);
  assert.match(renderer, /addEventListener\("dragover"/);
  assert.match(renderer, /addEventListener\("dragend"/);
  assert.match(css, /\.drag-handle \{[^}]+border: 0;[^}]+background: transparent;[^}]+opacity: 0;/s);
  assert.match(css, /\.stock-row:hover \.drag-handle \{[^}]+color: var\(--muted\);[^}]+opacity: \.72;/s);
  assert.match(css, /\.stock-row:hover \.drag-handle:hover[^}]+color: var\(--accent\);[^}]+opacity: 1;/s);
  assert.doesNotMatch(css, /\.drag-handle \{[^}]+transform:/s);
  assert.match(css, /\.stock-row\.dragging/);
});

test("drags the complete card and prevents accidental text selection", () => {
  assert.match(renderer, /dataTransfer\.setDragImage\(row,/);
  assert.match(renderer, /requestAnimationFrame\(\(\) => \{ if \(draggedRow === row\) row\.classList\.add\("dragging"\); \}\)/);
  assert.match(css, /\.stock-row \{[^}]+user-select: none;[^}]+-webkit-user-select: none;/s);
});

test("updates live quotes without rebuilding hovered watchlist rows", () => {
  assert.match(renderer, /const preserveRows = preserveForm && \(state\.watchlistSaving \|\| currentSymbols\(\)\.join\("\\0"\) === snapshotOrder\);/);
  assert.match(renderer, /if \(!preserveRows\) \{ renderWatchlist\(\); renderSettings\(\); \}/);
  assert.match(renderer, /window\.winTicker\.onQuotesUpdated\(\(snapshot\) => applySnapshot\(snapshot, true\)\)/);
});

test("auto-saves additions, removals, sorting and accessible keyboard reordering", () => {
  assert.match(renderer, /event\.altKey/);
  assert.match(renderer, /"ArrowUp", "ArrowDown"/);
  assert.match(renderer, /moveRowWithKeyboard/);
  assert.match(renderer, /if \(changed\) void saveWatchlist\(\)/);
  assert.match(renderer, /row\.remove\(\);[^\n]+void saveWatchlist\(\)/);
  assert.match(renderer, /closeInstrumentPicker\(\); void saveWatchlist\(\)/);
  assert.match(renderer, /saveSettings\(settingsPayload\(symbols\)\)/);
  assert.doesNotMatch(renderer, /setDirty|state\.dirty|elements\.saveButton/);
});
