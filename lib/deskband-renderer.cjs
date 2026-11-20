const path = require("node:path");
const fs = require("node:fs");
const opentype = require("opentype.js");

const FONT_PATHS = Object.freeze({
  screen: path.join(__dirname, "..", "assets", "fonts", "MatrixSansScreen-Regular.ttf"),
  print: path.join(__dirname, "..", "assets", "fonts", "MatrixSansPrint-Regular.ttf"),
});
function loadFont(fontPath) {
  const buffer = fs.readFileSync(fontPath);
  const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  return opentype.parse(arrayBuffer);
}

const FONTS = Object.freeze({
  screen: loadFont(FONT_PATHS.screen),
  print: loadFont(FONT_PATHS.print),
});
const PALETTES = Object.freeze({
  dark: { foreground: "#f4f7fb", matrix: "#8e9aa8", extended: "#7192ad", up: "#42d986", down: "#ff5f72", neutral: "#a5adb8" },
  light: { foreground: "#11151c", matrix: "#596270", extended: "#587590", up: "#087f5b", down: "#c92f4d", neutral: "#66707d" },
});

function fontFor(value) {
  return value === "print" ? FONTS.print : FONTS.screen;
}

function dot(x, y, size, color, style, opacity = 1) {
  const opacityAttribute = opacity < 1 ? ` opacity="${opacity}"` : "";
  if (style === "print") {
    const radius = size / 2;
    return `<circle cx="${x + radius}" cy="${y + radius}" r="${radius}" fill="${color}"${opacityAttribute}/>`;
  }
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${color}"${opacityAttribute}/>`;
}

function rasterLine(x0, y0, x1, y1, output) {
  const dx = Math.abs(x1 - x0);
  const sx = x0 < x1 ? 1 : -1;
  const dy = -Math.abs(y1 - y0);
  const sy = y0 < y1 ? 1 : -1;
  let error = dx + dy;
  while (true) {
    output.add(`${x0},${y0}`);
    if (x0 === x1 && y0 === y1) break;
    const doubled = 2 * error;
    if (doubled >= dy) { error += dy; x0 += sx; }
    if (doubled <= dx) { error += dx; y0 += sy; }
  }
}

function chartDots(quote, layout, palette, showExtendedHours, matrixFont) {
  const series = Array.isArray(quote?.series)
    ? quote.series.filter((point) => Number.isFinite(point?.time) && Number.isFinite(point?.price)) : [];
  if (series.length < 2) return "";
  const prices = series.map((point) => point.price);
  let minimum = Math.min(...prices);
  let maximum = Math.max(...prices);
  if (maximum <= minimum) { minimum -= 0.01; maximum += 0.01; }
  const cells = [];
  for (let column = 0; column < layout.chartColumns; column += 1) {
    const sourceIndex = Math.round(column * (series.length - 1) / Math.max(1, layout.chartColumns - 1));
    const point = series[sourceIndex];
    const row = Math.round((maximum - point.price) / (maximum - minimum) * (layout.chartRows - 1));
    cells.push({ column, row, time: point.time });
  }
  const line = new Set();
  cells.slice(1).forEach((cell, index) => rasterLine(cells[index].column, cells[index].row, cell.column, cell.row, line));
  line.add(`${cells[0].column},${cells[0].row}`);
  const accent = quote?.changePercent > 0 ? palette.up : quote?.changePercent < 0 ? palette.down : palette.neutral;
  const markup = [];
  if (showExtendedHours) {
    const regularStart = Number(quote?.regularStart);
    const regularEnd = Number(quote?.regularEnd);
    if (Number.isFinite(regularStart) && Number.isFinite(regularEnd)) {
      for (const cell of cells) {
        if (cell.time < regularStart || cell.time > regularEnd) {
          for (let row = 0; row < layout.chartRows; row += 1) {
            markup.push(dot(1 + cell.column * layout.pitch, 1 + row * layout.pitch, 1, palette.extended, matrixFont, 0.58));
          }
        }
      }
    }
  }
  for (const coordinate of line) {
    const [column, row] = coordinate.split(",").map(Number);
    markup.push(dot(1 + column * layout.pitch, 1 + row * layout.pitch, layout.activeDot, accent, matrixFont));
  }
  return markup.join("");
}

function textMetrics(font, text, fontSize) {
  const pathData = font.getPath(text, 0, 0, fontSize, { kerning: true });
  const box = pathData.getBoundingBox();
  return {
    box,
    height: box.y2 - box.y1,
    width: font.getAdvanceWidth(text, fontSize, { kerning: true }),
  };
}

