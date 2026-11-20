const test = require("node:test");
const assert = require("node:assert/strict");
const { chartGeometry, renderDeskBandSvg } = require("../lib/deskband-renderer.cjs");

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

test("renders the real intraday series in an external DeskBand frame", () => {
  const svg = renderDeskBandSvg({ quote, symbol: "AAPL", price: "$105.00", percent: "+1.25%", theme: "dark" });
  assert.match(svg, /<polyline points=/);
  assert.match(svg, />AAPL<\/text>/);
  assert.match(svg, /AH<\/text>/);
  assert.match(svg, /#0c1019/);
  assert.match(svg, /font-size="27"[^>]*>AAPL<\/text>/);
  assert.match(svg, /font-size="23"[^>]*>\$105\.00/);
  assert.doesNotMatch(svg, />TickerPin<\/text>/);
});

test("can omit extended-hours shading and display the optional title", () => {
  const svg = renderDeskBandSvg({ quote, symbol: "AAPL", showTitle: true, showExtendedHours: false, theme: "light" });
  assert.match(svg, />TickerPin<\/text>/);
  assert.doesNotMatch(svg, /#d1d6e0/);
  assert.doesNotMatch(svg, /AH<\/text>/);
});

test("maps the first and last samples to the chart edges", () => {
  const box = { x: 12, y: 10, width: 164, height: 60 };
  const geometry = chartGeometry(quote.series, box);
  assert.equal(geometry.x(100), 12);
  assert.equal(geometry.x(450), 176);
  assert.match(geometry.points, /^12\.0,/);
});
