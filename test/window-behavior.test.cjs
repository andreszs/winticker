const test = require("node:test");
const assert = require("node:assert/strict");
const { hideToTray, showFromTray } = require("../lib/window-behavior.cjs");

function mockWindow({ minimized = false } = {}) {
  const calls = [];
  return {
    calls,
    isDestroyed: () => false,
    isMinimized: () => minimized,
    setSkipTaskbar: (value) => calls.push(["setSkipTaskbar", value]),
    hide: () => calls.push(["hide"]),
    restore: () => calls.push(["restore"]),
    show: () => calls.push(["show"]),
    focus: () => calls.push(["focus"]),
  };
}

test("hiding removes the settings window from the taskbar", () => {
  const window = mockWindow();
  hideToTray(window);
  assert.deepEqual(window.calls, [["setSkipTaskbar", true], ["hide"]]);
});

test("showing from the tray restores taskbar presence and focus", () => {
  const window = mockWindow({ minimized: true });
  showFromTray(window);
  assert.deepEqual(window.calls, [["setSkipTaskbar", false], ["restore"], ["show"], ["focus"]]);
});
