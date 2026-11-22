const FINNHUB_STATUS_TTL_MS = 5 * 60_000;
const STATUS_RETRY_TTL_MS = 60_000;
const ALPACA_PHASE_SAFETY_MS = 5_000;

const ALPACA_PHASE_STATES = Object.freeze({
  pre: "PRE",
  core: "REGULAR",
  post: "POST",
  closed: "CLOSED",
  lunch: "CLOSED",
});

const FINNHUB_SESSION_STATES = Object.freeze({
  "pre-market": "PRE",
  regular: "REGULAR",
  "post-market": "POST",
});

function parseAlpacaMarketClock(payload, options = {}) {
  const now = Number(options.now ?? Date.now());
  const clock = payload?.clocks?.[0];
  if (!clock || typeof clock !== "object") throw new Error("Alpaca did not return a market clock.");
  const phase = String(clock.phase || "").trim().toLowerCase();
  const marketState = ALPACA_PHASE_STATES[phase] || null;
  const phaseUntil = Date.parse(clock.phase_until || "");
  return {
    marketState,
    session: marketState,
    phase: phase || null,
    exchange: clock.market?.mic || clock.market?.acronym || "IEX",
    nextCheckAt: Number.isFinite(phaseUntil) && phaseUntil > now
      ? phaseUntil + ALPACA_PHASE_SAFETY_MS
      : now + FINNHUB_STATUS_TTL_MS,
  };
}

function parseFinnhubMarketStatus(payload, options = {}) {
  const now = Number(options.now ?? Date.now());
  if (!payload || typeof payload !== "object") throw new Error("Finnhub did not return market status.");
  const session = payload.session === null ? null : String(payload.session || "").trim().toLowerCase();
  let marketState = FINNHUB_SESSION_STATES[session] || null;
  if (!marketState && typeof payload.isOpen === "boolean") marketState = payload.isOpen ? "REGULAR" : "CLOSED";
  return {
    marketState,
    session: marketState,
    phase: session,
    exchange: payload.exchange || null,
    nextCheckAt: now + FINNHUB_STATUS_TTL_MS,
  };
}

function failedMarketStatus(options = {}) {
  const now = Number(options.now ?? Date.now());
  return { marketState: null, session: null, phase: null, exchange: null, nextCheckAt: now + STATUS_RETRY_TTL_MS };
}

module.exports = {
  ALPACA_PHASE_SAFETY_MS,
  FINNHUB_STATUS_TTL_MS,
  STATUS_RETRY_TTL_MS,
  failedMarketStatus,
  parseAlpacaMarketClock,
  parseFinnhubMarketStatus,
};
