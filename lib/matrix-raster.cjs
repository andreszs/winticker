// Direct pixel rasterizer for the dot-matrix display.
//
// Every element of the ticker is a square dot at integer device coordinates, so
// the frame can be painted straight into an RGBA buffer instead of building an
// SVG document and rasterizing it with librsvg. The math mirrors the previous
// cairo/librsvg pipeline (8-bit premultiplied color, 16-bit opacity
// quantization, the 8-neighbour feConvolveMatrix halo and libvips
// unpremultiplication) so frames stay pixel-identical.

const zlib = require("node:zlib");

// librsvg stores kernel values as 32-bit floats; using the same value keeps
// halves (e.g. 0.18 * 175 = 31.5) rounding exactly like the SVG reference.
const HALO_WEIGHT = Math.fround(0.18);
const premultipliedCache = new Map();

function parseHexColor(hex) {
  const value = String(hex || "").trim().replace(/^#/, "");
  const full = value.length === 3 ? value.split("").map((character) => character + character).join("") : value;
  const number = Number.parseInt(full, 16);
  if (!Number.isFinite(number) || full.length !== 6) return [0, 0, 0];
  return [(number >> 16) & 255, (number >> 8) & 255, number & 255];
}

// Opacity is quantized to an 8-bit alpha (via cairo's 16-bit color), then each
// channel is premultiplied by that alpha with rounding, as librsvg does.
function premultipliedColor(hex, opacity = 1) {
  const alpha = Math.max(0, Math.min(1, Number(opacity)));
  const key = `${hex}|${alpha}`;
  let cached = premultipliedCache.get(key);
  if (!cached) {
    const [red, green, blue] = parseHexColor(hex);
    const alpha8 = Math.round(alpha * 65535) >> 8;
    const channel = (value) => Math.round((value * alpha8) / 255);
    cached = Object.freeze([channel(red), channel(green), channel(blue), alpha8]);
    premultipliedCache.set(key, cached);
  }
  return cached;
}

function sourceOver(target, offset, red, green, blue, alpha) {
  if (alpha >= 255) {
    target[offset] = red;
    target[offset + 1] = green;
    target[offset + 2] = blue;
    target[offset + 3] = 255;
    return;
  }
  const inverse = 255 - alpha;
  target[offset] = red + Math.round((target[offset] * inverse) / 255);
  target[offset + 1] = green + Math.round((target[offset + 1] * inverse) / 255);
  target[offset + 2] = blue + Math.round((target[offset + 2] * inverse) / 255);
  target[offset + 3] = alpha + Math.round((target[offset + 3] * inverse) / 255);
}

// Paints dots into a premultiplied layer with a one-pixel border, because dots
// just outside the visible surface still contribute to the halo filter region.
function paintLayer(width, height, dots) {
  const stride = width + 2;
  const layer = new Uint8Array(stride * (height + 2) * 4);
  const lit = [];
  for (const dotValue of dots) {
    const size = Math.max(1, Math.round(Number(dotValue.size) || 1));
    const color = premultipliedColor(dotValue.color, dotValue.opacity ?? 1);
    if (color[3] === 0) continue;
    for (let dy = 0; dy < size; dy += 1) {
      const y = dotValue.y + dy;
      if (y < -1 || y > height) continue;
      for (let dx = 0; dx < size; dx += 1) {
        const x = dotValue.x + dx;
        if (x < -1 || x > width) continue;
        const offset = ((y + 1) * stride + (x + 1)) * 4;
        if (layer[offset + 3] === 0) lit.push(offset);
        sourceOver(layer, offset, color[0], color[1], color[2], color[3]);
      }
    }
  }
  return { layer, lit, stride };
}

function haloLayer(width, height, painted) {
  const { layer, lit, stride } = painted;
  const halo = new Float64Array(width * height * 4);
  for (const offset of lit) {
    const pixel = offset / 4;
    const paddedX = pixel % stride;
    const paddedY = Math.floor(pixel / stride);
    for (let ny = paddedY - 1; ny <= paddedY + 1; ny += 1) {
      const y = ny - 1;
      if (y < 0 || y >= height) continue;
      for (let nx = paddedX - 1; nx <= paddedX + 1; nx += 1) {
        if (nx === paddedX && ny === paddedY) continue;
        const x = nx - 1;
        if (x < 0 || x >= width) continue;
        const target = (y * width + x) * 4;
        halo[target] += layer[offset] * HALO_WEIGHT;
        halo[target + 1] += layer[offset + 1] * HALO_WEIGHT;
        halo[target + 2] += layer[offset + 2] * HALO_WEIGHT;
        halo[target + 3] += layer[offset + 3] * HALO_WEIGHT;
      }
    }
  }
  return halo;
}

function clampByte(value) {
  return value <= 0 ? 0 : value >= 255 ? 255 : Math.round(value);
}

// Builds a premultiplied background layer (no halo) that can be cached and reused.
function rasterizeBackground(width, height, dots) {
  const painted = paintLayer(width, height, dots);
  const output = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const source = ((y + 1) * painted.stride + 1) * 4;
    output.set(painted.layer.subarray(source, source + width * 4), y * width * 4);
  }
  return output;
}

