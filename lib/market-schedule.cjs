const DAY_MS = 24 * 60 * 60_000;
const CLOSED_SAFETY_CHECK_MS = 6 * 60 * 60_000;
const CURRENCY_SAFETY_CHECK_MS = 2 * 60 * 60_000;
const SECURITY_TYPES = new Set(["EQUITY", "ETF", "INDEX"]);

function unixMilliseconds(value) {
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : null;
}

function weekdayAt(timestamp, timeZone) {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: timeZone || "UTC", weekday: "short" }).format(new Date(timestamp));
  } catch {
    return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short" }).format(new Date(timestamp));
  }
}

function projectNextSessionStart(quote, now, showExtendedHours) {
  const type = String(quote?.instrumentType || "").toUpperCase();
  const rawStart = showExtendedHours ? quote?.preStart || quote?.regularStart : quote?.regularStart;
  let candidate = unixMilliseconds(rawStart);
  if (!candidate) return null;
  while (candidate <= now) candidate += DAY_MS;
  if (SECURITY_TYPES.has(type)) {
    while (["Sat", "Sun"].includes(weekdayAt(candidate, quote?.exchangeTimezone))) candidate += DAY_MS;
  }
  return candidate;
}

function nextMarketRefreshAt(quote, options = {}) {
  const now = Number(options.now ?? Date.now());
  const refreshMs = Math.max(60_000, Number(options.refreshMinutes || 5) * 60_000);
  const showExtendedHours = options.showExtendedHours !== false;
  if (!quote) return now;

  const type = String(quote.instrumentType || "").toUpperCase();
  if (type === "CRYPTOCURRENCY") return now + refreshMs;

  const session = String(quote.session || quote.marketState || "CLOSED").toUpperCase();
  const active = session === "REGULAR" || (showExtendedHours && (session === "PRE" || session === "POST"));
  if (active) return now + refreshMs;

  const nextSession = projectNextSessionStart(quote, now, showExtendedHours);
  const safetyWindow = type === "CURRENCY" ? CURRENCY_SAFETY_CHECK_MS : CLOSED_SAFETY_CHECK_MS;
  const planned = nextSession ? Math.min(nextSession, now + safetyWindow) : now + safetyWindow;
  return Math.max(now + refreshMs, planned);
}

module.exports = {
  CLOSED_SAFETY_CHECK_MS,
  CURRENCY_SAFETY_CHECK_MS,
  nextMarketRefreshAt,
  projectNextSessionStart,
  weekdayAt,
};
