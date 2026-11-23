function classifyProviderFailure(provider, result = {}) {
  const status = Number(result.status) || null;
  const originalMessage = String(result.error || "Market data is unavailable.");
  const providerDetail = String(result.detail || originalMessage);
  const alpacaUnsupported = provider === "alpaca" && (
    status === 400
    || status === 404
    || /^No Alpaca quote data returned for /i.test(originalMessage)
  );
  const finnhubUnsupported = provider === "finnhub" && (
    status === 400
    || status === 404
    || /^No Finnhub quote data returned for /i.test(originalMessage)
  );
  const finnhubForbidden = provider === "finnhub" && status === 403;
  const binanceUnsupported = provider === "binance" && (
    status === 400
    || status === 404
    || /^No (?:supported Binance spot pair|Binance quote data) (?:found|returned) for /i.test(originalMessage)
  );

  if (finnhubForbidden) {
    return {
      permanent: true,
      message: "Access denied by Finnhub.",
      detail: providerDetail,
    };
  }

  if (alpacaUnsupported || finnhubUnsupported || binanceUnsupported) {
    const providerName = String(result.providerLabel || (alpacaUnsupported ? "Alpaca IEX" : finnhubUnsupported ? "Finnhub" : "Binance Spot"));
    return {
      permanent: true,
      message: `Not available from ${providerName}.`,
      detail: providerDetail,
    };
  }
  return { permanent: false, message: originalMessage, detail: providerDetail };
}

module.exports = { classifyProviderFailure };
