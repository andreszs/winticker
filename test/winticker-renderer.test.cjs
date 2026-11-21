const test = require("node:test");
const assert = require("node:assert/strict");
const sharp = require("sharp");
const { buildTapeStrip, fontFor, isAlwaysOpenInstrument, layoutTicker, marketStatusState, matrixBlockCursor, matrixMarketStatus, matrixTriangle, quoteWithMarketStatePreview, renderAnimatedDeskBandSvg, renderDeskBandSvg } = require("../lib/winticker-renderer.cjs");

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
  assert.doesNotMatch(svg, /<path d=/);
  assert.match(svg, /<rect[^>]+width="1" height="1"[^>]+fill="#42d986"/);
  assert.doesNotMatch(svg, /<polygon/);
  assert.match(svg, /#42d986/);
  assert.doesNotMatch(svg, /<rect[^>]+fill="#[0-9a-f]+"[^>]+width="335"[^>]+height="40"/i);
});

test("adds an eight-neighbor color halo without softening active dots or the background", async () => {
  const regularSvg = renderDeskBandSvg({
    quote: { ...quote, marketState: "REGULAR", instrumentType: "EQUITY" },
    symbol: "NVDA", price: "$125.53", showPercentage: false, width: 289, height: 28,
  });
  assert.match(regularSvg, /<feConvolveMatrix[^>]+kernelMatrix="0\.18 0\.18 0\.18 0\.18 0 0\.18 0\.18 0\.18 0\.18"/);
  const regular = await sharp(Buffer.from(regularSvg)).raw().toBuffer({ resolveWithObject: true });
  const pixel = ({ data, info }, x, y) => [...data.slice((y * info.width + x) * 4, (y * info.width + x) * 4 + 4)];
  assert.deepEqual(pixel(regular, 11, 11), [120, 228, 199, 255]);
  assert.deepEqual(pixel(regular, 10, 11), [121, 227, 199, 46]);
  assert.deepEqual(pixel(regular, 8, 10), [0, 0, 0, 0]);
  assert.deepEqual(pixel(regular, 1, 1), [140, 153, 165, 40]);

  const sunsetSvg = renderDeskBandSvg({
    quote: { ...quote, marketState: "POST", instrumentType: "EQUITY" },
    symbol: "NVDA", price: "$125.53", showPercentage: false, width: 289, height: 28,
  });
  const sunset = await sharp(Buffer.from(sunsetSvg)).raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual(pixel(sunset, 9, 14), [227, 83, 88, 92]);
});

test("always renders square physical matrix dots", () => {
  const screen = renderDeskBandSvg({ quote, symbol: "AAPL", percent: "+1.25%" });
  assert.match(screen, /<rect x="1" y="1" width="1" height="1"/);
  assert.doesNotMatch(screen, /<circle/);
});

test("fits the Bloomberg-style one-line ticker into the native surface", () => {
  const font = fontFor("screen");
  const layout = layoutTicker(335, 40, font, "GOOGL", "2.02%");
  assert.equal(layout.pitch, 2);
  assert.equal(layout.activeDot, 1);
  assert.equal(layout.fontSize, 20);
  assert.ok(layout.total <= 335);
});

test("uses one crisp high-resolution matrix grid at every ticker width", () => {
  const font = fontFor();
  const statusOptions = { fixedCompanionWidth: true, companionColumns: 13 };
  const wide = layoutTicker(335, 40, font, "NVDA", "$125.53", "fixed", statusOptions);
  const compact = layoutTicker(261, 40, font, "NVDA", "$125.53", "fixed", statusOptions);
  assert.equal(wide.fontSize, 20);
  assert.equal(compact.fontSize, 20);
  assert.equal(wide.pitch, 2);
  assert.equal(compact.pitch, 2);
  assert.ok(wide.total <= 335);
  assert.ok(compact.total <= 261);

  const quoteWithState = { ...quote, marketState: "CLOSED", instrumentType: "EQUITY" };
  const wideSvg = renderDeskBandSvg({ quote: quoteWithState, symbol: "NVDA", price: "$125.53", showPercentage: false, width: 335 });
  const compactSvg = renderDeskBandSvg({ quote: quoteWithState, symbol: "NVDA", price: "$125.53", showPercentage: false, width: 261 });
  assert.match(wideSvg, /width="1" height="1" fill="#f4f7fb"/);
  assert.match(compactSvg, /width="1" height="1" fill="#f4f7fb"/);
  assert.doesNotMatch(`${wideSvg}${compactSvg}`, /<path d=/);
});

test("moves the status icon and quote left enough to fit the full Reliance price", () => {
  const layout = layoutTicker(289, 28, fontFor(), "RELIANCE.NS", "INR 1,377.50", "fixed", {
    fixedCompanionWidth: true,
    companionColumns: 13,
  });
  assert.equal(layout.chartColumns, 13);
  assert.equal(layout.textStart, 27);
  assert.equal(layout.total, 286);
  assert.ok(layout.total <= layout.width);
});

