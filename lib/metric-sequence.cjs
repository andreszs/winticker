function metricGroups(metricSequence, displayMode) {
  let kinds;
  if (metricSequence === "price") kinds = ["price"];
  else if (metricSequence === "percent-price") kinds = ["percent", "price"];
  else if (metricSequence === "market-details") kinds = ["percent", "price", "change", "volume"];
  else kinds = ["percent"];
  return displayMode === "tape" ? [kinds] : kinds.map((kind) => [kind]);
}

module.exports = { metricGroups };
