// Generates the Microsoft Store (MSIX) logo assets in build/appx from the
// 16×16 pixel-art app icon. Every size is an integer multiple of the source
// grid and uses nearest-neighbour scaling so the dot-matrix stays crisp.
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");
const { readAppIconSvg } = require("../lib/app-icon.cjs");

const outputDir = path.resolve(__dirname, "..", "build", "appx");
const GRID = 16;

// Largest whole-pixel multiple of the 16-cell grid that fits `limit`.
function iconSize(limit) {
  return Math.max(GRID, Math.floor(limit / GRID) * GRID);
}

async function renderIcon(size) {
  return sharp(Buffer.from(readAppIconSvg()), { density: 2048 })
    .resize(size, size, { fit: "fill", kernel: sharp.kernel.nearest })
    .png()
    .toBuffer();
}

// Centers the icon on a transparent canvas; `fill` is the share of the
// shorter side the icon may occupy.
async function writeAsset(name, width, height, fill) {
  // Full-bleed icons match the taskbar .ico; padded tiles keep whole grid cells.
  const size = fill === 1 ? Math.min(width, height) : iconSize(Math.min(width, height) * fill);
  const icon = await renderIcon(size);
  await sharp({ create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: icon, left: Math.floor((width - size) / 2), top: Math.floor((height - size) / 2) }])
    .png()
    .toFile(path.join(outputDir, name));
}

const scales = [100, 200, 400];
const logos = [
  ["StoreLogo", 50, 50, 1],
  ["Square44x44Logo", 44, 44, 1],
  ["Square150x150Logo", 150, 150, 0.6],
  ["Wide310x150Logo", 310, 150, 0.6],
  ["SmallTile", 71, 71, 0.7],
  ["LargeTile", 310, 310, 0.6],
];
const targetSizes = [16, 24, 32, 48, 256];

async function buildStoreAssets() {
  fs.rmSync(outputDir, { recursive: true, force: true });
  fs.mkdirSync(outputDir, { recursive: true });
  for (const [name, width, height, fill] of logos) {
    for (const scale of scales) {
      await writeAsset(`${name}.scale-${scale}.png`, Math.round(width * scale / 100), Math.round(height * scale / 100), fill);
    }
  }
  // Taskbar and Start list icons; "unplated" variants skip the accent plate.
  for (const size of targetSizes) {
    await writeAsset(`Square44x44Logo.targetsize-${size}.png`, size, size, 1);
    await writeAsset(`Square44x44Logo.targetsize-${size}_altform-unplated.png`, size, size, 1);
  }
  console.log(`Built Store assets in ${outputDir}`);
}

buildStoreAssets().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
