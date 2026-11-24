// Values a quote can show, in the fixed order they are displayed.
const METRIC_KINDS = Object.freeze(["percent", "price", "change", "volume"]);
const MIN_METRICS = 1;
const MAX_METRICS = 3;
const DEFAULT_METRICS = Object.freeze(["percent"]);

// Presets used by the former single "metric sequence" selector.
const LEGACY_METRIC_SEQUENCES = Object.freeze({
  percent: ["percent"],
  price: ["price"],
  "percent-price": ["percent", "price"],
  "market-details": ["percent", "price", "change"],
});

/** Returns 1–3 known metric kinds in display order, or the fallback when none are valid. */
function normalizeMetrics(value, fallback = DEFAULT_METRICS) {
  const requested = new Set(Array.isArray(value) ? value.map((kind) => String(kind)) : []);
  const metrics = METRIC_KINDS.filter((kind) => requested.has(kind)).slice(0, MAX_METRICS);
  return metrics.length >= MIN_METRICS ? metrics : [...fallback];
}

function metricsFromLegacySequence(sequence) {
  return Object.hasOwn(LEGACY_METRIC_SEQUENCES, sequence) ? [...LEGACY_METRIC_SEQUENCES[sequence]] : null;
}

function metricGroups(metrics, displayMode) {
  const kinds = normalizeMetrics(Array.isArray(metrics) ? metrics : metricsFromLegacySequence(metrics));
  return displayMode === "tape" ? [kinds] : kinds.map((kind) => [kind]);
}

module.exports = {
  DEFAULT_METRICS,
  MAX_METRICS,
  METRIC_KINDS,
  MIN_METRICS,
  metricGroups,
  metricsFromLegacySequence,
  normalizeMetrics,
};
