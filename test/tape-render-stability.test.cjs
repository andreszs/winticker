const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const main = fs.readFileSync(path.join(__dirname, "..", "electron", "main.cjs"), "utf8");

test("alert animation cannot invalidate an ordinary continuous-tape strip", () => {
  assert.match(main, /alertPhase: alertActive \? Math\.floor\(Date\.now\(\) \/ 650\) % 2 : 0/);
  assert.match(main, /tapeOffsetCells: _ignoredOffset, alertPhase: _ignoredAlertPhase, \.\.\.visualState/);
});

const { buildTapeStripPixels } = require("../lib/winticker-renderer.cjs");

function firstColumnOf(strip, fromX) {
  for (let x = fromX; x < strip.width; x += 1) {
    for (let y = 0; y < strip.height; y += 1) {
      if (strip.rgba[(y * strip.width + x) * 4 + 3] === 255) return x;
    }
  }
  return -1;
}

const tapeQuote = (symbol, changePercent) => ({ symbol, changePercent, marketState: "REGULAR", instrumentType: "EQUITY" });

test("tape values use tabular digits so same-length prices keep their width", () => {
  const strip = (metric) => buildTapeStripPixels({ width: 289, height: 28, items: [{ quote: tapeQuote("BTC-USD", 1), symbol: "BTC-USD", metric }] });
  assert.equal(strip("$98,120.55").width, strip("$98,119.55").width);
  assert.equal(strip("$11,111.11").width, strip("$88,888.88").width);
});

test("later tape quotes never shift while an earlier value changes width", () => {
  const prices = ["$98,120.55", "$98,119.9", "$99,999.99", "$100,000.01", "$99,998.5", "$98,111.11"];
  let slotWidths = {};
  let anchor = null;
  for (const price of prices) {
    const strip = buildTapeStripPixels({
      width: 289, height: 28, slotWidths,
      items: [
        { quote: tapeQuote("BTC-USD", 1), symbol: "BTC-USD", metric: price },
        { quote: tapeQuote("AAPL", -1), symbol: "AAPL", metric: "0.98%" },
      ],
    });
    slotWidths = { ...slotWidths, ...strip.slotWidths };
    const aaplStart = strip.width - strip.slotWidths.AAPL;
    const aaplFirstDot = firstColumnOf(strip, aaplStart);
    // Only the first growth past the reserved slot may move AAPL, and only forwards.
    if (anchor !== null && price !== "$100,000.01") assert.equal(aaplStart, anchor, `AAPL moved for ${price}`);
    if (anchor !== null) assert.ok(aaplStart >= anchor);
    anchor = aaplStart;
    assert.ok(aaplFirstDot >= aaplStart);
  }
});

test("main process keeps grow-only tape slots per tape layout", () => {
  assert.match(main, /function reservedTapeSlots\(job\)/);
  assert.match(main, /buildTapeStripPng\(\{ \.\.\.job, slotWidths \}\)/);
  assert.match(main, /Object\.assign\(slotWidths, strip\.slotWidths\)/);
});
