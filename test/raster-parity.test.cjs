const test = require("node:test");
const assert = require("node:assert/strict");
const sharp = require("sharp");
const {
  buildGridBackground,
  buildGridBackgroundPng,
  buildTapeStrip,
  buildTapeStripPixels,
  renderAnimatedDeskBandPixels,
  renderAnimatedDeskBandSvg,
} = require("../lib/winticker-renderer.cjs");

// The direct rasterizer must reproduce the librsvg rendering of the reference
// SVG exactly, so moving off SVG never changes what the taskbar shows.

const quote = (symbol, changePercent, marketState) => ({ symbol, changePercent, marketState, instrumentType: "EQUITY" });
const items = [
  { quote: quote("AAPL", 1.25, "REGULAR"), symbol: "AAPL", metric: "1.25%" },
  { quote: quote("MSFT", -2, "POST"), symbol: "MSFT", metric: "$420.10" },
  { quote: quote("NVDA", 0, "CLOSED"), symbol: "NVDA", metric: "VOL 12.5M" },
  { quote: quote("BTC-USD", 3.5, "PRE"), symbol: "BTC-USD", metric: "$98,120.55" },
  { quote: quote("TSLA", -1, "POSTPOST"), symbol: "TSLA", metric: "ERR 429", errorActive: true },
  { quote: quote("AMZN", 4, "PREPRE"), symbol: "AMZN", metric: "5.10%", alertActive: true, alertId: "alert-1" },
];

async function svgPixels(svg) {
  const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function assertSamePixels(actual, expected, label) {
  assert.equal(actual.width, expected.width, `${label}: width`);
  assert.equal(actual.height, expected.height, `${label}: height`);
  for (let index = 0; index < expected.data.length; index += 4) {
    const got = [...actual.rgba.subarray(index, index + 4)];
    const want = [...expected.data.subarray(index, index + 4)];
    if (got.some((value, channel) => value !== want[channel])) {
      const pixel = index / 4;
      assert.fail(`${label}: pixel ${pixel % expected.width},${Math.floor(pixel / expected.width)} is ${got} instead of ${want}`);
    }
  }
}

const frameCases = [];
for (const theme of ["dark", "light"]) {
  for (const [width, height] of [[289, 28], [335, 40]]) {
    for (const transition of ["instant", "vertical", "wipe", "dissolve"]) {
      for (const progress of [0, 0.3, 0.6, 1]) {
        frameCases.push({ theme, width, height, transition, progress, current: items[0], next: items[1] });
      }
    }
    frameCases.push({ theme, width, height, transition: "vertical", progress: 0.5, current: items[0], next: { ...items[0], metric: "$231.40" } });
    frameCases.push({ theme, width, height, transition: "wipe", progress: 0.4, current: items[4], next: items[5], alertPhase: 1 });
    frameCases.push({ theme, width, height, transition: "dissolve", progress: 0.5, current: items[3], next: items[2], pulseSymbols: ["NVDA"] });
    frameCases.push({ theme, width, height, mode: "tape", tapeOffsetCells: 0, scrollDirection: "left" });
    frameCases.push({ theme, width, height, mode: "tape", tapeOffsetCells: 37, scrollDirection: "right", showTitle: true });
  }
}

test("raster frames match the SVG reference pixel for pixel", async () => {
  for (const options of frameCases) {
    const job = { items, dpiScale: 1, ...options };
    const label = JSON.stringify({ ...options, current: options.current?.symbol, next: options.next?.symbol });
    assertSamePixels(renderAnimatedDeskBandPixels(job), await svgPixels(renderAnimatedDeskBandSvg(job)), label);
  }
});

test("raster tape strips match the SVG reference pixel for pixel", async () => {
  for (const theme of ["dark", "light"]) {
    for (const height of [28, 40]) {
      const job = { items, theme, width: 289, height, pulseSymbols: ["AAPL"], alertPhase: 1 };
      assertSamePixels(buildTapeStripPixels(job), await svgPixels(buildTapeStrip(job).svg), `tape ${theme} ${height}`);
    }
  }
});

test("raster grid backgrounds match the SVG reference and its manifest", async () => {
  for (const theme of ["dark", "light"]) {
    const job = { theme, width: 289, height: 28, dpiScale: 1 };
    const raster = buildGridBackgroundPng(job);
    const reference = buildGridBackground(job);
    assert.equal(raster.manifest, reference.manifest);
    assertSamePixels(raster, await svgPixels(reference.svg), `grid ${theme}`);
    const decoded = await sharp(raster.png).raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([...decoded.data], [...raster.rgba], `grid ${theme}: PNG round trip`);
  }
});
