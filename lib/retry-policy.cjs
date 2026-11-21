const MINUTE_MS = 60_000;
const MAX_BACKOFF_MS = 60 * MINUTE_MS;

function parseRetryAfter(value, now = Date.now()) {
  if (value === null || value === undefined || value === "") return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.round(seconds * 1000);
  const timestamp = Date.parse(String(value));
  if (!Number.isFinite(timestamp)) return null;
  return Math.max(0, timestamp - Number(now));
}

function retryDelayMs({ failureCount = 1, refreshMinutes = 5, retryAfterMs = null } = {}) {
  const failures = Math.max(1, Math.trunc(Number(failureCount) || 1));
  const configuredBase = Math.max(MINUTE_MS, Number(refreshMinutes) * MINUTE_MS || MINUTE_MS);
  const exponential = Math.min(MAX_BACKOFF_MS, configuredBase * (2 ** Math.min(10, failures - 1)));
  const requested = Number.isFinite(Number(retryAfterMs)) ? Math.max(0, Number(retryAfterMs)) : 0;
  return Math.max(exponential, requested);
}

function nextCadenceAt({ now = Date.now(), anchor, intervalMs } = {}) {
  const current = Number(now);
  const origin = Number(anchor);
  const interval = Math.max(1, Number(intervalMs) || 1);
  if (!Number.isFinite(origin)) return current + interval;
  const elapsed = current - origin;
  const steps = Math.max(1, Math.floor(elapsed / interval) + 1);
  return origin + steps * interval;
}

module.exports = {
  MAX_BACKOFF_MS,
  MINUTE_MS,
  nextCadenceAt,
  parseRetryAfter,
  retryDelayMs,
};
