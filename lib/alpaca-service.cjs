const { parseRetryAfter } = require("./retry-policy.cjs");
const { parseAlpacaMarketClock } = require("./provider-market-status.cjs");

const ALPACA_DATA_ENDPOINT = "https://data.alpaca.markets";
const ALPACA_TRADING_ENDPOINT = "https://paper-api.alpaca.markets";
const ALPACA_STREAM_ENDPOINT = "wss://stream.data.alpaca.markets/v2/iex";

function finiteNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function alpacaHeaders(credentials) {
  return {
    Accept: "application/json",
    "APCA-API-KEY-ID": credentials?.keyId || "",
    "APCA-API-SECRET-KEY": credentials?.secretKey || "",
    "User-Agent": "WinTicker/0.1 (+desktop taskbar application)",
  };
}

function requestError(response, prefix = "Alpaca request failed") {
  const error = new Error(`${prefix} with HTTP ${response.status}.`);
  error.status = Number(response.status) || null;
  error.retryAfterMs = parseRetryAfter(response.headers?.get?.("retry-after"), Date.now());
  return error;
}

function parseAlpacaSnapshot(symbol, snapshot, fetchedAt = new Date()) {
  const latestTrade = snapshot?.latestTrade || snapshot?.latest_trade || null;
  const minuteBar = snapshot?.minuteBar || snapshot?.minute_bar || null;
  const dailyBar = snapshot?.dailyBar || snapshot?.daily_bar || null;
  const previousBar = snapshot?.prevDailyBar || snapshot?.prev_daily_bar || null;
  const price = finiteNumber(latestTrade?.p ?? minuteBar?.c ?? dailyBar?.c);
  if (price === null) throw new Error(`No Alpaca quote data returned for ${symbol}.`);

  const previousClose = finiteNumber(previousBar?.c);
  const change = previousClose === null ? null : price - previousClose;
  const changePercent = previousClose && change !== null ? (change / previousClose) * 100 : null;

  return {
    symbol,
    shortName: symbol,
    price,
    previousClose,
    change,
    changePercent,
    volume: finiteNumber(dailyBar?.v),
    dayHigh: finiteNumber(dailyBar?.h),
    dayLow: finiteNumber(dailyBar?.l),
    currency: "USD",
    exchange: "IEX",
    exchangeTimezone: "America/New_York",
    instrumentType: "EQUITY",
    // The snapshot itself has no session. The main process attaches the phase
    // reported by Alpaca's market clock without calculating exchange hours.
    marketState: "UNKNOWN",
    session: "UNKNOWN",
    fetchedAt: fetchedAt.toISOString(),
    source: "alpaca",
  };
}

async function fetchAlpacaSnapshots(symbols, credentials, options = {}) {
  const normalized = [...new Set((symbols || []).map((symbol) => String(symbol || "").trim().toUpperCase()).filter(Boolean))];
  if (!normalized.length) return [];
  if (!credentials?.keyId || !credentials?.secretKey) throw new Error("Alpaca credentials are not configured.");

  const request = options.fetchImpl || fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 10_000);
  try {
    const parameters = new URLSearchParams({ symbols: normalized.join(","), feed: "iex" });
    const response = await request(`${ALPACA_DATA_ENDPOINT}/v2/stocks/snapshots?${parameters}`, {
      headers: alpacaHeaders(credentials),
      signal: controller.signal,
    });
    if (!response.ok) {
      const error = requestError(response, "Alpaca snapshot request failed");
      // A single unsupported international ticker can make Alpaca reject a
      // batch. Isolate only that batch on HTTP 400 so valid US symbols keep
      // updating without spending one request per symbol during normal use.
      if (response.status === 400 && normalized.length > 1) {
        return Promise.all(normalized.map(async (symbol) => {
          try {
            const [result] = await fetchAlpacaSnapshots([symbol], credentials, options);
            return result;
          } catch (isolatedError) {
            return {
              ok: false,
              symbol,
              error: isolatedError.message || String(isolatedError),
              status: isolatedError.status || null,
              retryAfterMs: isolatedError.retryAfterMs || null,
            };
          }
        }));
      }
      throw error;
    }
    const payload = await response.json();
    const snapshots = payload?.snapshots || payload || {};
    const fetchedAt = new Date();
    return normalized.map((symbol) => {
      try {
        return { ok: true, quote: parseAlpacaSnapshot(symbol, snapshots[symbol], fetchedAt) };
      } catch (error) {
        return { ok: false, symbol, error: error.message || String(error), status: null, retryAfterMs: null };
      }
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function verifyAlpacaCredentials(credentials, options = {}) {
  const [result] = await fetchAlpacaSnapshots(["AAPL"], credentials, options);
  if (!result?.ok) throw new Error(result?.error || "Alpaca did not return a test quote.");
  return { ok: true, feed: "iex", symbol: result.quote.symbol };
}

async function fetchAlpacaMarketClock(credentials, options = {}) {
  if (!credentials?.keyId || !credentials?.secretKey) throw new Error("Alpaca credentials are not configured.");
  const request = options.fetchImpl || fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 10_000);
  try {
    const endpoint = String(options.endpoint || ALPACA_TRADING_ENDPOINT).replace(/\/+$/, "");
    const response = await request(`${endpoint}/v3/clock?markets=IEX`, {
      headers: alpacaHeaders(credentials),
      signal: controller.signal,
    });
    if (!response.ok) throw requestError(response, "Alpaca market clock request failed");
    return parseAlpacaMarketClock(await response.json(), { now: options.now });
  } finally {
    clearTimeout(timeout);
  }
}

function applyAlpacaStreamEvent(quote, event, receivedAt = new Date()) {
  if (!quote || !event) return null;
  const type = String(event.T || event.t || "").toLowerCase();
  const streamPrice = type === "t" ? finiteNumber(event.p) : type === "b" ? finiteNumber(event.c) : null;
  if (streamPrice === null) return null;
  const previousClose = finiteNumber(quote.previousClose);
  const change = previousClose === null ? null : streamPrice - previousClose;
  return {
    ...quote,
    price: streamPrice,
    change,
    changePercent: previousClose && change !== null ? (change / previousClose) * 100 : null,
    volume: type === "b" ? finiteNumber(event.v) ?? quote.volume : quote.volume,
    dayHigh: type === "b" ? Math.max(finiteNumber(event.h) ?? streamPrice, finiteNumber(quote.dayHigh) ?? streamPrice) : quote.dayHigh,
    dayLow: type === "b" ? Math.min(finiteNumber(event.l) ?? streamPrice, finiteNumber(quote.dayLow) ?? streamPrice) : quote.dayLow,
    fetchedAt: receivedAt.toISOString(),
    source: "alpaca",
  };
}

module.exports = {
  ALPACA_DATA_ENDPOINT,
  ALPACA_STREAM_ENDPOINT,
  ALPACA_TRADING_ENDPOINT,
  alpacaHeaders,
  applyAlpacaStreamEvent,
  fetchAlpacaSnapshots,
  fetchAlpacaMarketClock,
  parseAlpacaSnapshot,
  verifyAlpacaCredentials,
};
