const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const main = fs.readFileSync(path.join(__dirname, "..", "electron", "main.cjs"), "utf8");

test("alert animation cannot invalidate an ordinary continuous-tape strip", () => {
  assert.match(main, /alertPhase: alertActive \? Math\.floor\(Date\.now\(\) \/ 650\) % 2 : 0/);
  assert.match(main, /tapeOffsetCells: _ignoredOffset, alertPhase: _ignoredAlertPhase, \.\.\.visualState/);
});
