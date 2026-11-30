const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("winTicker", {
  getAppVersion: () => ipcRenderer.invoke("app:get-version"),
  checkForUpdates: () => ipcRenderer.invoke("app:check-for-updates"),
  openExternal: (url) => ipcRenderer.invoke("app:open-external", url),
  bootstrap: () => ipcRenderer.invoke("app:bootstrap"),
  getMatrixAssets: () => ipcRenderer.invoke("matrix:assets"),
  saveSettings: (settings) => ipcRenderer.invoke("settings:save", settings),
  setSymbolVisibility: (symbol, visible) => ipcRenderer.invoke("symbols:set-visibility", symbol, visible),
  saveAlpacaCredentials: (credentials) => ipcRenderer.invoke("credentials:save-alpaca", credentials),
  clearAlpacaCredentials: () => ipcRenderer.invoke("credentials:clear-alpaca"),
  saveFinnhubApiKey: (apiKey) => ipcRenderer.invoke("credentials:save-finnhub", { apiKey }),
  clearFinnhubApiKey: () => ipcRenderer.invoke("credentials:clear-finnhub"),
  refreshQuotes: () => ipcRenderer.invoke("quotes:refresh"),
  searchInstruments: (query) => ipcRenderer.invoke("instruments:search", query),
  saveAlert: (alert) => ipcRenderer.invoke("alerts:save", alert),
  setAlertStatus: (id, status) => ipcRenderer.invoke("alerts:set-status", id, status),
  deleteAlert: (id) => ipcRenderer.invoke("alerts:delete", id),
  acknowledgeAlert: (id) => ipcRenderer.invoke("alerts:acknowledge", id),
  hideWindow: () => ipcRenderer.invoke("window:hide"),
  onQuotesUpdated: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("quotes:updated", listener);
    return () => ipcRenderer.removeListener("quotes:updated", listener);
  },
  onStatusUpdated: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("status:updated", listener);
    return () => ipcRenderer.removeListener("status:updated", listener);
  },
  onAlertsUpdated: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("alerts:updated", listener);
    return () => ipcRenderer.removeListener("alerts:updated", listener);
  },
});
