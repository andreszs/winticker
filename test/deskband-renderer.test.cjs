const test = require("node:test");
const assert = require("node:assert/strict");
const { arrow, fontFor, layoutTicker, renderDeskBandSvg } = require("../lib/deskband-renderer.cjs");

const quote = {
  symbol: "AAPL",
  changePercent: 1.25,
  session: "POST",
  regularStart: 200,
  regularEnd: 400,
  series: [
    { time: 100, price: 100 },
    { time: 250, price: 103 },
    { time: 350, price: 101 },
    { time: 450, price: 105 },
  ],
};

test("uses Matrix Sans Screen by default and supports Matrix Sans Print", () => {
  const screen = fontFor("screen");
  const print = fontFor("print");
  assert.notEqual(screen.tables.name.windows.fullName.en, print.tables.name.windows.fullName.en);
  assert.equal(fontFor("unknown"), screen);
});

test("renders an exact-size transparent Matrix Sans Screen frame", () => {
  const svg = renderDeskBandSvg({ quote, symbol: "AAPL", price: "$105.00", percent: "+1.25%", theme: "dark", width: 335, height: 40 });
  assert.match(svg, /width="335" height="40"/);
  assert.match(svg, /shape-rendering="geometricPrecision"/);
  assert.match(svg, /<path d=/);
  assert.match(svg, /<polygon/);
  assert.match(svg, /#42d986/);
  assert.doesNotMatch(svg, /<rect[^>]+width="335"[^>]+height="40"/);
});

test("changes the physical matrix dots with the selected font", () => {
  const screen = renderDeskBandSvg({ quote, symbol: "AAPL", percent: "+1.25%", matrixFont: "screen" });
  const print = renderDeskBandSvg({ quote, symbol: "AAPL", percent: "+1.25%", matrixFont: "print" });
  assert.match(screen, /<rect x="1" y="1" width="1" height="1"/);
  assert.match(print, /<circle cx="1\.5" cy="1\.5" r="0\.5"/);
  assert.notEqual(screen, print);
});

test("fits the Bloomberg-style one-line ticker into the native surface", () => {
  const font = fontFor("screen");
  const layout = layoutTicker(335, 40, font, "GOOGL", "2.02%");
  assert.equal(layout.pitch, 4);
  assert.ok(layout.fontSize >= 20);
  assert.ok(layout.total <= 335);
});

test("draws distinct up, down and unchanged arrows", () => {
  assert.match(arrow("up", 0, 10, 10, "#0f0"), /points="0,15 5,5 10,15"/);
  assert.match(arrow("down", 0, 10, 10, "#f00"), /points="0,5 5,15 10,5"/);
  assert.match(arrow("neutral", 0, 10, 10, "#aaa"), /points="0,5 6,10 0,15"/);
});

test("shows percentage by default and can switch to current price", () => {
  const percentage = renderDeskBandSvg({ quote, symbol: "AAPL", price: "$105.00", percent: "+1.25%" });
  const price = renderDeskBandSvg({ quote, symbol: "AAPL", price: "$105.00", percent: "+1.25%", showPercentage: false });
  assert.notEqual(percentage, price);
});