test("aligns every sharp source dot with the inactive background matrix", () => {
  const alignedQuote = { ...quote, changePercent: 0, marketState: "PRE", instrumentType: "EQUITY" };
  const svg = renderDeskBandSvg({
    quote: alignedQuote,
    symbol: "RELIANCE.NS",
    price: "$1530.40",
    showPercentage: false,
    companionDisplay: "market-status",
    width: 289,
    height: 28,
  });
  const dots = [...svg.matchAll(/<rect x="(\d+)" y="(\d+)" width="1" height="1"/g)];
  assert.ok(dots.length > 100);
  dots.forEach(([, x, y]) => {
    assert.equal(Number(x) % 2, 1);
    assert.equal(Number(y) % 2, 1);
  });
});

test("draws detailed filled triangles from physical matrix dots", () => {
  const layout = { pitch: 2, activeDot: 1 };
  const up = matrixTriangle("up", 1, 20, layout, "#0f0", "screen");
  const down = matrixTriangle("down", 1, 20, layout, "#f00", "screen");
  const neutral = matrixTriangle("neutral", 1, 20, layout, "#aaa", "screen");
  assert.equal((up.match(/<rect/g) || []).length, 16);
  assert.equal((down.match(/<rect/g) || []).length, 16);
  assert.equal((neutral.match(/<rect/g) || []).length, 16);
  assert.notEqual(up, down);
  assert.doesNotMatch(`${up}${down}${neutral}`, /<polygon|<path/);
});

test("draws the supplied 9x7 market icons cell-for-cell with their reference colors", () => {
  const layout = { pitch: 2, activeDot: 1, chartColumns: 13, chartRows: 14 };
  const dotColors = {
    c: "#78e4c7", y: "#f1c73c", o: "#f1922c", r: "#f1653a",
    m: "#d44275", p: "#9257d4", b: "#95bbf2",
  };
  const patterns = {
    REGULAR: [".........", ".........", "...ccc...", "...ccc...", "...ccc...", ".........", "........."],
    PRE: [".........", "....y....", "y...y...y", ".y.....y.", "...ooo...", "..ooooo..", "rrrrrrrrr"],
    PREPRE: [".o..o..o.", ".........", "...yyy...", ".o.yyy.o.", "...yyy...", ".........", ".o..o..o."],
    POST: [".........", "...rrr...", "..rrrrr..", ".rrrrrrr.", "mmmmmmmmm", ".p.p.p.p.", "........."],
    POSTPOST: ["...bbb...", "..bb.....", ".bb...y..", ".bb..yyy.", ".bb...y..", "..bb.....", "...bbb..."],
    CLOSED: ["....bbb..", "...bb....", "..bb.....", "..bb.....", "..bb.....", "...bb....", "....bbb.."],
  };
  const icons = Object.entries(patterns).map(([state, pattern]) => {
    const icon = matrixMarketStatus({ marketState: state, instrumentType: "EQUITY" }, layout, "screen");
    const dots = [];
    pattern.forEach((row, rowIndex) => [...row].forEach((cell, columnIndex) => {
      if (dotColors[cell]) dots.push(`<rect x="${5 + columnIndex * 2}" y="${7 + rowIndex * 2}" width="1" height="1" fill="${dotColors[cell]}"/>`);
    }));
    assert.equal(icon, `<g class="market-status-indicator" data-market-state="${state}">${dots.join("")}</g>`);
    assert.doesNotMatch(icon, /<circle|<polygon|<path/);
    return icon;
  });
  assert.equal(new Set(icons).size, 6);
});

test("uses Yahoo marketState directly without deriving status from session data", () => {
  assert.equal(marketStatusState({ marketState: "REGULAR", session: "CLOSED" }), "REGULAR");
  assert.equal(marketStatusState({ marketState: "POST", session: "REGULAR" }), "POST");
  assert.equal(marketStatusState({ session: "PRE" }), null);
  assert.equal(marketStatusState(null), null);
});

test("cycles all six states only when explicit preview is enabled", () => {
  const original = { marketState: "CLOSED", instrumentType: "CRYPTOCURRENCY", exchange: "CCC" };
  assert.equal(quoteWithMarketStatePreview(null, 0, true), null);
  assert.equal(quoteWithMarketStatePreview(original, 0, false), original);
  const states = Array.from({ length: 6 }, (_, index) => (
    marketStatusState(quoteWithMarketStatePreview(original, index, true))
  ));
  assert.deepEqual(states, ["REGULAR", "PRE", "PREPRE", "POST", "POSTPOST", "CLOSED"]);
});

