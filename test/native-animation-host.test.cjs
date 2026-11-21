const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const source = fs.readFileSync(path.join(__dirname, "..", "native", "WinTickerDeskBand.cs"), "utf8");

test("native host polls animated frames without scaling their dot matrix", () => {
  assert.match(source, /refreshTimer\.Interval = 50/);
  assert.match(source, /DrawImageUnscaled\(renderedFrame, 0, 0\)/);
});

test("native host advances continuous tape one physical matrix column at a time", () => {
  assert.match(source, /animationTimer\.Interval = 16/);
  assert.match(source, /tapeOffsetCells = \(tapeOffsetCells \+ 1\) % cells/);
  assert.match(source, /int offset = \(tapeOffsetCells \* pitch\) % tapeStrip\.Width/);
  assert.match(source, /InterpolationMode\.NearestNeighbor/);
  assert.match(source, /DrawMatrixBackground\(g\);\s*DrawTape\(g\);/s);
});

test("native host preserves tape progress when a strip is refreshed", () => {
  assert.match(source, /bool preserveOffset = tapeStrip != null && nextPath == tapeStripPath/);
  assert.match(source, /tapeOffsetCells = preserveOffset \? tapeOffsetCells % nextCells : 0/);
});

test("native host freezes frame presentation while hover pause is enabled", () => {
  assert.match(source, /hovered && quote\.PauseOnHover/);
  assert.match(source, /PauseOnHover = parts\.Length > 13 && parts\[13\] == "1"/);
});
