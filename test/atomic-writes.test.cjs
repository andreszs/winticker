const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const root = path.join(__dirname, "..");
const main = fs.readFileSync(path.join(root, "electron", "main.cjs"), "utf8");
const band = fs.readFileSync(path.join(root, "native", "WinTickerDeskBand.cs"), "utf8");

test("main process writes every shared and persisted file atomically", () => {
  // The only direct write is the temporary file that is then renamed into place.
  assert.equal((main.match(/fs\.writeFileSync\(/g) || []).length, 1);
  assert.match(main, /fs\.writeFileSync\(temporaryPath, data\);/);
  assert.match(main, /writeFileAtomic\(settingsPath\(\),/);
  assert.match(main, /writeFileAtomic\(path\.join\(target\.directory, target\.stateName\),/);
  assert.match(main, /writeFileAtomic\(alertsPath\(\),/);
  assert.match(main, /writeFileAtomic\(credentialsPath\(\),/);
});

test("atomic writes retry transient locks before falling back to a copy", () => {
  assert.match(main, /\["EBUSY", "EPERM", "EACCES"\]\.includes\(error\?\.code\)/);
  assert.match(main, /Atomics\.wait\(renamePauseCell, 0, 0, RENAME_RETRY_DELAYS_MS\[attempt\]\)/);
  assert.match(main, /fs\.copyFileSync\(temporaryPath, filePath\);\s*\} finally \{\s*try \{ fs\.unlinkSync\(temporaryPath\);/);
});

test("the native host reads shared text files with delete sharing", () => {
  assert.doesNotMatch(band, /File\.ReadAllText|File\.ReadAllLines/);
  assert.match(band, /FileShare\.ReadWrite \| FileShare\.Delete\)\)\s*using \(StreamReader reader/);
  assert.match(band, /string next = ReadSharedText\(statePath\);/);
});
