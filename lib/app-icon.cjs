const fs = require("node:fs");
const path = require("node:path");

const APP_ICON_PATH = path.resolve(__dirname, "..", "assets", "icons", "winticker-terminal-green.svg");

function readAppIconSvg() {
  return fs.readFileSync(APP_ICON_PATH, "utf8");
}

function appIconDataUrl() {
  return `data:image/svg+xml;base64,${Buffer.from(readAppIconSvg()).toString("base64")}`;
}

module.exports = {
  APP_ICON_PATH,
  appIconDataUrl,
  readAppIconSvg,
};
