const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const main = fs.readFileSync(path.join(__dirname, "..", "electron", "main.cjs"), "utf8");

test("quitting hides the Explorer-hosted deskband and the next start restores it", () => {
  assert.match(main, /stopAppBar\(\);\s*hideDeskBandForQuit\(\);/);
  assert.match(main, /\[visible \? "show" : "hide"\]/);
  assert.match(main, /restoreDeskBandAfterQuit\(\);/);
});

test("a second instance never tears down the AppBar or the deskband", () => {
  assert.match(main, /app\.on\("before-quit", \(\) => \{\s*(\/\/.*\s*)*if \(!hasLock\) return;/);
});

test("--quit with no running instance exits without opening the window", () => {
  const ready = main.slice(main.indexOf("app.whenReady().then("));
  const quitCheck = ready.indexOf('process.argv.includes("--quit")');
  assert.ok(quitCheck > 0);
  assert.ok(quitCheck < ready.indexOf("createWindow("));
});
