const test = require("node:test");
const assert = require("node:assert/strict");
const { buildTapeStrip, fontFor, layoutTicker, matrixBlockCursor, matrixSessionLamp, matrixTriangle, renderAnimatedDeskBandSvg, renderDeskBandSvg, sessionState } = require("../lib/winticker-renderer.cjs");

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

test("uses Matrix Sans Screen as its only display font", () => {
  const screen = fontFor();
  assert.match(screen.tables.name.windows.fullName.en, /Matrix Sans Screen/);
  assert.equal(fontFor(), screen);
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

test("always renders square physical matrix dots", () => {
  const screen = renderDeskBandSvg({ quote, symbol: "AAPL", percent: "+1.25%" });
  assert.match(screen, /<rect x="1" y="1" width="1" height="1"/);
  assert.doesNotMatch(screen, /<circle/);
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
  const neutral = matrixTriangle("neutral", 1, 20, layout, "#aaa", "screen");
  assert.equal((up.match(/<rect/g) || []).length, 9);
  assert.equal((down.match(/<rect/g) || []).length, 9);
  assert.equal((neutral.match(/<rect/g) || []).length, 9);
  assert.notEqual(up, down);
  assert.doesNotMatch(`${up}${down}${neutral}`, /<polygon|<path/);
});

test("uses a distinct matrix lamp for open, extended and closed sessions", () => {
  const layout = { pitch: 4, activeDot: 3 };
  const palette = { session: "#ffbd5d", neutral: "#a5adb8" };
  const open = matrixSessionLamp("open", 1, 20, layout, palette, "screen");
  const extended = matrixSessionLamp("extended", 1, 20, layout, palette, "screen");
  const closed = matrixSessionLamp("closed", 1, 20, layout, palette, "screen");
  assert.equal((open.match(/<rect/g) || []).length, 5);
  assert.equal((extended.match(/<rect/g) || []).length, 4);
  assert.equal((closed.match(/<rect/g) || []).length, 4);
  assert.match(open, /data-session="open"/);
  assert.match(extended, /data-session="extended"/);
  assert.match(closed, /data-session="closed"/);
  assert.match(open, /#ffbd5d/);
  assert.match(closed, /#a5adb8/);
  assert.match(closed, /opacity="0\.46"/);
});

test("maps Yahoo session names without conflating them with price direction", () => {
  assert.equal(sessionState({ session: "REGULAR", changePercent: -2 }), "open");
  assert.equal(sessionState({ session: "PRE", changePercent: 2 }), "extended");
  assert.equal(sessionState({ marketState: "POST" }), "extended");
  assert.equal(sessionState({ session: "CLOSED" }), "closed");
  assert.equal(sessionState(null), "unknown");
});

test("renders the session lamp before the white symbol in cards and tape", () => {
  const openQuote = { ...quote, session: "REGULAR" };
  const closedQuote = { ...quote, session: "CLOSED" };
  const open = renderDeskBandSvg({ quote: openQuote, symbol: "AAPL", percent: "+1.25%", theme: "dark" });
  const closed = renderDeskBandSvg({ quote: closedQuote, symbol: "AAPL", percent: "+1.25%", theme: "dark" });
  const tape = buildTapeStrip({ items: [{ quote: openQuote, symbol: "AAPL", metric: "1.25%" }] });
  assert.match(open, /data-session="open"/);
  assert.match(open, /#ffbd5d/);
  assert.match(open, /fill="#f4f7fb"/);
  assert.match(closed, /data-session="closed"/);
  assert.match(tape.svg, /data-session="open"/);
});

test("builds one transparent repeating strip for native continuous tape animation", () => {
  const strip = buildTapeStrip({
    height: 40,
    items: [
      { quote, symbol: "AAPL", metric: "1.25%" },
      { quote: { ...quote, changePercent: -2 }, symbol: "MSFT", metric: "2.00%" },
    ],
  });
  assert.equal(strip.height, 40);
  assert.equal(strip.pitch, 4);
  assert.equal(strip.width % strip.pitch, 0);
  assert.match(strip.svg, new RegExp(`width="${strip.width}" height="40"`));
  assert.doesNotMatch(strip.svg, /fill="#8e9aa8" opacity="0\.16"/);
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

test("positions an incoming quote at its final layout before the transition ends", () => {
  const incoming = {
    quote: { ...quote, symbol: "GOOGL", changePercent: -2.35 },
    symbol: "GOOGL",
    metric: "12.35%",
  };
  const transitionEnd = renderAnimatedDeskBandSvg({
    current: { quote, symbol: "A", metric: "1.2%" },
    next: incoming,
    transition: "vertical",
    progress: 1,
    width: 335,
    height: 40,
  });
  const settled = renderAnimatedDeskBandSvg({
    current: incoming,
    next: incoming,
    transition: "vertical",
    progress: 0,
    width: 335,
    height: 40,
  });
  assert.equal(transitionEnd, settled);
});

test("moves only the metric during a vertical transition within the same symbol", () => {
  const items = [
    { quote, symbol: "AAPL", metric: "1.25%" },
    { quote, symbol: "AAPL", metric: "$105.00" },
  ];
  const svg = renderAnimatedDeskBandSvg({
    items,
    current: items[0],
    next: items[1],
    transition: "vertical",
    progress: 0.5,
    graphMode: "fixed",
    width: 335,
    height: 40,
  });
  const transition = svg.match(/<g id="metricTransition"[\s\S]*?<\/g><\/g>/)?.[0] || "";
  assert.match(transition, /translate\(0 -20\)/);
  assert.match(transition, /translate\(0 20\)/);
  assert.doesNotMatch(transition, /<rect|#7192ad/);
  assert.match(svg.slice(0, svg.indexOf('id="metricTransition"')), /#42d986/);
});

test("keeps the full-card vertical transition when the symbol changes", () => {
  const svg = renderAnimatedDeskBandSvg({
    current: { quote, symbol: "AAPL", metric: "1.25%" },
    next: { quote: { ...quote, symbol: "MSFT" }, symbol: "MSFT", metric: "2.00%" },
    transition: "vertical",
    progress: 0.5,
    graphMode: "fixed",
  });
  assert.doesNotMatch(svg, /id="metricTransition"/);
  const outgoing = svg.match(/<g transform="translate\(0 -20\)">([\s\S]*?)<\/g><g transform=/)?.[1] || "";
  assert.match(outgoing, /<rect/);
});

test("moves each mini graph with its complete rotating quote card", () => {
  const nextQuote = {
    ...quote,
    symbol: "MSFT",
    changePercent: -2,
    series: quote.series.map((point) => ({ ...point, price: 210 - point.price })),
  };
  const svg = renderAnimatedDeskBandSvg({
    current: { quote, symbol: "AAPL", metric: "1.25%" },
    next: { quote: nextQuote, symbol: "MSFT", metric: "2.00%" },
    transition: "vertical",
    transitionScope: "quote",
    graphMode: "fixed",
    progress: 0.5,
    width: 335,
    height: 40,
  });
  const outgoing = svg.match(/<g transform="translate\(0 -20\)">([\s\S]*?)<\/g><g transform=/)?.[1] || "";
  const incoming = svg.match(/<g transform="translate\(0 20\)">([\s\S]*?)<\/g><\/g>/)?.[1] || "";
  assert.match(outgoing, /#42d986/);
  assert.match(incoming, /#ff5f72/);
  assert.match(outgoing, /x="1"/);
  assert.match(incoming, /x="1"/);
});

test("draws a solid DOS-style matrix cursor at the column wipe boundary", () => {
  const layout = { pitch: 4, activeDot: 3 };
  const cursor = matrixBlockCursor(81, 20, layout, "#fff");
  assert.match(cursor, /^<g id="wipeCursor">/);
  assert.equal((cursor.match(/<rect/g) || []).length, 35);
  assert.doesNotMatch(cursor, /<circle|<polygon|<path/);

  const wipe = renderAnimatedDeskBandSvg({
    current: { quote, symbol: "AAPL", metric: "1.25%" },
    next: { quote: { ...quote, changePercent: -2 }, symbol: "MSFT", metric: "2.00%" },
    transition: "wipe",
    progress: 0.5,
    graphMode: "fixed",
  });
  assert.match(wipe, /<g id="wipeCursor">/);
  assert.ok(wipe.indexOf('id="wipeCursor"') > wipe.indexOf('clip-path="url(#newWipe)"'));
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
