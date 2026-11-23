const test = require("node:test");
const assert = require("node:assert/strict");
const {
  applyBinanceStreamEvent,
  fetchBinanceQuotes,
  resolveBinanceSymbols,
} = require("../lib/binance-service.cjs");

const exchangeInfo = {
  symbols: [
    { symbol: "BTCUSD", status: "TRADING", isSpotTradingAllowed: true },
    { symbol: "BTCUSDT", status: "TRADING", isSpotTradingAllowed: true },
    { symbol: "ETHUSDT", status: "TRADING", isSpotTradingAllowed: true },
  ],
};

test("prefers Binance's liquid USDT market for USD crypto symbols", () => {
  const resolved = resolveBinanceSymbols(["BTC-USD", "ETH-USD"], exchangeInfo);
  assert.equal(resolved.get("BTC-USD"), "BTCUSDT");
  assert.equal(resolved.get("ETH-USD"), "ETHUSDT");
});

test("loads Binance spot tickers in one public REST request", async () => {
  let requestedUrl = "";
  const results = await fetchBinanceQuotes(["BTC-USD", "ETH-USD"], {
    exchangeInfo,
    metadata: { "BTC-USD": { name: "Bitcoin USD" }, "ETH-USD": { name: "Ethereum USD" } },
    fetchImpl: async (url) => {
      requestedUrl = String(url);
      return {
        ok: true,
        json: async () => [
          { symbol: "BTCUSDT", lastPrice: "60000", prevClosePrice: "59000", priceChange: "1000", priceChangePercent: "1.694", highPrice: "61000", lowPrice: "58000", volume: "123", closeTime: 1_795_000_000_000 },
          { symbol: "ETHUSDT", lastPrice: "1700", prevClosePrice: "1650", priceChange: "50", priceChangePercent: "3.03", highPrice: "1720", lowPrice: "1640", volume: "456", closeTime: 1_795_000_000_000 },
        ],
      };
    },
  });
  assert.match(requestedUrl, /data-api\.binance\.vision\/api\/v3\/ticker\/24hr/);
  assert.equal(results.every((result) => result.ok), true);
  assert.equal(results[0].quote.currency, "USDT");
  assert.equal(results[1].quote.currency, "USDT");
  assert.match(results[1].quote.exchange, /ETH\/USDT/);
});

test("applies real-time Binance trades and one-second ticker statistics", () => {
  const quote = {
    symbol: "BTC-USD", providerSymbol: "BTCUSDT", shortName: "Bitcoin USD", price: 60000,
    previousClose: 59000, change: 1000, changePercent: 1.694, currency: "USDT",
    instrumentType: "CRYPTOCURRENCY", source: "binance",
  };
  const trade = applyBinanceStreamEvent(quote, { e: "trade", p: "60500", T: 1_795_000_000_000 });
  assert.equal(trade.price, 60500);
  const ticker = applyBinanceStreamEvent(quote, { e: "24hrTicker", s: "BTCUSDT", c: "61000", x: "59000", p: "2000", P: "3.39", h: "61500", l: "58000", v: "200", C: 1_795_000_001_000 });
  assert.equal(ticker.price, 61000);
  assert.equal(ticker.changePercent, 3.39);
  assert.equal(ticker.dayHigh, 61500);
});
