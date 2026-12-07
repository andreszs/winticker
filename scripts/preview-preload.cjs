const { contextBridge } = require("electron");

const sample = {
  settings: {
    symbols: ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL"],
    instruments: [
      { symbol: "AAPL", name: "Apple Inc.", type: "equity", typeLabel: "Stock", exchange: "NASDAQ", currency: "USD" },
      { symbol: "MSFT", name: "Microsoft Corporation", type: "equity", typeLabel: "Stock", exchange: "NASDAQ", currency: "USD" },
      { symbol: "NVDA", name: "NVIDIA Corporation", type: "equity", typeLabel: "Stock", exchange: "NASDAQ", currency: "USD" },
      { symbol: "AMZN", name: "Amazon.com, Inc.", type: "equity", typeLabel: "Stock", exchange: "NASDAQ", currency: "USD" },
      { symbol: "GOOGL", name: "Alphabet Inc.", type: "equity", typeLabel: "Stock", exchange: "NASDAQ", currency: "USD" },
    ],
    dataProvider: "finnhub",
    rotationSeconds: 5,
    refreshMinutes: 5,
    launchAtLogin: false,
    theme: "light",
    showTitle: false,
    showExtendedHours: true,
    showPercentage: true,
    displayMode: "rotate",
    transition: "vertical",
    motionSpeed: "classic",
    holdSeconds: 5,
    scrollDirection: "left",
    metrics: ["percent"],
    pauseOnHover: true,
    pulseOnUpdate: true,
  },
  quotes: [
    { symbol: "AAPL", price: 350.42, changePercent: 0.35, currency: "USD" },
    { symbol: "MSFT", price: 495.17, changePercent: -0.63, currency: "USD" },
    { symbol: "NVDA", currency: "USD", error: "Access denied by Finnhub (HTTP 403).", errorDetail: "You don't have access to this resource.", errorStatus: 403, permanentError: true, failureCount: 1 },
    { symbol: "AMZN", price: 254.70, changePercent: -1.04, currency: "USD" },
    { symbol: "GOOGL", price: 277.95, changePercent: 1.94, currency: "USD" },
  ],
  alerts: [],
  defaultSymbols: ["^GSPC", "^IXIC", "^DJI", "AAPL", "NVDA", "MSFT", "AMZN", "BTC-USD", "ETH-USD", "EURUSD=X", "GC=F"],
  providerCredentials: {
    alpaca: { configured: false, keyHint: null, streamState: "disconnected" },
    finnhub: { configured: false, keyHint: null, streamState: "disconnected" },
  },
  refreshing: false,
  lastUpdated: new Date().toISOString(),
};

const sampleInstruments = [
  { symbol: "AAPL", name: "Apple Inc.", type: "equity", typeLabel: "Stock", exchange: "NASDAQ", currency: "USD" },
  { symbol: "MSFT", name: "Microsoft Corporation", type: "equity", typeLabel: "Stock", exchange: "NASDAQ", currency: "USD" },
  { symbol: "NVDA", name: "NVIDIA Corporation", type: "equity", typeLabel: "Stock", exchange: "NASDAQ", currency: "USD" },
  { symbol: "SPY", name: "State Street SPDR S&P 500 ETF Trust", type: "etf", typeLabel: "ETF", exchange: "NYSEArca", currency: "USD" },
  { symbol: "QQQ", name: "Invesco QQQ Trust", type: "etf", typeLabel: "ETF", exchange: "NASDAQ", currency: "USD" },
  { symbol: "^GSPC", name: "S&P 500", type: "index", typeLabel: "Index", exchange: "SNP", currency: "USD" },
  { symbol: "EURUSD=X", name: "EUR/USD", type: "currency", typeLabel: "Currency", exchange: "CCY", currency: "USD" },
  { symbol: "BTC-USD", name: "Bitcoin USD", type: "cryptocurrency", typeLabel: "Crypto", exchange: "CCC", currency: "USD" },
];

contextBridge.exposeInMainWorld("winTicker", {
  getAppVersion: async () => "0.1.1",
  checkForUpdates: async () => ({ status: "current", currentVersion: "0.1.1", latestVersion: "0.1.1", releaseUrl: "https://github.com/andreszs/winticker/releases", message: "WinTicker is up to date." }),
  openExternal: async () => undefined,
  bootstrap: async () => sample,
  saveSettings: async (settings) => {
    sample.settings = { ...sample.settings, ...settings };
    return sample;
  },
  saveAlpacaCredentials: async () => sample,
  clearAlpacaCredentials: async () => sample,
  saveFinnhubApiKey: async () => sample,
  clearFinnhubApiKey: async () => sample,
  refreshQuotes: async () => sample,
  searchInstruments: async (query = "") => {
    const term = String(query).trim().toLowerCase();
    return sampleInstruments.filter((item) => !term || item.symbol.toLowerCase().includes(term) || item.name.toLowerCase().includes(term));
  },
  saveAlert: async () => sample,
  setAlertStatus: async () => sample,
  deleteAlert: async () => sample,
  acknowledgeAlert: async () => sample,
  hideWindow: async () => undefined,
  onQuotesUpdated: () => () => undefined,
  onStatusUpdated: () => () => undefined,
  onAlertsUpdated: () => () => undefined,
});
