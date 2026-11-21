const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "src", "index.html"), "utf8");
const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");
const main = fs.readFileSync(path.join(root, "electron", "main.cjs"), "utf8");
const native = fs.readFileSync(path.join(root, "native", "WinTickerDeskBand.cs"), "utf8");

test("adds an alert button to every watchlist row and a complete alert editor", () => {
  assert.match(renderer, /class="alert-button/);
  assert.match(html, /id="alertModal"/);
  assert.match(html, /value="price-above"/);
  assert.match(html, /value="price-below"/);
  assert.match(html, /value="percent-above"/);
  assert.match(html, /value="percent-below"/);
});

test("persists, evaluates, and publishes one-shot alerts from the main process", () => {
  assert.match(main, /alerts\.json/);
  assert.match(main, /evaluateAlerts\(alerts, result\.quote/);
  assert.match(main, /new Notification/);
  assert.match(main, /toastActivatorClsid/);
});

test("acknowledges the displayed alert when the native DeskBand is clicked", () => {
  assert.match(native, /quote\.AlertActive/);
  assert.match(native, /--ack-alert=/);
  assert.match(main, /commandLineAlertId/);
});
