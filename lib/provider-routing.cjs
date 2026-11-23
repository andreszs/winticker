function instrumentMetadata(settings = {}) {
  return new Map((settings.instruments || []).map((item) => [String(item.symbol || "").toUpperCase(), item]));
}

function isCryptoSymbol(symbol, settings = {}) {
  const item = instrumentMetadata(settings).get(String(symbol || "").toUpperCase());
  if (item) return item.type === "cryptocurrency";
  return /-(?:USD|USDT|USDC|FDUSD|EUR|GBP|JPY)$/.test(String(symbol || "").toUpperCase());
}

function providerForSymbol(symbol, settings = {}) {
  return isCryptoSymbol(symbol, settings)
    ? settings.cryptoProvider || "binance"
    : settings.dataProvider || "yahoo";
}

function groupSymbolsByProvider(symbols, settings = {}) {
  const groups = new Map();
  for (const symbol of symbols || []) {
    const provider = providerForSymbol(symbol, settings);
    if (!groups.has(provider)) groups.set(provider, []);
    groups.get(provider).push(symbol);
  }
  return groups;
}

function providerDisplayName(provider, crypto = false) {
  if (provider === "binance") return "Binance Crypto";
  if (provider === "alpaca") return crypto ? "Alpaca Crypto" : "Alpaca IEX";
  if (provider === "finnhub") return "Finnhub Stock";
  return "Yahoo Finance";
}

module.exports = {
  groupSymbolsByProvider,
  instrumentMetadata,
  isCryptoSymbol,
  providerDisplayName,
  providerForSymbol,
};
