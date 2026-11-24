const YAHOO_CHART_ENDPOINT = "https://query1.finance.yahoo.com/v8/finance/chart";
const YAHOO_MAX_CONCURRENCY = 6;
const { parseRetryAfter } = require("./retry-policy.cjs");

function firstTradingPeriod(value) {
  let period = value;
  while (Array.isArray(period)) period = period[0];
  return period && Number.isFinite(Number(period.start)) && Number.isFinite(Number(period.end))
    ? { start: Number(period.start), end: Number(period.end) }
    : null;
}

// Yahoo sends tradingPeriods as {pre, regular, post} for US listings but as a
// bare nested array of regular periods elsewhere; only the keyed form says
// anything about extended sessions, so the rest fall back to currentTradingPeriod.
function tradingPeriodsOf(meta) {
  const periods = meta?.tradingPeriods;
  if (periods && !Array.isArray(periods) && typeof periods === "object") return periods;
  return meta?.currentTradingPeriod || {};
}

function sessionAt(meta, unixTime) {
  const periods = tradingPeriodsOf(meta);
  const pre = firstTradingPeriod(periods.pre);
  const regular = firstTradingPeriod(periods.regular);
  const post = firstTradingPeriod(periods.post);
  if (pre && unixTime >= pre.start && unixTime < pre.end) return "PRE";
  if (regular && unixTime >= regular.start && unixTime < regular.end) return "REGULAR";
  if (post && unixTime >= post.start && unixTime < post.end) return "POST";
  return meta?.marketState || "CLOSED";
}

function parseYahooQuote(symbol, payload, fetchedAt = new Date(), options = {}) {
  const result = payload?.chart?.result?.[0];
  const meta = result?.meta;
  if (!meta || !Number.isFinite(Number(meta.regularMarketPrice))) {
    throw new Error(`No quote data returned for ${symbol}.`);
  }

  const periods = tradingPeriodsOf(meta);
  const prePeriod = firstTradingPeriod(periods.pre);
  const regularPeriod = firstTradingPeriod(periods.regular);
  const postPeriod = firstTradingPeriod(periods.post);
  const timestamps = Array.isArray(result.timestamp) ? result.timestamp : [];
  const closes = result.indicators?.quote?.[0]?.close || [];
  const volumes = result.indicators?.quote?.[0]?.volume || [];
  const allPoints = timestamps.map((time, index) => ({
    time: Number(time),
    price: Number(closes[index]),
  })).filter((point) => Number.isFinite(point.time) && Number.isFinite(point.price));
  const showExtendedHours = options.showExtendedHours !== false;
  const session = sessionAt(meta, Math.floor(fetchedAt.getTime() / 1000));
  const extendedPrice = showExtendedHours && (session === "PRE" || session === "POST") && allPoints.length
    ? allPoints[allPoints.length - 1].price
    : null;
  const price = Number.isFinite(extendedPrice) ? extendedPrice : Number(meta.regularMarketPrice);
  const previousClose = Number(meta.chartPreviousClose ?? meta.previousClose);
  const change = Number.isFinite(previousClose) ? price - previousClose : null;
  const changePercent = Number.isFinite(previousClose) && previousClose !== 0
    ? (change / previousClose) * 100
    : null;
  const intervalVolume = volumes.reduce((total, value) => (
    Number.isFinite(Number(value)) ? total + Number(value) : total
  ), 0);
  const regularMarketVolume = Number(meta.regularMarketVolume);
  const dayHigh = Number(meta.regularMarketDayHigh);
  const dayLow = Number(meta.regularMarketDayLow);

  return {
    symbol,
    shortName: meta.shortName || meta.longName || symbol,
    price,
    previousClose: Number.isFinite(previousClose) ? previousClose : null,
    change,
    changePercent,
    volume: Number.isFinite(regularMarketVolume) ? regularMarketVolume : intervalVolume || null,
    dayHigh: Number.isFinite(dayHigh) ? dayHigh : allPoints.length ? Math.max(...allPoints.map((point) => point.price)) : null,
    dayLow: Number.isFinite(dayLow) ? dayLow : allPoints.length ? Math.min(...allPoints.map((point) => point.price)) : null,
    currency: meta.currency || "USD",
    exchange: meta.fullExchangeName || meta.exchangeName || "",
    exchangeTimezone: meta.exchangeTimezoneName || meta.timezone || "UTC",
    instrumentType: meta.instrumentType || "EQUITY",
    marketState: meta.marketState || session,
    session,
    preStart: prePeriod?.start || null,
    regularStart: regularPeriod?.start || null,
    regularEnd: regularPeriod?.end || null,
    postEnd: postPeriod?.end || null,
    fetchedAt: fetchedAt.toISOString(),
  };
}

async function fetchQuote(symbol, options = {}) {
  const request = options.fetchImpl || fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 10_000);
  try {
    const includePrePost = options.showExtendedHours !== false ? "true" : "false";
    const url = `${YAHOO_CHART_ENDPOINT}/${encodeURIComponent(symbol)}?interval=1m&range=1d&includePrePost=${includePrePost}`;
    const response = await request(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "WinTicker/0.1 (+desktop taskbar application)",
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      const error = new Error(`Quote request failed with HTTP ${response.status}.`);
      error.status = Number(response.status) || null;
      error.retryAfterMs = parseRetryAfter(response.headers?.get?.("retry-after"), Date.now());
      throw error;
    }
    return parseYahooQuote(symbol, await response.json(), new Date(), options);
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchQuotes(symbols, options = {}) {
  const results = new Array(symbols.length);
  let nextIndex = 0;
  const concurrency = Math.max(1, Math.min(symbols.length || 1, Number(options.concurrency) || YAHOO_MAX_CONCURRENCY));
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (nextIndex < symbols.length) {
      const index = nextIndex++;
      try {
        results[index] = { status: "fulfilled", value: await fetchQuote(symbols[index], options) };
      } catch (reason) {
        results[index] = { status: "rejected", reason };
      }
    }
  }));
  return results.map((result, index) => (
    result.status === "fulfilled"
      ? { ok: true, quote: result.value }
      : {
        ok: false,
        symbol: symbols[index],
        error: result.reason?.message || String(result.reason),
        status: result.reason?.status || null,
        retryAfterMs: Number.isFinite(result.reason?.retryAfterMs) ? result.reason.retryAfterMs : null,
      }
  ));
}

module.exports = {
  YAHOO_CHART_ENDPOINT,
  YAHOO_MAX_CONCURRENCY,
  fetchQuote,
  fetchQuotes,
  parseYahooQuote,
  sessionAt,
};
