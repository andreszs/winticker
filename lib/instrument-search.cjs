const YAHOO_SEARCH_ENDPOINT = "https://query2.finance.yahoo.com/v1/finance/search";
const YAHOO_TRENDING_ENDPOINT = "https://query1.finance.yahoo.com/v1/finance/trending/US";
const YAHOO_CHART_ENDPOINT = "https://query1.finance.yahoo.com/v8/finance/chart";

const TYPE_LABELS = Object.freeze({
  equity: "Stock",
  etf: "ETF",
  index: "Index",
  currency: "Currency",
  cryptocurrency: "Crypto",
  future: "Future",
});

const POPULAR_FALLBACK = Object.freeze([
  { symbol: "AAPL", name: "Apple Inc.", type: "equity", exchange: "NASDAQ", currency: "USD" },
  { symbol: "MSFT", name: "Microsoft Corporation", type: "equity", exchange: "NASDAQ", currency: "USD" },
  { symbol: "NVDA", name: "NVIDIA Corporation", type: "equity", exchange: "NASDAQ", currency: "USD" },
  { symbol: "AMZN", name: "Amazon.com, Inc.", type: "equity", exchange: "NASDAQ", currency: "USD" },
  { symbol: "GOOGL", name: "Alphabet Inc.", type: "equity", exchange: "NASDAQ", currency: "USD" },
  { symbol: "META", name: "Meta Platforms, Inc.", type: "equity", exchange: "NASDAQ", currency: "USD" },
  { symbol: "TSLA", name: "Tesla, Inc.", type: "equity", exchange: "NASDAQ", currency: "USD" },
  { symbol: "SPY", name: "State Street SPDR S&P 500 ETF Trust", type: "etf", exchange: "NYSEArca", currency: "USD" },
  { symbol: "QQQ", name: "Invesco QQQ Trust", type: "etf", exchange: "NASDAQ", currency: "USD" },
  { symbol: "^GSPC", name: "S&P 500", type: "index", exchange: "SNP", currency: "USD" },
  { symbol: "BTC-USD", name: "Bitcoin USD", type: "cryptocurrency", exchange: "CCC", currency: "USD" },
  { symbol: "EURUSD=X", name: "EUR/USD", type: "currency", exchange: "CCY", currency: "USD" },
]);

const SYMBOL_MARKETS = Object.freeze([
  { suffix: ".HK", exchange: "Hong Kong", currency: "HKD" },
  { suffix: ".NS", exchange: "NSE India", currency: "INR" },
  { suffix: ".AX", exchange: "ASX Australia", currency: "AUD" },
  { suffix: ".T", exchange: "Tokyo", currency: "JPY" },
]);

let popularCache = null;
let popularCacheExpiresAt = 0;
const searchCache = new Map();

function normalizedType(value) {
  const type = String(value || "").trim().toLowerCase();
  if (type === "stock") return "equity";
  if (type === "crypto") return "cryptocurrency";
  return Object.hasOwn(TYPE_LABELS, type) ? type : null;
}

function normalizeInstrument(value) {
  const symbol = String(value?.symbol || "").trim().toUpperCase();
  const type = normalizedType(value?.quoteType || value?.instrumentType || value?.type);
  if (!symbol || !type) return null;
  return {
    symbol,
    name: String(value?.longname || value?.longName || value?.shortname || value?.shortName || value?.name || symbol).trim(),
    type,
    typeLabel: TYPE_LABELS[type],
    exchange: String(value?.exchDisp || value?.fullExchangeName || value?.exchange || "").trim(),
    currency: String(value?.currency || "").trim().toUpperCase(),
  };
}

