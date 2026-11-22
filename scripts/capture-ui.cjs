const fs = require("node:fs");
const path = require("node:path");
const { app, BrowserWindow } = require("electron");

app.whenReady().then(async () => {
  const window = new BrowserWindow({
    width: 900,
    height: 660,
    show: false,
    backgroundColor: "#f4f7fb",
    webPreferences: {
      preload: path.join(__dirname, "preview-preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  window.removeMenu();
  await window.loadFile(path.join(__dirname, "..", "src", "index.html"));
  await new Promise((resolve) => setTimeout(resolve, 350));
  const outputDirectory = path.join(__dirname, "..", "docs");
  fs.mkdirSync(outputDirectory, { recursive: true });
  const mainImage = await window.webContents.capturePage();
  fs.writeFileSync(path.join(outputDirectory, "winticker-main.png"), mainImage.toPNG());
  const errorState = await window.webContents.executeJavaScript('document.querySelector(".quote-error-link").click(); ({ visible: !document.querySelector("#quoteErrorModal").hidden, display: getComputedStyle(document.querySelector("#quoteErrorModal")).display, rect: document.querySelector("#quoteErrorModal").getBoundingClientRect().toJSON() })');
  if (!errorState.visible || errorState.display === "none") throw new Error(`Quote error modal did not open for capture: ${JSON.stringify(errorState)}`);
  await new Promise((resolve) => setTimeout(resolve, 150));
  const errorImage = await window.webContents.capturePage();
  fs.writeFileSync(path.join(outputDirectory, "winticker-quote-error-current.png"), errorImage.toPNG());
  await window.webContents.executeJavaScript('document.querySelector("#quoteErrorCloseButton").click()');
  await new Promise((resolve) => setTimeout(resolve, 300));
  await window.webContents.executeJavaScript('document.querySelector(".symbol-button").click()');
  await new Promise((resolve) => setTimeout(resolve, 700));
  await window.webContents.capturePage();
  await new Promise((resolve) => setTimeout(resolve, 100));
  const currentSymbolImage = await window.webContents.capturePage();
  fs.writeFileSync(path.join(outputDirectory, "winticker-picker-current-final.png"), currentSymbolImage.toPNG());
  await window.webContents.executeJavaScript('document.querySelector(".instrument-filter[data-type=cryptocurrency]").click()');
  await new Promise((resolve) => setTimeout(resolve, 500));
  await window.webContents.capturePage();
  await new Promise((resolve) => setTimeout(resolve, 100));
  const unavailableCryptoImage = await window.webContents.capturePage();
  fs.writeFileSync(path.join(outputDirectory, "winticker-picker-finnhub-crypto-final.png"), unavailableCryptoImage.toPNG());
  await window.webContents.executeJavaScript('document.querySelector("#instrumentCloseButton").click()');
  const settingsVisible = await window.webContents.executeJavaScript('document.querySelector("#settingsButton").click(); !document.querySelector("#settingsModal").hidden');
  if (!settingsVisible) throw new Error("Settings modal did not open for capture.");
  await new Promise((resolve) => setTimeout(resolve, 250));
  const settingsImage = await window.webContents.capturePage();
  fs.writeFileSync(path.join(outputDirectory, "winticker-settings.png"), settingsImage.toPNG());
  await window.webContents.executeJavaScript('document.querySelector("#settingsCloseButton").click()');
  await window.webContents.executeJavaScript('document.querySelector(".alert-button").click()');
  await new Promise((resolve) => setTimeout(resolve, 500));
  const alertImage = await window.webContents.capturePage();
  fs.writeFileSync(path.join(outputDirectory, "winticker-alerts.png"), alertImage.toPNG());
  await window.close();
  app.quit();
});
