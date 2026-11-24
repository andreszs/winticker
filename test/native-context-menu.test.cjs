const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const root = path.join(__dirname, "..");
const native = fs.readFileSync(path.join(root, "native", "WinTickerDeskBand.cs"), "utf8");
const main = fs.readFileSync(path.join(root, "electron", "main.cjs"), "utf8");
const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");

test("builds one native context menu shared by DeskBand and AppBar", () => {
  // The menu opens from WM_CONTEXTMENU, which must not bubble up to Explorer's taskbar menu.
  assert.match(native, /if \(m\.Msg == WM_CONTEXTMENU\)[\s\S]+?ShowTickerMenu\(location\);[\s\S]+?return;/);
  assert.doesNotMatch(native, /MouseButtons\.Right\) ShowTickerMenu/);
  for (const label of ["Open settings", "Display mode", "Rotate cards", "Continuous tape", "Symbols", "Pause updates", "Quit WinTicker"]) {
    assert.match(native, new RegExp(label));
  }
  assert.match(native, /Enabled = !state\.UseAppBar/);
});

test("routes native menu commands through the single Electron instance", () => {
  for (const command of ["--set-display-mode=", "--set-symbol-visibility=", "--set-updates-paused=", "--quit"]) {
    assert.match(native, new RegExp(command));
    assert.match(main, new RegExp(command));
  }
  assert.match(main, /handleNativeCommand\(commandLine\)/);
});

test("pausing stops every quote update path while preserving rendered values", () => {
  assert.match(main, /if \(settings\.updatesPaused\) return snapshot\(\);\s*if \(refreshing\)/);
  assert.match(main, /function startProviderStream\(\) \{\s*if \(settings\.updatesPaused\) return/s);
  assert.match(main, /function scheduleProviderMarketStatusRefresh\(\)[\s\S]+if \(settings\.updatesPaused\) return/);
  assert.match(main, /const statusForSymbol = await providerMarketStatusResolver\(symbols, settings\.dataProvider\);\s*if \(settings\.updatesPaused\) return/);
  assert.match(main, /const item = await fetchInstrumentDetails\(symbol\);\s*if \(settings\.updatesPaused\) return/);
  assert.match(main, /stopProviderStreams\(\)/);
  assert.match(renderer, /Updates paused · showing the last received prices/);
});

test("draws a blinking white matrix pause indicator from renderer grid metrics", () => {
  assert.match(native, /AdvancePauseBlink\(\)/);
  assert.match(native, /new SolidBrush\(Color\.White\)/);
  assert.match(native, /gridMetrics\.DotOffsetX/);
  assert.match(native, /gridMetrics\.Pitch/);
  assert.match(native, /DrawPauseIndicator\(g\)/);
});

test("publishes current modes and symbol visibility for dynamic native menus", () => {
  assert.match(main, /function writeNativeMenuState\(\)/);
  assert.match(main, /settings\.symbols\.map\(\(symbol\)/);
  assert.match(native, /MenuState\.Load\(menuStatePath, quote\)/);
});

test("never disposes the ticker menu from its own Closed event", () => {
  const band = fs.readFileSync(path.join(root, "native", "WinTickerDeskBand.cs"), "utf8");
  // Disposing inside Closed raced WinForms' modal menu filter and crashed explorer.exe.
  assert.doesNotMatch(band, /\.Closed \+= delegate \{ menu\.Dispose\(\); \}/);
  assert.match(band, /private void ReleaseTickerMenu\(\)/);
  assert.match(band, /ReleaseTickerMenu\(\);\s*ContextMenuStrip menu = new ContextMenuStrip\(\);/);
});