function textPath(font, text, x, height, fontSize, color) {
  if (!text) return "";
  const initial = font.getPath(text, 0, 0, fontSize, { kerning: true });
  const box = initial.getBoundingBox();
  const baseline = Math.round((height - (box.y2 - box.y1)) / 2 - box.y1);
  const actual = font.getPath(text, Math.round(x - box.x1), baseline, fontSize, { kerning: true });
  return `<path d="${actual.toPathData(2)}" fill="${color}"/>`;
}

function matrixTriangle(direction, x, centerY, layout, color, matrixFont) {
  const patterns = {
    up: ["00100", "01110", "11111"],
    down: ["11111", "01110", "00100"],
    neutral: ["100", "110", "111", "110", "100"],
  };
  const pattern = patterns[direction] || patterns.neutral;
  const patternHeight = (pattern.length - 1) * layout.pitch + layout.activeDot;
  const startY = Math.round(centerY - patternHeight / 2);
  const markup = [];
  pattern.forEach((row, rowIndex) => {
    [...row].forEach((cell, columnIndex) => {
      if (cell === "1") {
        markup.push(dot(
          x + columnIndex * layout.pitch,
          startY + rowIndex * layout.pitch,
          layout.activeDot,
          color,
          matrixFont,
        ));
      }
    });
  });
  return markup.join("");
}

function layoutTicker(width, height, font, prefix, metric) {
  const pitch = height >= 36 ? 4 : 3;
  const activeDot = pitch === 4 ? 3 : 2;
  let chartColumns = height >= 36 ? 14 : 12;
  const chartRows = Math.max(3, Math.floor((height - 2) / pitch) + 1);
  let fontSize = Math.floor(height * 0.76);
  const minimumFontSize = Math.max(15, Math.floor(height * 0.52));
  const indicatorWidth = 4 * pitch + activeDot;
  const gap = height >= 36 ? 6 : 4;
  const fits = () => {
    const textStart = 1 + (chartColumns + 2) * pitch;
    const prefixWidth = textMetrics(font, prefix, fontSize).width;
    const metricWidth = textMetrics(font, metric, fontSize).width;
    return { textStart, prefixWidth, metricWidth, total: textStart + prefixWidth + gap + indicatorWidth + gap + metricWidth + 2 };
  };
  let measurements = fits();
  while (measurements.total > width && fontSize > minimumFontSize) {
    fontSize -= 1;
    measurements = fits();
  }
  if (measurements.total > width) {
    chartColumns = Math.max(8, Math.floor(chartColumns * 0.65));
    measurements = fits();
  }
  return { pitch, activeDot, chartColumns, chartRows, fontSize, indicatorWidth, gap, ...measurements };
}

function renderDeskBandSvg(options = {}) {
  const width = Math.max(120, Math.round(Number(options.width) || 335));
  const height = Math.max(20, Math.round(Number(options.height) || 40));
  const quote = options.quote || null;
  const matrixFont = options.matrixFont === "print" ? "print" : "screen";
  const font = fontFor(matrixFont);
  const palette = PALETTES[options.theme === "light" ? "light" : "dark"];
  const direction = quote?.changePercent > 0 ? "up" : quote?.changePercent < 0 ? "down" : "neutral";
  const accent = direction === "up" ? palette.up : direction === "down" ? palette.down : palette.neutral;
  const symbol = String(options.symbol || quote?.symbol || "TP").toUpperCase();
  const prefix = `${options.showTitle ? "TP " : ""}${symbol}`;
  const rawMetric = options.showPercentage !== false ? (options.percent || "0.00%") : (options.price || "-");
  const metric = String(rawMetric).replace(/^[+-]/, "");
  const layout = layoutTicker(width, height, font, prefix, metric);
  const matrix = [];
  for (let y = 1; y < height; y += layout.pitch) {
    for (let x = 1; x < width; x += layout.pitch) matrix.push(dot(x, y, 1, palette.matrix, matrixFont, 0.16));
  }
  const graph = chartDots(quote, layout, palette, options.showExtendedHours !== false, matrixFont);
  const prefixMarkup = textPath(font, prefix, layout.textStart, height, layout.fontSize, palette.foreground);
  const indicatorX = 1 + Math.ceil((layout.textStart + layout.prefixWidth + layout.gap - 1) / layout.pitch) * layout.pitch;
  const indicatorMarkup = matrixTriangle(direction, indicatorX, Math.floor(height / 2), layout, accent, matrixFont);
  const metricX = indicatorX + layout.indicatorWidth + layout.gap;
  const metricMarkup = textPath(font, metric, metricX, height, layout.fontSize, accent);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="geometricPrecision">${matrix.join("")}${graph}${prefixMarkup}${indicatorMarkup}${metricMarkup}</svg>`;
}

module.exports = { FONT_PATHS, fontFor, layoutTicker, matrixTriangle, renderDeskBandSvg };
