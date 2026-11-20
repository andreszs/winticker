const test = require("node:test");
const assert = require("node:assert/strict");
const { fontFor, layoutTicker, matrixTriangle, renderAnimatedDeskBandSvg, renderDeskBandSvg } = require("../lib/winticker-renderer.cjs");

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
  assert.doesNotMatch(svg, /<polygon/);
  assert.match(svg, /#42d986/);
  assert.doesNotMatch(svg, /<rect[^>]+fill="#[0-9a-f]+"[^>]+width="335"[^>]+height="40"/i);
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

test("draws classic filled triangles from physical matrix dots", () => {
  const layout = { pitch: 4, activeDot: 3 };
  const up = matrixTriangle("up", 1, 20, layout, "#0f0", "screen");
  const down = matrixTriangle("down", 1, 20, layout, "#f00", "screen");
  const neutral = matrixTriangle("neutral", 1, 20, layout, "#aaa", "print");
  assert.equal((up.match(/<rect/g) || []).length, 9);
  assert.equal((down.match(/<rect/g) || []).length, 9);
  assert.equal((neutral.match(/<circle/g) || []).length, 9);
  assert.notEqual(up, down);
  assert.doesNotMatch(`${up}${down}${neutral}`, /<polygon|<path/);
});

test("shows percentage by default and can switch to current price", () => {
  const percentage = renderDeskBandSvg({ quote, symbol: "AAPL", price: "$105.00", percent: "+1.25%" });
  const price = renderDeskBandSvg({ quote, symbol: "AAPL", price: "$105.00", percent: "+1.25%", showPercentage: false });
  assert.notEqual(percentage, price);
});

test("moves vertical transitions only by complete matrix rows", () => {
  const svg = renderAnimatedDeskBandSvg({
    current: { quote, symbol: "AAPL", metric: "1.25%" },
    next: { quote: { ...quote, symbol: "MSFT", changePercent: -2 }, symbol: "MSFT", metric: "2.00%" },
    transition: "vertical", progress: 0.5, width: 335, height: 40,
  });
  assert.match(svg, /translate\(0 -20\)/);
  assert.match(svg, /translate\(0 20\)/);
  assert.doesNotMatch(svg, /translate\([^)]*\.[0-9]/);
});

test("supports column wipe, cell dissolve and continuous tape without moving the background", () => {
  const items = [
    { quote, symbol: "AAPL", metric: "1.25%" },
    { quote: { ...quote, symbol: "MSFT", changePercent: -2 }, symbol: "MSFT", metric: "$420.10" },
  ];
  const wipe = renderAnimatedDeskBandSvg({ current: items[0], next: items[1], transition: "wipe", progress: 0.5 });
  const dissolve = renderAnimatedDeskBandSvg({ current: items[0], next: items[1], transition: "dissolve", progress: 0.5 });
  const tape = renderAnimatedDeskBandSvg({ mode: "tape", items, tapeOffsetCells: 3, separator: "diamond" });
  assert.match(wipe, /id="newWipe"/);
  assert.match(dissolve, /id="newDots"/);
  assert.match(tape, /clip-path="url\(#textClip\)"/);
  assert.match(tape, /<clipPath id="textClip"><rect x="1"/);
  for (const svg of [wipe, dissolve, tape]) assert.match(svg, /<rect x="1" y="1" width="1" height="1"/);
});

test("continuous tape never renders a chart even when one is requested", () => {
  const tape = renderAnimatedDeskBandSvg({
    mode: "tape",
    graphMode: "animated",
    items: [{ quote, symbol: "AAPL", metric: "1.25%" }],
    tapeOffsetCells: 2,
  });
  assert.match(tape, /<clipPath id="textClip"><rect x="1"/);
  assert.doesNotMatch(tape, /#7192ad/);
});

test("uses discrete brightness levels", () => {
  const dim = renderAnimatedDeskBandSvg({ current: { quote, symbol: "AAPL", metric: "1.25%" }, brightness: "dim" });
  const bright = renderAnimatedDeskBandSvg({ current: { quote, symbol: "AAPL", metric: "1.25%" }, brightness: "bright" });
  assert.match(dim, /opacity="0.08"/);
  assert.match(bright, /opacity="0.25"/);
});
