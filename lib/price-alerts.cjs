const ALERT_TYPES = new Set(["price-above", "price-below", "percent-above", "percent-below"]);
const ALERT_STATUSES = new Set(["armed", "triggered", "resolved", "acknowledged", "disabled"]);
const ALERT_ID_PATTERN = /^[a-zA-Z0-9-]{8,80}$/;

function finiteNumber(value) {
  const number = typeof value === "string" ? Number(value.replace(",", ".")) : Number(value);
  return Number.isFinite(number) ? number : null;
}

function normalizeAlert(input = {}) {
  const id = String(input.id || "").trim();
  const symbol = String(input.symbol || "").trim().toUpperCase();
  const type = ALERT_TYPES.has(input.type) ? input.type : null;
  const threshold = finiteNumber(input.threshold);
  const status = ALERT_STATUSES.has(input.status) ? input.status : "armed";
  if (!ALERT_ID_PATTERN.test(id) || !symbol || !type || threshold === null || threshold <= 0) return null;
  return {
    id,
    symbol,
    type,
    threshold,
    status,
    createdAt: input.createdAt || new Date().toISOString(),
    updatedAt: input.updatedAt || input.createdAt || new Date().toISOString(),
    triggeredAt: input.triggeredAt || null,
    resolvedAt: input.resolvedAt || null,
    acknowledgedAt: input.acknowledgedAt || null,
  };
}

function normalizeAlerts(input) {
  const raw = Array.isArray(input) ? input : input?.alerts;
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw.map(normalizeAlert).filter((alert) => {
    if (!alert || seen.has(alert.id)) return false;
    seen.add(alert.id);
    return true;
  });
}

function conditionMet(alert, quote) {
  if (!alert || !quote) return false;
  const price = finiteNumber(quote.price);
  const percent = finiteNumber(quote.changePercent);
  if (alert.type === "price-above") return price !== null && price >= alert.threshold;
  if (alert.type === "price-below") return price !== null && price <= alert.threshold;
  if (alert.type === "percent-above") return percent !== null && percent >= alert.threshold;
  if (alert.type === "percent-below") return percent !== null && percent <= -alert.threshold;
  return false;
}

function evaluateAlerts(alerts, quote, now = new Date()) {
  const iso = now instanceof Date ? now.toISOString() : new Date(now).toISOString();
  const events = [];
  const next = alerts.map((alert) => {
    if (alert.symbol !== quote?.symbol) return alert;
    const met = conditionMet(alert, quote);
    if (alert.status === "armed" && met) {
      const changed = { ...alert, status: "triggered", triggeredAt: iso, resolvedAt: null, acknowledgedAt: null, updatedAt: iso };
      events.push({ type: "triggered", alert: changed });
      return changed;
    }
    if (alert.status === "triggered" && !met) {
      const changed = { ...alert, status: "resolved", resolvedAt: iso, updatedAt: iso };
      events.push({ type: "resolved", alert: changed });
      return changed;
    }
    return alert;
  });
  return { alerts: next, events };
}

function updateAlertStatus(alerts, id, status, now = new Date()) {
  if (!ALERT_STATUSES.has(status)) return { alerts, alert: null };
  const iso = now instanceof Date ? now.toISOString() : new Date(now).toISOString();
  let updated = null;
  const next = alerts.map((alert) => {
    if (alert.id !== id) return alert;
    updated = {
      ...alert,
      status,
      updatedAt: iso,
      triggeredAt: status === "armed" ? null : alert.triggeredAt,
      resolvedAt: status === "armed" ? null : alert.resolvedAt,
      acknowledgedAt: status === "acknowledged" ? iso : status === "armed" ? null : alert.acknowledgedAt,
    };
    return updated;
  });
  return { alerts: next, alert: updated };
}

function alertCurrentValue(alert, quote) {
  return alert?.type?.startsWith("percent") ? finiteNumber(quote?.changePercent) : finiteNumber(quote?.price);
}

function alertDescription(alert, quote = null) {
  if (!alert) return "Price alert";
  const value = alert.threshold.toLocaleString("en-US", { maximumFractionDigits: 4 });
  if (alert.type === "price-above") return `Price at or above ${value}`;
  if (alert.type === "price-below") return `Price at or below ${value}`;
  if (alert.type === "percent-above") return `Daily gain at or above +${value}%`;
  return `Daily loss at or below -${value}%`;
}

module.exports = {
  ALERT_ID_PATTERN,
  ALERT_TYPES,
  alertCurrentValue,
  alertDescription,
  conditionMet,
  evaluateAlerts,
  normalizeAlert,
  normalizeAlerts,
  updateAlertStatus,
};
