const { contextBridge } = require("electron");

const sample = {
  settings: {
    symbols: ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL"],
    rotationSeconds: 5,
    refreshMinutes: 5,
    launchAtLogin: false,
    theme: "light",
    showTitle: false,
    showExtendedHours: true,
    matrixFont: "screen",
    showPercentage: true,
    displayMode: "rotate",
    transition: "vertical",
    motionSpeed: "classic",
    holdSeconds: 5,
    scrollDirection: "left",
    transitionScope: "quote",
    graphMode: "fixed",
    metricSequence: "percent",
    separator: "diamond",
    pauseOnHover: true,
    pulseOnUpdate: true,
    brightness: "standard",
  },
  quotes: [
    { symbol: "AAPL", price: 350.42, changePercent: 0.35, currency: "USD" },
    { symbol: "MSFT", price: 495.17, changePercent: -0.63, currency: "USD" },
    { symbol: "NVDA", price: 140.20, changePercent: -3.96, currency: "USD" },
    { symbol: "AMZN", price: 254.70, changePercent: -1.04, currency: "USD" },
    { symbol: "GOOGL", price: 277.95, changePercent: 1.94, currency: "USD" },
  ],
  refreshing: false,
  lastUpdated: new Date().toISOString(),
};

contextBridge.exposeInMainWorld("winTicker", {
  bootstrap: async () => sample,
  saveSettings: async () => sample,
  refreshQuotes: async () => sample,
  hideWindow: async () => undefined,
  onQuotesUpdated: () => () => undefined,
  onStatusUpdated: () => () => undefined,
});