/**
 * Rasterizes active dots with the matrix halo, optionally over a premultiplied
 * background layer, and returns straight (unpremultiplied) RGBA bytes.
 */
function rasterizeFrame({ width, height, dots = [], background = null, halo = true }) {
  const painted = paintLayer(width, height, dots);
  const glow = halo ? haloLayer(width, height, painted) : null;
  const output = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    let source = ((y + 1) * painted.stride + 1) * 4;
    let target = y * width * 4;
    for (let x = 0; x < width; x += 1, source += 4, target += 4) {
      let red = painted.layer[source];
      let green = painted.layer[source + 1];
      let blue = painted.layer[source + 2];
      let alpha = painted.layer[source + 3];
      if (glow && alpha < 255) {
        const haloAlpha = clampByte(glow[target + 3]);
        if (haloAlpha) {
          const inverse = 255 - alpha;
          red += Math.round((clampByte(glow[target]) * inverse) / 255);
          green += Math.round((clampByte(glow[target + 1]) * inverse) / 255);
          blue += Math.round((clampByte(glow[target + 2]) * inverse) / 255);
          alpha += Math.round((haloAlpha * inverse) / 255);
        }
      }
      if (background && alpha < 255 && background[target + 3]) {
        const inverse = 255 - alpha;
        red += Math.round((background[target] * inverse) / 255);
        green += Math.round((background[target + 1] * inverse) / 255);
        blue += Math.round((background[target + 2] * inverse) / 255);
        alpha += Math.round((background[target + 3] * inverse) / 255);
      }
      if (!alpha) continue;
      // libvips unpremultiplies with integer division.
      output[target] = Math.min(255, Math.floor((red * 255) / alpha));
      output[target + 1] = Math.min(255, Math.floor((green * 255) / alpha));
      output[target + 2] = Math.min(255, Math.floor((blue * 255) / alpha));
      output[target + 3] = Math.min(255, alpha);
    }
  }
  return output;
}

function unpremultiply(width, height, premultiplied) {
  return rasterizeFrame({ width, height, dots: [], background: premultiplied, halo: false });
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    table[index] = value >>> 0;
  }
  return table;
})();

function crc32(buffers) {
  let crc = 0xffffffff;
  for (const buffer of buffers) {
    for (let index = 0; index < buffer.length; index += 1) crc = CRC_TABLE[(crc ^ buffer[index]) & 255] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32([typeBuffer, data]));
  return Buffer.concat([length, typeBuffer, data, crc]);
}

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const PNG_END = pngChunk("IEND", Buffer.alloc(0));

/** Encodes straight RGBA bytes as an 8-bit RGBA PNG. */
function encodePng(width, height, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const rowBytes = width * 4;
  const raw = Buffer.alloc((rowBytes + 1) * height);
  for (let y = 0; y < height; y += 1) {
    rgba.copy ? rgba.copy(raw, y * (rowBytes + 1) + 1, y * rowBytes, (y + 1) * rowBytes)
      : raw.set(rgba.subarray(y * rowBytes, (y + 1) * rowBytes), y * (rowBytes + 1) + 1);
  }
  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([PNG_SIGNATURE, pngChunk("IHDR", header), pngChunk("IDAT", compressed), PNG_END]);
}

module.exports = {
  HALO_WEIGHT,
  encodePng,
  parseHexColor,
  premultipliedColor,
  rasterizeBackground,
  rasterizeFrame,
  unpremultiply,
};
