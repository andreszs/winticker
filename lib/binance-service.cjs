const { parseRetryAfter } = require("./retry-policy.cjs");

const BINANCE_DATA_ENDPOINT = "https://data-api.binance.vision";
const BINANCE_STREAM_ENDPOINT = "wss://data-stream.binance.vision:443";
const EXCHANGE_INFO_TTL_MS = 6 * 60 * 60 * 1000;

let exchangeInfoCache = null;

function finiteNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function canonicalCryptoParts(symbol) {
  const normalized = String(symbol || "").trim().toUpperCase();
  const match = normalized.match(/^([A-Z0-9]+)[-\/]([A-Z0-9]+)$/);
  return match ? { base: match[1], quote: match[2] } : null;
}

function binanceCandidates(symbol) {
  const parts = canonicalCryptoParts(symbol);
  if (!parts) return [];
  // Yahoo-style symbols normally end in -USD, while Binance's deepest and
  // most active USD-denominated spot market is generally the USDT pair.
  // Prefer that live market, and label the actual provider currency later.
  const quotes = parts.quote === "USD"
    ? ["USDT", "USDC", "FDUSD", "USD"]
    : [parts.quote, "USDT", "USDC", "FDUSD", "USD"];
  return [...new Set(quotes.map((quote) => `${parts.base}${quote}`))];
}

async function requestError(response, prefix) {
  const error = new Error(`${prefix} with HTTP ${response.status}.`);
  error.status = Number(response.status) || null;
  error.retryAfterMs = parseRetryAfter(response.headers?.get?.("retry-after"), Date.now());
  try {
    const body = await response.text();
    const parsed = JSON.parse(body);
    error.detail = parsed?.msg || parsed?.message || body;
  } catch {
    error.detail = null;
  }
  return error;
}

async function fetchBinanceExchangeInfo(options = {}) {
  if (options.exchangeInfo) return options.exchangeInfo;
  const now = Date.now();
  if (exchangeInfoCache && exchangeInfoCache.expiresAt > now) return exchangeInfoCache.payload;
  const request = options.fetchImpl || fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 10_000);
  try {
    const response = await request(`${BINANCE_DATA_ENDPOINT}/api/v3/exchangeInfo`, { signal: controller.signal });
    if (!response.ok) throw await requestError(response, "Binance exchange information request failed");
    const payload = await response.json();
    exchangeInfoCache = { payload, expiresAt: now + EXCHANGE_INFO_TTL_MS };
    return payload;
  } finally {
    clearTimeout(timeout);
  }
}

function resolveBinanceSymbols(symbols, exchangeInfo) {
  const available = new Set((exchangeInfo?.symbols || [])
    .filter((item) => item?.status === "TRADING" && item?.isSpotTradingAllowed !== false)
    .map((item) => String(item.symbol || "").toUpperCase()));
  return new Map((symbols || []).map((symbol) => {
    const canonical = String(symbol || "").trim().toUpperCase();
    return [canonical, binanceCandidates(canonical).find((candidate) => available.has(candidate)) || null];
  }));
}

function parseBinanceTicker(symbol, providerSymbol, payload, metadata = {}, fetchedAt = new Date()) {
  const price = finiteNumber(payload?.lastPrice ?? payload?.c);
  if (price === null || price <= 0) throw new Error(`No Binance quote data returned for ${symbol}.`);
  const previousClose = finiteNumber(payload?.prevClosePrice ?? payload?.x);
  const suppliedChange = finiteNumber(payload?.priceChange ?? payload?.p);
  const change = suppliedChange ?? (previousClose === null ? null : price - previousClose);
  const suppliedPercent = finiteNumber(payload?.priceChangePercent ?? payload?.P);
  const parts = canonicalCryptoParts(symbol);
  const providerQuote = String(providerSymbol).slice(parts?.base?.length || 0) || parts?.quote || "USD";
  return {
    symbol,
    providerSymbol,
    shortName: metadata.name || symbol,
    price,
    previousClose,
    change,
    changePercent: suppliedPercent ?? (previousClose && change !== null ? (change / previousClose) * 100 : null),
    volume: finiteNumber(payload?.volume ?? payload?.v),
    dayHigh: finiteNumber(payload?.highPrice ?? payload?.h),
    dayLow: finiteNumber(payload?.lowPrice ?? payload?.l),
    currency: providerQuote,
    exchange: `Binance ${parts?.base || "Crypto"}/${providerQuote}`,
    exchangeTimezone: "UTC",
    instrumentType: "CRYPTOCURRENCY",
    marketState: "REGULAR",
    session: "REGULAR",
    quoteTimestamp: finiteNumber(payload?.closeTime ?? payload?.C ?? payload?.T)
      ? new Date(Number(payload.closeTime ?? payload.C ?? payload.T)).toISOString()
      : null,
    fetchedAt: fetchedAt.toISOString(),
    source: "binance",
  };
}

