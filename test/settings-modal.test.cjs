const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "src", "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "src", "styles.css"), "utf8");
const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");
const main = fs.readFileSync(path.join(root, "electron", "main.cjs"), "utf8");

test("opens settings from an ADB Device Suite-style gear button", () => {
  assert.match(html, /id="settingsButton"[^>]+aria-controls="settingsModal"/);
  assert.match(html, /class="modal-backdrop" id="settingsModal"[^>]+hidden/);
  assert.match(html, /class="modal settings-modal"[^>]+role="dialog"/);
  assert.match(html, /<span class="eyebrow">APPLICATION<\/span><h2 id="settingsTitle">Settings<\/h2>/);
  for (const id of ["useAppBar", "displayMode", "transition", "motionSpeed", "holdSeconds", "scrollDirection", "metricOptions", "pauseOnHover", "pulseOnUpdate"]) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.doesNotMatch(html, /id="brightness"|Matrix brightness|id="companionDisplay"|Quote companion|id="previewMarketStates"|Preview market states|id="graphMode"|Mini graph|Price Chart/);
  assert.doesNotMatch(html, /Tape separator|id="separator"/);
  assert.doesNotMatch(renderer, /elements\.separator/);
  assert.doesNotMatch(renderer, /companionDisplay|previewMarketStates|graphMode/);
});

test("offers the mutually exclusive top AppBar host and locks it on Windows 11", () => {
  assert.match(html, /id="useAppBar"[^>]+role="switch"/);
  assert.match(renderer, /useAppBar: elements\.useAppBar\.classList\.contains\("on"\)/);
  assert.match(renderer, /elements\.useAppBar\.disabled = Boolean\(state\.appBarPlatform\?\.required\)/);
  assert.match(main, /windowsBuildNumber\(\) >= 22000/);
  assert.match(main, /syncAppBarMode\(\)/);
});

