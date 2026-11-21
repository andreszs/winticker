const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const main = fs.readFileSync(path.join(__dirname, "..", "electron", "main.cjs"), "utf8");

test("publishes and advances the actual automatic refresh deadline", () => {
  assert.match(main, /nextRefreshAt: nextAutomaticRefreshAt/);
  assert.match(main, /nextAutomaticRefreshAt = Date\.now\(\) \+ intervalMs/);
  assert.match(main, /setInterval\(\(\) => \{\s*nextAutomaticRefreshAt = Date\.now\(\) \+ intervalMs/s);
  assert.match(main, /status:updated[^\n]+nextRefreshAt: nextAutomaticRefreshAt/);
});
