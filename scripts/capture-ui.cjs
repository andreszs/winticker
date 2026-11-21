const fs = require("node:fs");
const path = require("node:path");
const { app, BrowserWindow } = require("electron");

app.whenReady().then(async () => {
  const window = new BrowserWindow({
    width: 820,
    height: 690,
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
  const image = await window.webContents.capturePage();
  const output = path.join(__dirname, "..", "docs", "winticker-settings.png");
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, image.toPNG());
  await window.webContents.executeJavaScript('document.querySelector(".alert-button").click()');
  await new Promise((resolve) => setTimeout(resolve, 500));
  const alertImage = await window.webContents.capturePage();
  fs.writeFileSync(path.join(__dirname, "..", "docs", "winticker-alerts.png"), alertImage.toPNG());
  await window.close();
  app.quit();
});