test("forces continuous tape and disables the mode selector while AppBar is active", () => {
  assert.match(renderer, /if \(appBar\) elements\.displayMode\.value = "tape"/);
  assert.match(renderer, /elements\.displayMode\.disabled = appBar/);
  assert.match(renderer, /bindSavedToggle\(elements\.useAppBar,[\s\S]+displayMode\.value = "tape"/);
});

test("matches the reference modal geometry and backdrop treatment", () => {
  assert.match(css, /\.modal-backdrop \{[^}]+backdrop-filter: blur\(7px\)/s);
  assert.match(css, /\.modal \{[^}]+border-radius: 17px/s);
  assert.match(css, /\.settings-modal \{[^}]+width: min\(840px, 100%\)/s);
  assert.match(css, /\.settings-body \{[^}]+grid-template-columns: 190px minmax\(0, 1fr\)/s);
  assert.match(css, /\.setting-row \{[^}]+min-height: 66px/s);
});

test("organizes growing settings into a fixed vertical section navigator", () => {
  for (const page of ["data", "ticker", "content", "appearance", "behavior"]) {
    assert.match(html, new RegExp(`data-settings-page="${page}"`));
    assert.match(html, new RegExp(`data-settings-panel="${page}"`));
  }
  assert.match(html, /class="settings-nav"[^>]+role="tablist"/);
  assert.match(css, /\.settings-nav \{[^}]+border-right: 1px solid var\(--line\)/s);
  assert.match(css, /\.settings-page \{[^}]+overflow-y: auto/s);
  assert.match(renderer, /function selectSettingsPage\(page, focus = false\)/);
  assert.match(renderer, /\["ArrowDown", "ArrowRight"\]/);
});

test("never allows the main window to overflow horizontally", () => {
  assert.match(css, /html, body \{[^}]+overflow-x: hidden/s);
  assert.match(css, /\.app-shell \{[^}]+overflow-x: hidden/s);
  assert.match(css, /main \{[^}]+overflow-x: hidden/s);
});

test("uses a classic Android trash icon and a clearly visible live radar pulse", () => {
  assert.match(renderer, /class="trash-icon"[^>]*><path d="M6 19c0 1\.1/);
  assert.match(css, /\.remove-button \.trash-icon \{[^}]+fill: currentColor;[^}]+stroke: none/s);
  assert.match(css, /\.status-badge \{[^}]+font-size: 13px/s);
  assert.doesNotMatch(css, /\.status-badge \{[^}]+(?:border|background):/s);
  assert.match(css, /\.status-badge\.live \.status-dot::before,[\s\S]+animation: live-radar-pulse 1\.8s/s);
  assert.match(css, /@keyframes live-radar-pulse/);
  assert.match(css, /transform: scale\(3\.6\)/);
});

test("shows a live minute-and-second countdown to the next scheduled refresh", () => {
  assert.match(renderer, /"Next REST snapshot" : "Next refresh"/);
  assert.match(renderer, /\$\{nextRefreshLabel\} in \$\{minutes\}:\$\{seconds\}/);
  assert.match(renderer, /setInterval\(renderRefreshTiming, 1000\)/);
  assert.match(renderer, /state\.nextRefreshAt = snapshot\.nextRefreshAt/);
});

test("saves modal settings immediately with the current auto-saved watchlist", () => {
  assert.match(renderer, /saveSettings\(settingsPayload\(currentSymbols\(\)\)\)/);
  assert.match(renderer, /elements\.settingsButton\.addEventListener\("click", openSettings\)/);
  assert.match(renderer, /event\.key === "Escape"/);
});

test("offers practical refresh intervals and only warns for an aggressive watchlist", () => {
  for (const minutes of [1, 2, 3, 5, 10]) assert.match(html, new RegExp(`<option value="${minutes}">`));
  assert.doesNotMatch(html, /<option value="(?:15|30)">Every/);
  assert.doesNotMatch(html, /Yahoo requests\/min|minutes recommended/);
  assert.match(html, /id="mainRefreshWarning"[^>]+hidden/);
  assert.match(html, /id="settingsRefreshWarning"[^>]+hidden/);
  assert.match(renderer, /minutes === 1 && symbolCount >= 6/);
  assert.match(css, /\.refresh-load-warning \{[^}]+var\(--amber\)/s);
});

test("explains that Alpaca Paper trading and market-data endpoints are different", () => {
  assert.match(html, /Paper endpoint supplies Alpaca's market clock/);
  assert.match(html, /data\.alpaca\.markets/);
  assert.match(html, /id="alpacaKeyId"[^>]+type="password"/);
  assert.match(html, /id="alpacaSecretKey"[^>]+type="password"/);
});

test("matches the ADB Device Suite minimum window and main theme control", () => {
  assert.match(main, /width: 900,[\s\S]+height: 660,[\s\S]+minWidth: 900,[\s\S]+minHeight: 660/);
  assert.match(html, /class="icon-button theme-toggle" id="themeToggleButton"/);
  assert.match(renderer, /const THEME_SEQUENCE = \["light", "dark", "system"\]/);
  assert.match(renderer, /THEME_ICONS/);
});

test("provides a searchable, filtered Yahoo instrument picker", () => {
  assert.match(html, /id="instrumentModal"[^>]+hidden/);
  assert.match(html, /id="instrumentSearchInput"/);
  for (const type of ["all", "equity", "etf", "index", "currency", "cryptocurrency", "future"]) {
    assert.match(html, new RegExp(`data-type="${type}"`));
  }
  assert.match(renderer, /searchInstruments\(query\)/);
  assert.match(renderer, /Add selected/);
  assert.doesNotMatch(renderer, /class="symbol-input"/);
});

test("chooses quote values with one to three individual checkboxes", () => {
  for (const kind of ["percent", "price", "change", "volume"]) {
    assert.match(html, new RegExp(`<input type="checkbox" name="metric" value="${kind}">`));
  }
  assert.doesNotMatch(html, /id="metricSequence"/);
  assert.match(renderer, /const MIN_METRICS = 1;/);
  assert.match(renderer, /const MAX_METRICS = 3;/);
  assert.match(renderer, /checkbox\.checked \? count <= MIN_METRICS : count >= MAX_METRICS/);
  assert.match(renderer, /metrics: selectedMetrics\(\)/);
});
