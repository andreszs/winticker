const { parseRetryAfter } = require("./retry-policy.cjs");

const FINNHUB_API_ENDPOINT = "https://finnhub.io/api/v1";
const FINNHUB_STREAM_ENDPOINT = "wss://ws.finnhub.io";

function finiteNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function finnhubHeaders(apiKey) {
  return {
    Accept: "application/json",
    "X-Finnhub-Token": String(apiKey || ""),
    "User-Agent": "WinTicker/0.1 (+desktop taskbar application)",
  };
}

function requestError(response) {
  const error = new Error(`Finnhub quote request failed with HTTP ${response.status}.`);
  error.status = Number(response.status) || null;
  error.retryAfterMs = parseRetryAfter(response.headers?.get?.("retry-after"), Date.now());
  return error;
}

function parseFinnhubQuote(symbol, payload, metadata = {}, fetchedAt = new Date()) {
  if (payload?.error) throw new Error(String(payload.error));
  const price = finiteNumber(payload?.c);
  const previousClose = finiteNumber(payload?.pc);
  const timestamp = finiteNumber(payload?.t);
  if (price === null || price <= 0 || (timestamp !== null && timestamp <= 0)) {
    throw new Error(`No Finnhub quote data returned for ${symbol}.`);
  }
  const suppliedChange = finiteNumber(payload?.d);
  const change = suppliedChange ?? (previousClose === null ? null : price - previousClose);
  const suppliedPercent = finiteNumber(payload?.dp);
  const changePercent = suppliedPercent ?? (previousClose && change !== null ? (change / previousClose) * 100 : null);

  return {
    symbol,
    shortName: metadata.name || symbol,
    price,
    previousClose,
    change,
    changePercent,
    volume: null,
    dayHigh: finiteNumber(payload?.h),
    dayLow: finiteNumber(payload?.l),
    currency: metadata.currency || "USD",
    exchange: metadata.exchange || "Finnhub",
    exchangeTimezone: "UTC",
    instrumentType: String(metadata.type || "equity").toUpperCase(),
    // The quote and trade APIs do not provide a market-session state.
    marketState: "UNKNOWN",
    session: "UNKNOWN",
    quoteTimestamp: timestamp ? new Date(timestamp * 1000).toISOString() : null,
    fetchedAt: fetchedAt.toISOString(),
    source: "finnhub",
  };
}

async function fetchFinnhubQuote(symbol, apiKey, options = {}) {
  if (!apiKey) throw new Error("Finnhub API key is not configured.");
  const request = options.fetchImpl || fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 10_000);
  try {
    const parameters = new URLSearchParams({ symbol });
    const response = await request(`${FINNHUB_API_ENDPOINT}/quote?${parameters}`, {
      headers: finnhubHeaders(apiKey),
      signal: controller.signal,
    });
    if (!response.ok) throw requestError(response);
    return parseFinnhubQuote(symbol, await response.json(), options.metadata?.[symbol], new Date());
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchFinnhubQuotes(symbols, apiKey, options = {}) {
  const normalized = [...new Set((symbols || []).map((symbol) => String(symbol || "").trim().toUpperCase()).filter(Boolean))];
  if (!normalized.length) return [];
  if (!apiKey) throw new Error("Finnhub API key is not configured.");
  const results = await Promise.allSettled(normalized.map((symbol) => fetchFinnhubQuote(symbol, apiKey, options)));
  return results.map((result, index) => result.status === "fulfilled"
    ? { ok: true, quote: result.value }
    : {
      ok: false,
      symbol: normalized[index],
      error: result.reason?.message || String(result.reason),
      status: result.reason?.status || null,
      retryAfterMs: Number.isFinite(result.reason?.retryAfterMs) ? result.reason.retryAfterMs : null,
    });
}

async function verifyFinnhubApiKey(apiKey, options = {}) {
  const [result] = await fetchFinnhubQuotes(["AAPL"], apiKey, options);
  if (!result?.ok) throw new Error(result?.error || "Finnhub did not return a test quote.");
  return { ok: true, symbol: result.quote.symbol };
}

function applyFinnhubTrade(quote, trade, receivedAt = new Date()) {
  const price = finiteNumber(trade?.p);
  if (!quote || price === null || price <= 0) return null;
  const previousClose = finiteNumber(quote.previousClose);
  const change = previousClose === null ? null : price - previousClose;
  return {
    ...quote,
    price,
    change,
    changePercent: previousClose && change !== null ? (change / previousClose) * 100 : null,
    quoteTimestamp: finiteNumber(trade?.t) ? new Date(Number(trade.t)).toISOString() : quote.quoteTimestamp,
    fetchedAt: receivedAt.toISOString(),
    source: "finnhub",
  };
}

module.exports = {
  FINNHUB_API_ENDPOINT,
  FINNHUB_STREAM_ENDPOINT,
  applyFinnhubTrade,
  fetchFinnhubQuote,
  fetchFinnhubQuotes,
  finnhubHeaders,
  parseFinnhubQuote,
  verifyFinnhubApiKey,
};
