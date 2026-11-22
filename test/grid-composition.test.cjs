const test = require("node:test");
const assert = require("node:assert/strict");
const sharp = require("sharp");
const {
  buildGridBackground,
  buildTapeStrip,
  computeGridMetrics,
  renderAnimatedDeskBandSvg,
} = require("../lib/winticker-renderer.cjs");

const quote = {
  symbol: "AAPL",
  changePercent: 1.25,
  marketState: "REGULAR",
  instrumentType: "EQUITY",
};

const items = [
  { quote, symbol: "AAPL", metric: "1.25%" },
  { quote: { ...quote, symbol: "MSFT", changePercent: -2, marketState: "POST" }, symbol: "MSFT", metric: "$420.10" },
];

async function raster(svg) {
  return sharp(Buffer.from(svg)).raw().toBuffer({ resolveWithObject: true });
}

function pixelPoints(image, predicate) {
  const points = [];
  const channels = image.info.channels;
  for (let y = 0; y < image.info.height; y += 1) {
    for (let x = 0; x < image.info.width; x += 1) {
      const offset = (y * image.info.width + x) * channels;
      const alpha = channels === 4 ? image.data[offset + 3] : 255;
      if (predicate(alpha, offset, image.data)) points.push({ x, y });
    }
  }
  return points;
}

function pointKey(x, y) { return `${x},${y}`; }

async function backgroundPointSet(options) {
  const background = buildGridBackground(options);
  const image = await raster(background.svg);
  const points = pixelPoints(image, (alpha) => alpha > 0);
  return { background, points: new Set(points.map(({ x, y }) => pointKey(x, y))) };
}

function assertActivePointsOnGrid(image, backgroundPoints, message) {
  const active = pixelPoints(image, (alpha) => alpha === 255);
  assert.ok(active.length > 0, `${message}: expected active dots`);
  for (const { x, y } of active) {
    assert.ok(backgroundPoints.has(pointKey(x, y)), `${message}: active center ${x},${y} is off-grid`);
  }
  return active;
}

test("keeps one integer physical-pixel policy at 100%, 125%, 150%, and 200% DPI", () => {
  for (const dpiScale of [1, 1.25, 1.5, 2]) {
    const metrics = computeGridMetrics(289, 28, dpiScale);
    assert.equal(metrics.dpiScale, dpiScale);
    assert.equal(metrics.pitch, 2);
    assert.ok(Number.isInteger(metrics.pitch));
  }
});

for (const dimensions of [
  { width: 289, height: 28, dpiScale: 1 },
  { width: 335, height: 40, dpiScale: 1.5 },
]) {
  const label = `${dimensions.width}x${dimensions.height}`;

  test(`uses one physical grid and keeps the remainder on the right at ${label}`, async () => {
    const metrics = computeGridMetrics(dimensions.width, dimensions.height, dimensions.dpiScale);
    assert.equal(metrics.pitch, 2);
    assert.equal(metrics.cols * metrics.pitch + metrics.remainderX, dimensions.width);
    assert.equal(metrics.rows * metrics.pitch + metrics.remainderY, dimensions.height);
    assert.equal(metrics.remainderX, dimensions.width % metrics.pitch);
    const { background, points } = await backgroundPointSet(dimensions);
    assert.equal(background.grid.pitch, metrics.pitch);
    assert.equal(points.size, metrics.cols * metrics.rows);
    assert.ok(!points.has(pointKey(dimensions.width - 1, metrics.dotOffsetY)), "the right-side remainder must not be stretched into a cell");
  });

  test(`composes the native tape on the same grid for a complete cycle at ${label}`, async () => {
    const { background, points: backgroundPoints } = await backgroundPointSet(dimensions);
    const strip = buildTapeStrip({ ...dimensions, items, theme: "dark" });
    assert.equal(strip.pitch, background.grid.pitch);
    assert.equal(strip.width % strip.pitch, 0);
    const stripImage = await raster(strip.svg);
    const active = pixelPoints(stripImage, (alpha) => alpha === 255);
    assert.ok(active.length > 0);

    const cycleCells = strip.width / strip.pitch;
    for (let cell = 0; cell < cycleCells; cell += 1) {
      const offset = cell * strip.pitch;
      for (const direction of [-1, 1]) {
        for (const point of active) {
          const x = ((point.x + direction * offset) % strip.width + strip.width) % strip.width;
          if (x < dimensions.width) {
            assert.ok(
              backgroundPoints.has(pointKey(x, point.y)),
              `${label}: tape cell ${cell}/${cycleCells - 1} placed ${x},${point.y} off-grid`,
            );
          }
        }
      }
    }
  });

  test(`keeps every rotation animation frame on-grid at ${label}`, async () => {
    const { points: backgroundPoints } = await backgroundPointSet(dimensions);
    const transitions = [
      ["instant", 1],
      ["vertical", 10],
      ["wipe", 12],
      ["dissolve", 7],
    ];
    for (const [transition, steps] of transitions) {
      for (let step = 0; step <= steps; step += 1) {
        const svg = renderAnimatedDeskBandSvg({
          ...dimensions,
          items,
          current: items[0],
          next: items[1],
          transition,
          progress: step / steps,
          theme: "dark",
        });
        const image = await raster(svg);
        assertActivePointsOnGrid(image, backgroundPoints, `${label} ${transition} ${step}/${steps}`);
      }
    }
  });
}