async function fetchBinanceQuotes(symbols, options = {}) {
  const normalized = [...new Set((symbols || []).map((symbol) => String(symbol || "").trim().toUpperCase()).filter(Boolean))];
  if (!normalized.length) return [];
  const exchangeInfo = await fetchBinanceExchangeInfo(options);
  const resolved = resolveBinanceSymbols(normalized, exchangeInfo);
  const providerSymbols = [...new Set([...resolved.values()].filter(Boolean))];
  const failures = normalized.filter((symbol) => !resolved.get(symbol)).map((symbol) => ({
    ok: false,
    symbol,
    error: `No supported Binance spot pair found for ${symbol}.`,
    status: null,
    retryAfterMs: null,
  }));
  if (!providerSymbols.length) return failures;

  const request = options.fetchImpl || fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 10_000);
  try {
    const parameters = new URLSearchParams({ symbols: JSON.stringify(providerSymbols) });
    const response = await request(`${BINANCE_DATA_ENDPOINT}/api/v3/ticker/24hr?${parameters}`, { signal: controller.signal });
    if (!response.ok) throw await requestError(response, "Binance ticker request failed");
    const payload = await response.json();
    const rows = new Map((Array.isArray(payload) ? payload : [payload]).map((item) => [String(item.symbol || "").toUpperCase(), item]));
    const metadata = options.metadata || {};
    const fetchedAt = new Date();
    const results = normalized.filter((symbol) => resolved.get(symbol)).map((symbol) => {
      const providerSymbol = resolved.get(symbol);
      try {
        return { ok: true, quote: parseBinanceTicker(symbol, providerSymbol, rows.get(providerSymbol), metadata[symbol], fetchedAt) };
      } catch (error) {
        return { ok: false, symbol, error: error.message || String(error), status: null, retryAfterMs: null };
      }
    });
    return [...results, ...failures];
  } finally {
    clearTimeout(timeout);
  }
}

function applyBinanceStreamEvent(quote, event, receivedAt = new Date()) {
  if (!quote || !event) return null;
  const type = String(event.e || "");
  if (type === "24hrTicker") return parseBinanceTicker(quote.symbol, quote.providerSymbol, event, { name: quote.shortName }, receivedAt);
  if (type !== "trade" && type !== "aggTrade") return null;
  const price = finiteNumber(event.p);
  if (price === null || price <= 0) return null;
  const previousClose = finiteNumber(quote.previousClose);
  const change = previousClose === null ? quote.change : price - previousClose;
  return {
    ...quote,
    price,
    change,
    changePercent: previousClose && change !== null ? (change / previousClose) * 100 : quote.changePercent,
    quoteTimestamp: finiteNumber(event.T) ? new Date(Number(event.T)).toISOString() : quote.quoteTimestamp,
    fetchedAt: receivedAt.toISOString(),
    source: "binance",
  };
}

module.exports = {
  BINANCE_DATA_ENDPOINT,
  BINANCE_STREAM_ENDPOINT,
  applyBinanceStreamEvent,
  binanceCandidates,
  canonicalCryptoParts,
  fetchBinanceExchangeInfo,
  fetchBinanceQuotes,
  parseBinanceTicker,
  resolveBinanceSymbols,
};
