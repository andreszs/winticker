const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const main = fs.readFileSync(path.join(__dirname, "..", "electron", "main.cjs"), "utf8");

test("stores Alpaca credentials with Electron asynchronous safe storage", () => {
  assert.match(main, /safeStorage\.isAsyncEncryptionAvailable\(\)/);
  assert.match(main, /safeStorage\.encryptStringAsync/);
  assert.match(main, /safeStorage\.decryptStringAsync/);
  assert.doesNotMatch(main, /safeStorage\.isEncryptionAvailable\(\)|safeStorage\.encryptString\(|safeStorage\.decryptString\(/);
});

test("keeps decrypted Alpaca credentials in the main process only", () => {
  assert.match(main, /let cachedAlpacaCredentials = null/);
  assert.match(main, /providerCredentialSummary\(\)/);
  assert.doesNotMatch(main, /secretKey:\s*alpaca\.secretKey/);
});
