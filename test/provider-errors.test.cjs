const test = require("node:test");
const assert = require("node:assert/strict");
const { classifyProviderFailure } = require("../lib/provider-errors.cjs");

test("treats unsupported Alpaca instruments as permanent failures", () => {
  const badRequest = classifyProviderFailure("alpaca", { status: 400, error: "Bad Request", providerLabel: "Alpaca IEX" });
  const absent = classifyProviderFailure("alpaca", { status: 200, error: "No Alpaca quote data returned for 7203.T.", providerLabel: "Alpaca IEX" });
  assert.equal(badRequest.permanent, true);
  assert.equal(badRequest.message, "Not available from Alpaca IEX.");
  assert.equal(absent.permanent, true);
  assert.equal(absent.message, "Not available from Alpaca IEX.");
});

test("keeps transient and authentication failures retryable", () => {
  assert.equal(classifyProviderFailure("alpaca", { status: 429, error: "Rate limited" }).permanent, false);
  assert.equal(classifyProviderFailure("alpaca", { status: 500, error: "Server error" }).permanent, false);
  assert.equal(classifyProviderFailure("yahoo", { status: 400, error: "Bad Request" }).permanent, false);
});

test("treats empty Finnhub quotes as unsupported without retrying", () => {
  const result = classifyProviderFailure("finnhub", { error: "No Finnhub quote data returned for 0700.HK." });
  assert.equal(result.permanent, true);
  assert.equal(result.message, "Not available from Finnhub.");
});

test("treats Finnhub 403 plan denials as permanent and preserves their detail", () => {
  const result = classifyProviderFailure("finnhub", {
    status: 403,
    error: "Finnhub quote request failed with HTTP 403.",
    detail: "You don't have access to this resource.",
  });
  assert.equal(result.permanent, true);
  assert.equal(result.message, "Access denied by Finnhub.");
  assert.equal(result.detail, "You don't have access to this resource.");
});
