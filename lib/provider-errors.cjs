function classifyProviderFailure(provider, result = {}) {
  const status = Number(result.status) || null;
  const originalMessage = String(result.error || "Market data is unavailable.");
  const alpacaUnsupported = provider === "alpaca" && (
    status === 400
    || status === 404
    || /^No Alpaca quote data returned for /i.test(originalMessage)
  );

  if (alpacaUnsupported) {
    return {
      permanent: true,
      message: `Not supported by Alpaca IEX${status ? ` (HTTP ${status})` : ""}.`,
      detail: originalMessage,
    };
  }
  return { permanent: false, message: originalMessage, detail: originalMessage };
}

module.exports = { classifyProviderFailure };
