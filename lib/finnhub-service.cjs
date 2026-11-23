const { parseRetryAfter } = require("./retry-policy.cjs");
const { parseFinnhubMarketStatus } = require("./provider-market-status.cjs");

const FINNHUB_API_ENDPOINT = "https://finnhub.io/api/v1";
const FINNHUB_STREAM_ENDPOINT = "wss://ws.finnhub.io";

function finiteNumber(value) {
  if (value === null || value === undefined || value === "") return null;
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

function readableErrorDetail(value) {
  if (!value) return null;
  if (typeof value === "string") {
    const text = value.trim();
    if (!text) return null;
    try { return readableErrorDetail(JSON.parse(text)) || text; } catch { return text; }
  }
  if (typeof value === "object") {
    const message = value.error || value.message || value.detail || value.msg;
    if (message) return String(message).trim();
    try { return JSON.stringify(value); } catch { return null; }
  }
  return String(value);
}

async function requestError(response, prefix = "Finnhub quote request failed") {
  const error = new Error(`${prefix} with HTTP ${response.status}.`);
  error.status = Number(response.status) || null;
  error.retryAfterMs = parseRetryAfter(response.headers?.get?.("retry-after"), Date.now());
  try {
    const body = typeof response.text === "function"
      ? await response.text()
      : typeof response.json === "function" ? await response.json() : null;
    error.detail = readableErrorDetail(body);
  } catch {
    error.detail = null;
  }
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
    // The quote itself has no session. The main process attaches the value
    // returned by Finnhub's exchange-level market-status endpoint.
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
    if (!response.ok) throw await requestError(response);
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
      detail: result.reason?.detail || null,
      status: result.reason?.status || null,
      retryAfterMs: Number.isFinite(result.reason?.retryAfterMs) ? result.reason.retryAfterMs : null,
    });
}

async function verifyFinnhubApiKey(apiKey, options = {}) {
  const [result] = await fetchFinnhubQuotes(["AAPL"], apiKey, options);
  if (!result?.ok) throw new Error(result?.error || "Finnhub did not return a test quote.");
  return { ok: true, symbol: result.quote.symbol };
}

async function fetchFinnhubMarketStatus(exchange, apiKey, options = {}) {
  if (!apiKey) throw new Error("Finnhub API key is not configured.");
  const request = options.fetchImpl || fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 10_000);
  try {
    const parameters = new URLSearchParams({ exchange: String(exchange || "US") });
    const response = await request(`${FINNHUB_API_ENDPOINT}/stock/market-status?${parameters}`, {
      headers: finnhubHeaders(apiKey),
      signal: controller.signal,
    });
    if (!response.ok) throw await requestError(response, "Finnhub market status request failed");
    return parseFinnhubMarketStatus(await response.json(), { now: options.now });
  } finally {
    clearTimeout(timeout);
  }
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
  fetchFinnhubMarketStatus,
  fetchFinnhubQuote,
  fetchFinnhubQuotes,
  finnhubHeaders,
  parseFinnhubQuote,
  verifyFinnhubApiKey,
};