test("renders the selected market indicator in rotating cards and continuous tape", () => {
  const openQuote = { ...quote, marketState: "REGULAR", instrumentType: "EQUITY" };
  const card = renderDeskBandSvg({ quote: openQuote, symbol: "AAPL", percent: "+1.25%", theme: "dark" });
  const tape = buildTapeStrip({ items: [{ quote: openQuote, symbol: "AAPL", metric: "1.25%" }] });
  assert.match(card, /data-market-state="REGULAR"/);
  assert.match(card, /#78e4c7/);
  assert.match(card, /fill="#f4f7fb"/);
  assert.match(tape.svg, /data-market-state="REGULAR"/);
});

test("omits market indicators for cryptocurrency and explicitly continuous instruments", () => {
  const crypto = { ...quote, marketState: "REGULAR", instrumentType: "CRYPTOCURRENCY" };
  const continuous = { ...quote, marketState: "REGULAR", tradesContinuously: true };
  assert.equal(isAlwaysOpenInstrument(crypto), true);
  assert.equal(marketStatusState(crypto), null);
  assert.equal(marketStatusState(continuous), null);
  assert.doesNotMatch(renderDeskBandSvg({ quote: crypto, symbol: "BTC-USD", percent: "+1.25%" }), /market-status-indicator/);
  assert.doesNotMatch(buildTapeStrip({ items: [{ quote: crypto, symbol: "BTC-USD", metric: "1.25%" }] }).svg, /market-status-indicator/);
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
  assert.equal(strip.pitch, 2);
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
  assert.doesNotMatch(transition, /#7192ad/);
  assert.match(transition, /<rect[^>]+width="1" height="1"/);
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
    companionDisplay: "price-chart",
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
  const tape = renderAnimatedDeskBandSvg({ mode: "tape", items, tapeOffsetCells: 3 });
  const legacySeparator = renderAnimatedDeskBandSvg({ mode: "tape", items, tapeOffsetCells: 3, separator: "bar" });
  assert.match(wipe, /id="newWipe"/);
  assert.match(dissolve, /id="newDots"/);
  assert.match(tape, /clip-path="url\(#textClip\)"/);
  assert.match(tape, /<clipPath id="textClip"><rect x="1"/);
  assert.equal(legacySeparator, tape);
  for (const svg of [wipe, dissolve, tape]) assert.match(svg, /<rect x="1" y="1" width="1" height="1"/);
});

test("continuous tape respects price chart and no-companion selections", () => {
  const tapeWithChart = renderAnimatedDeskBandSvg({
    mode: "tape",
    companionDisplay: "price-chart",
    graphMode: "animated",
    graphReveal: 1,
    items: [{ quote, symbol: "AAPL", metric: "1.25%" }],
    tapeOffsetCells: 2,
  });
  const tapeWithoutCompanion = renderAnimatedDeskBandSvg({
    mode: "tape",
    companionDisplay: "none",
    items: [{ quote: { ...quote, marketState: "REGULAR", instrumentType: "EQUITY" }, symbol: "AAPL", metric: "1.25%" }],
  });
  const stripWithChart = buildTapeStrip({
    companionDisplay: "price-chart",
    graphMode: "fixed",
    items: [{ quote, symbol: "AAPL", metric: "1.25%" }],
  });
  assert.match(tapeWithChart, /#7192ad/);
  assert.match(stripWithChart.svg, /#7192ad/);
  assert.doesNotMatch(tapeWithoutCompanion, /#7192ad|market-status-indicator/);
});

test("rotating cards reserve no companion space when none is selected", () => {
  const noCompanion = renderAnimatedDeskBandSvg({
    companionDisplay: "none",
    current: { quote: { ...quote, marketState: "REGULAR", instrumentType: "EQUITY" }, symbol: "AAPL", metric: "1.25%" },
  });
  assert.doesNotMatch(noCompanion, /#7192ad|market-status-indicator/);
  assert.match(noCompanion, /<clipPath id="textClip"><rect x="1"/);
});

test("keeps matrix brightness at the standard level", () => {
  const dim = renderAnimatedDeskBandSvg({ current: { quote, symbol: "AAPL", metric: "1.25%" }, brightness: "dim" });
  const bright = renderAnimatedDeskBandSvg({ current: { quote, symbol: "AAPL", metric: "1.25%" }, brightness: "bright" });
  assert.equal(dim, bright);
  assert.match(dim, /opacity="0.16"/);
});

test("renders a fixed matrix bell and alternating alert colors", () => {
  const first = renderAnimatedDeskBandSvg({
    current: { quote, symbol: "AAPL", metric: "$205.00", alertActive: true, alertId: "alert-12345678" },
    next: { quote, symbol: "AAPL", metric: "$205.00", alertActive: true, alertId: "alert-12345678" },
    companionDisplay: "none", alertPhase: 0,
  });
  const second = renderAnimatedDeskBandSvg({
    current: { quote, symbol: "AAPL", metric: "$205.00", alertActive: true, alertId: "alert-12345678" },
    next: { quote, symbol: "AAPL", metric: "$205.00", alertActive: true, alertId: "alert-12345678" },
    companionDisplay: "none", alertPhase: 1,
  });
  assert.match(first, /class="price-alert-bell"/);
  assert.match(first, /#ffd54a/);
  assert.match(second, /#5ce1e6/);
});

test("renders a matrix warning and HTTP error text for failed quotes", () => {
  const svg = renderAnimatedDeskBandSvg({
    current: { quote, symbol: "AAPL", metric: "ERR 429", errorActive: true, errorStatus: 429 },
    next: { quote, symbol: "AAPL", metric: "ERR 429", errorActive: true, errorStatus: 429 },
    companionDisplay: "none",
  });
  assert.match(svg, /class="quote-error-indicator"/);
  assert.match(svg, /#ffbd5d/);
});
