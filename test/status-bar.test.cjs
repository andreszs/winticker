const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "src", "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "src", "styles.css"), "utf8");
const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");
const main = fs.readFileSync(path.join(root, "electron", "main.cjs"), "utf8");
const preload = fs.readFileSync(path.join(root, "electron", "preload.cjs"), "utf8");

test("matches the ADB Device Suite status-bar size and three-column layout", () => {
  assert.match(css, /footer \{[^}]+min-height: 32px;[^}]+flex: 0 0 32px;[^}]+padding: 0;[^}]+grid-template-columns: minmax\(0, 1fr\) auto auto/s);
  assert.match(css, /\.status-message, \.app-version, \.footer-github \{[^}]+min-height: 31px/s);
  assert.match(html, /<footer>[\s\S]+id="footerStatus"[\s\S]+id="appVersion"[\s\S]+id="repositoryLink"[\s\S]+<\/footer>/);
});

test("shows the WinTicker version and links the author to the repository", () => {
  assert.match(html, /id="appVersion"[^>]+>v—<\/button>/);
  assert.match(html, /id="repositoryLink" href="https:\/\/github\.com\/andreszs\/winticker"/);
  assert.match(html, /<span>andreszs<\/span>/);
  assert.match(renderer, /elements\.appVersion\.addEventListener\("click", checkForUpdates\)/);
});

test("checks GitHub releases through the isolated Electron bridge", () => {
  assert.match(main, /ipcMain\.handle\("app:get-version"/);
  assert.match(main, /ipcMain\.handle\("app:check-for-updates"/);
  assert.match(main, /url\.hostname !== "github\.com"/);
  assert.match(preload, /checkForUpdates: \(\) => ipcRenderer\.invoke\("app:check-for-updates"\)/);
  assert.match(renderer, /Version \$\{result\.latestVersion\} is available\./);
  assert.match(renderer, /id="updateDownload"|elements\.updateDownload/);
});

test("keeps the close action outside the status bar and omits manual watchlist saving", () => {
  const actions = html.match(/<div class="watchlist-actions">([\s\S]*?)<\/div>/)?.[1] || "";
  const footer = html.match(/<footer>([\s\S]*?)<\/footer>/)?.[1] || "";
  assert.match(actions, /id="closeButton"/);
  assert.doesNotMatch(html, /id="saveButton"|Save changes/);
  assert.doesNotMatch(footer, /id="closeButton"/);
});
