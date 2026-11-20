const test = require("node:test");
const assert = require("node:assert/strict");
const { buildLoginItemSettings, shouldStartHidden } = require("../lib/startup.cjs");

test("recognizes a quiet Windows startup", () => {
  assert.equal(shouldStartHidden(["WinTicker.exe", "--hidden"]), true);
  assert.equal(shouldStartHidden(["WinTicker.exe"]), false);
});

test("registers packaged startup with the hidden argument", () => {
  assert.deepEqual(buildLoginItemSettings({
    launchAtLogin: true,
    executablePath: "C:\\Apps\\WinTicker.exe",
    projectPath: "C:\\Dev\\winticker",
    isPackaged: true,
  }), {
    openAtLogin: true,
    path: "C:\\Apps\\WinTicker.exe",
    args: ["--hidden"],
  });
});

test("registers local development startup with project path and hidden argument", () => {
  assert.deepEqual(buildLoginItemSettings({
    launchAtLogin: true,
    executablePath: "C:\\electron.exe",
    projectPath: "C:\\Dev\\tools\\winticker",
    isPackaged: false,
  }), {
    openAtLogin: true,
    path: "C:\\electron.exe",
    args: ["C:\\Dev\\tools\\winticker", "--hidden"],
  });
});
