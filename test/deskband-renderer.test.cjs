const test = require("node:test");
const assert = require("node:assert/strict");
const { layoutMatrix, normalizeMatrixText, renderDeskBandSvg } = require("../lib/deskband-renderer.cjs");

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

test("renders an exact-size transparent dot-matrix frame", () => {
  const svg = renderDeskBandSvg({ quote, symbol: "AAPL", price: "$105.00", theme: "dark", width: 289, height: 28 });
  assert.match(svg, /width="289" height="28"/);
  assert.match(svg, /shape-rendering="crispEdges"/);
  assert.match(svg, /#55e6a5/);
  assert.match(svg, /#7192ad/);
  assert.doesNotMatch(svg, /<text|<polyline/);
  assert.doesNotMatch(svg, /<rect[^>]+width="289"[^>]+height="28"/);
});

test("uses one matrix for the background, graph and 5x7 glyphs", () => {
  const layout = layoutMatrix(289, 28, "GOOGL $269.88".length);
  assert.equal(layout.pitch, 3);
  assert.equal(layout.activeDot, 2);
  assert.equal(layout.textY, 4);
  assert.equal((layout.textX - 1) % layout.pitch, 0);
});

test("uses the full height of a 40-pixel taskbar without scaling", () => {
  const layout = layoutMatrix(335, 40, "GOOGL $269.88".length);
  assert.equal(layout.pitch, 4);
  assert.equal(layout.activeDot, 3);
  assert.equal(layout.capacity, 13);
});

test("condenses long one-line quotes without fractional coordinates", () => {
  const layout = layoutMatrix(289, 28, 24);
  assert.equal(layout.pitch, 2);
  assert.ok(layout.capacity >= 24);
  assert.equal((layout.textX - 1) % layout.pitch, 0);
});

test("can omit extended-hours matrix shading and add the compact title", () => {
  const withoutExtended = renderDeskBandSvg({ quote, symbol: "AAPL", price: "$105.00", showExtendedHours: false, theme: "light" });
  const withTitle = renderDeskBandSvg({ quote, symbol: "AAPL", price: "$105.00", showTitle: true, showExtendedHours: false, theme: "light" });
  assert.doesNotMatch(withoutExtended, /#587590/);
  assert.notEqual(withTitle, withoutExtended);
  assert.equal(normalizeMatrixText("Brk-b — $1,25"), "BRK-B - $1,25");
});
