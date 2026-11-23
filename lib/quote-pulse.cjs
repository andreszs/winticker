function quotePriceChanged(previous, updated) {
  const previousPrice = Number(previous?.price);
  const updatedPrice = Number(updated?.price);
  return Boolean(previous)
    && Number.isFinite(previousPrice)
    && Number.isFinite(updatedPrice)
    && previousPrice !== updatedPrice;
}

module.exports = { quotePriceChanged };