function inferInstrumentMetadata(rawSymbol) {
  const symbol = String(rawSymbol || "").trim().toUpperCase();
  if (symbol.startsWith("^")) return normalizeInstrument({ symbol, name: symbol, type: "index", exchange: "Index", currency: "" });
  if (symbol.endsWith("=X")) return normalizeInstrument({ symbol, name: symbol, type: "currency", exchange: "FX", currency: symbol.slice(3, 6) });
  if (symbol.endsWith("=F")) return normalizeInstrument({ symbol, name: symbol, type: "future", exchange: "Futures", currency: "USD" });
  if (/-(?:USD|EUR|GBP|JPY)$/.test(symbol)) return normalizeInstrument({ symbol, name: symbol, type: "cryptocurrency", exchange: "Crypto", currency: symbol.slice(-3) });
  const market = SYMBOL_MARKETS.find((item) => symbol.endsWith(item.suffix));
  return normalizeInstrument({
    symbol,
    name: symbol,
    type: "equity",
    exchange: market?.exchange || "US market",
    currency: market?.currency || "USD",
  });
}

function uniqueInstruments(values, limit = 30) {
  const seen = new Set();
  const output = [];
  for (const value of values) {
    const instrument = normalizeInstrument(value);
    if (!instrument || seen.has(instrument.symbol)) continue;
    seen.add(instrument.symbol);
    output.push(instrument);
    if (output.length >= limit) break;
  }
  return output;
}

async function fetchJson(url, options = {}) {
  const request = options.fetchImpl || fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 10_000);
  try {
    const response = await request(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "WinTicker/0.1 (+desktop taskbar application)",
      },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Instrument request failed with HTTP ${response.status}.`);
    return response.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function searchYahooInstruments(query, options = {}) {
  const term = String(query || "").trim().slice(0, 80);
  if (!term) return fetchPopularInstruments(options);
  const cacheKey = term.toLocaleLowerCase("en-US");
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.items;

  const params = new URLSearchParams({
    q: term,
    quotesCount: "40",
    newsCount: "0",
    enableFuzzyQuery: "true",
  });
  const payload = await fetchJson(`${YAHOO_SEARCH_ENDPOINT}?${params}`, options);
  const items = uniqueInstruments((payload?.quotes || []).filter((item) => item?.isYahooFinance !== false));
  searchCache.set(cacheKey, { items, expiresAt: Date.now() + 10 * 60_000 });
  return items;
}

async function fetchInstrumentDetails(symbol, options = {}) {
  const params = new URLSearchParams({ interval: "1d", range: "1d" });
  const payload = await fetchJson(`${YAHOO_CHART_ENDPOINT}/${encodeURIComponent(symbol)}?${params}`, options);
  const meta = payload?.chart?.result?.[0]?.meta;
  return normalizeInstrument({ symbol, ...meta });
}

async function fetchPopularInstruments(options = {}) {
  if (popularCache && popularCacheExpiresAt > Date.now()) return popularCache;
  try {
    const payload = await fetchJson(`${YAHOO_TRENDING_ENDPOINT}?count=18`, options);
    const symbols = payload?.finance?.result?.[0]?.quotes
      ?.map((item) => String(item?.symbol || "").trim().toUpperCase())
      .filter(Boolean) || [];
    const details = await Promise.allSettled(symbols.map((symbol) => fetchInstrumentDetails(symbol, options)));
    const dynamic = details.filter((result) => result.status === "fulfilled").map((result) => result.value);
    popularCache = uniqueInstruments([...dynamic, ...POPULAR_FALLBACK], 24);
  } catch {
    popularCache = uniqueInstruments(POPULAR_FALLBACK, 24);
  }
  popularCacheExpiresAt = Date.now() + 15 * 60_000;
  return popularCache;
}

module.exports = {
  POPULAR_FALLBACK,
  TYPE_LABELS,
  YAHOO_SEARCH_ENDPOINT,
  YAHOO_TRENDING_ENDPOINT,
  fetchInstrumentDetails,
  fetchPopularInstruments,
  inferInstrumentMetadata,
  normalizeInstrument,
  searchYahooInstruments,
  uniqueInstruments,
};
