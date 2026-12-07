const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { APP_ICON_PATH, appIconDataUrl, readAppIconSvg } = require("../lib/app-icon.cjs");
const mainSource = fs.readFileSync(require.resolve("../electron/main.cjs"), "utf8");

test("uses one Terminal Green SVG as the application icon source", () => {
  assert.equal(fs.existsSync(APP_ICON_PATH), true);
  const svg = readAppIconSvg();
  assert.match(svg, /viewBox="0 0 16 16"/);
  assert.match(svg, /fill="#07120f"/);
  assert.match(svg, /fill="#48e19a"/);
  assert.match(svg, /shape-rendering="crispEdges"/);
  assert.match(appIconDataUrl(), /^data:image\/svg\+xml;base64,/);
});

test("uses the generated multiresolution ICO for the Windows taskbar", () => {
  assert.match(mainSource, /nativeBinPath\("WinTicker\.ico"\)/);
  assert.match(mainSource, /icon: windowIcon\(\)/);
});
