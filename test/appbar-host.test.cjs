const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const root = path.join(__dirname, "..");
const source = fs.readFileSync(path.join(root, "native", "WinTickerAppBar.cs"), "utf8");
const main = fs.readFileSync(path.join(root, "electron", "main.cjs"), "utf8");

test("registers, negotiates, positions, and removes the shell AppBar", () => {
  for (const message of ["ABM_NEW", "ABM_QUERYPOS", "ABM_SETPOS", "ABM_REMOVE"]) assert.match(source, new RegExp(message));
  assert.match(source, /SHAppBarMessage\(ABM_NEW/);
  assert.match(source, /SHAppBarMessage\(ABM_QUERYPOS/);
  assert.match(source, /SHAppBarMessage\(ABM_SETPOS/);
  assert.match(source, /SHAppBarMessage\(ABM_REMOVE/);
});

test("reuses the native DeskBand rendering control without changing its drawing path", () => {
  assert.match(source, /readonly WinTickerDeskBand ticker/);
  assert.match(source, /new WinTickerDeskBand/);
  assert.match(source, /ticker\.ShowDW\(true\)/);
});

test("handles shell, fullscreen, display, and DPI lifecycle notifications", () => {
  assert.match(source, /ABN_FULLSCREENAPP/);
  assert.match(source, /ABN_POSCHANGED/);
  assert.match(source, /RegisterWindowMessage\("TaskbarCreated"\)/);
  assert.match(source, /WM_DISPLAYCHANGE/);
  assert.match(source, /WM_DPICHANGED/);
  assert.match(source, /fullscreen \? HWND_BOTTOM : HWND_TOPMOST/);
});

test("accepts full-monitor metrics and stops the AppBar on app shutdown", () => {
  assert.match(main, /width <= 16384/);
  assert.match(main, /before-quit[\s\S]+stopAppBar\(\)/);
});
