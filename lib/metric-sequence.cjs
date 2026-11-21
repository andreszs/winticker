function metricKinds(metricSequence, displayMode) {
  if (metricSequence === "price") return ["price"];
  if (metricSequence === "percent-price") {
    return displayMode === "tape" ? ["percent-price"] : ["percent", "price"];
  }
  if (metricSequence === "market-details") return ["percent", "price", "change", "volume", "range", "session"];
  return ["percent"];
}

module.exports = { metricKinds };
