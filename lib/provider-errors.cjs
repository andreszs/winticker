function classifyProviderFailure(provider, result = {}) {
  const status = Number(result.status) || null;
  const originalMessage = String(result.error || "Market data is unavailable.");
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

  if (alpacaUnsupported || finnhubUnsupported) {
    const providerName = alpacaUnsupported ? "Alpaca IEX" : "Finnhub";
    return {
      permanent: true,
      message: `Not supported by ${providerName}${status ? ` (HTTP ${status})` : ""}.`,
      detail: originalMessage,
    };
  }
  return { permanent: false, message: originalMessage, detail: originalMessage };
}

module.exports = { classifyProviderFailure };
