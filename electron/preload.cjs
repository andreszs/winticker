const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("winTicker", {
  getAppVersion: () => ipcRenderer.invoke("app:get-version"),
  checkForUpdates: () => ipcRenderer.invoke("app:check-for-updates"),
  openExternal: (url) => ipcRenderer.invoke("app:open-external", url),
  bootstrap: () => ipcRenderer.invoke("app:bootstrap"),
  saveSettings: (settings) => ipcRenderer.invoke("settings:save", settings),
  refreshQuotes: () => ipcRenderer.invoke("quotes:refresh"),
  searchInstruments: (query) => ipcRenderer.invoke("instruments:search", query),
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
});
