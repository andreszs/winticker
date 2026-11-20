const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");
const { readAppIconSvg } = require("../lib/app-icon.cjs");

const projectRoot = path.resolve(__dirname, "..");
const outputDir = path.join(projectRoot, "native", "bin");
const outputPath = path.join(outputDir, "WinTicker.ico");
const sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256];

function createIco(images) {
  const headerSize = 6 + images.length * 16;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = headerSize;
  images.forEach(({ size, data }, index) => {
    const entry = 6 + index * 16;
    header.writeUInt8(size === 256 ? 0 : size, entry);
    header.writeUInt8(size === 256 ? 0 : size, entry + 1);
    header.writeUInt8(0, entry + 2);
    header.writeUInt8(0, entry + 3);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map(({ data }) => data)]);
}

async function buildIcons() {
  const source = Buffer.from(readAppIconSvg());
  const images = await Promise.all(sizes.map(async (size) => ({
    size,
    data: await sharp(source, { density: 1024 })
      .resize(size, size, { fit: "fill", kernel: sharp.kernel.nearest })
      .png()
      .toBuffer(),
  })));
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(outputPath, createIco(images));
  console.log(`Built ${outputPath}`);
}

buildIcons().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
