const GLYPHS = Object.freeze({
  " ": "00000/00000/00000/00000/00000/00000/00000",
  A: "01110/10001/10001/11111/10001/10001/10001",
  B: "11110/10001/10001/11110/10001/10001/11110",
  C: "01111/10000/10000/10000/10000/10000/01111",
  D: "11110/10001/10001/10001/10001/10001/11110",
  E: "11111/10000/10000/11110/10000/10000/11111",
  F: "11111/10000/10000/11110/10000/10000/10000",
  G: "01111/10000/10000/10111/10001/10001/01111",
  H: "10001/10001/10001/11111/10001/10001/10001",
  I: "11111/00100/00100/00100/00100/00100/11111",
  J: "00111/00010/00010/00010/10010/10010/01100",
  K: "10001/10010/10100/11000/10100/10010/10001",
  L: "10000/10000/10000/10000/10000/10000/11111",
  M: "10001/11011/10101/10101/10001/10001/10001",
  N: "10001/11001/10101/10011/10001/10001/10001",
  O: "01110/10001/10001/10001/10001/10001/01110",
  P: "11110/10001/10001/11110/10000/10000/10000",
  Q: "01110/10001/10001/10001/10101/10010/01101",
  R: "11110/10001/10001/11110/10100/10010/10001",
  S: "01111/10000/10000/01110/00001/00001/11110",
  T: "11111/00100/00100/00100/00100/00100/00100",
  U: "10001/10001/10001/10001/10001/10001/01110",
  V: "10001/10001/10001/10001/10001/01010/00100",
  W: "10001/10001/10001/10101/10101/10101/01010",
  X: "10001/10001/01010/00100/01010/10001/10001",
  Y: "10001/10001/01010/00100/00100/00100/00100",
  Z: "11111/00001/00010/00100/01000/10000/11111",
  0: "01110/10001/10011/10101/11001/10001/01110",
  1: "00100/01100/00100/00100/00100/00100/01110",
  2: "01110/10001/00001/00010/00100/01000/11111",
  3: "11110/00001/00001/01110/00001/00001/11110",
  4: "00010/00110/01010/10010/11111/00010/00010",
  5: "11111/10000/10000/11110/00001/00001/11110",
  6: "01110/10000/10000/11110/10001/10001/01110",
  7: "11111/00001/00010/00100/01000/01000/01000",
  8: "01110/10001/10001/01110/10001/10001/01110",
  9: "01110/10001/10001/01111/00001/00001/01110",
  "$": "00100/01111/10100/01110/00101/11110/00100",
  ".": "00000/00000/00000/00000/00000/00110/00110",
  ",": "00000/00000/00000/00000/00110/00110/00100",
  "-": "00000/00000/00000/11111/00000/00000/00000",
  "+": "00000/00100/00100/11111/00100/00100/00000",
  "%": "11001/11010/00100/01000/10110/00110/00000",
  "^": "00100/01010/10001/00000/00000/00000/00000",
  "=": "00000/11111/00000/11111/00000/00000/00000",
  "/": "00001/00010/00100/01000/10000/00000/00000",
  ":": "00000/00110/00110/00000/00110/00110/00000",
  "?": "01110/10001/00001/00010/00100/00000/00100",
});

const PALETTES = Object.freeze({
  dark: { foreground: "#f4f7fb", matrix: "#9aa5b3", extended: "#7192ad", up: "#55e6a5", down: "#ff7388", neutral: "#91a6ff" },
  light: { foreground: "#11151c", matrix: "#596270", extended: "#587590", up: "#087f5b", down: "#c92f4d", neutral: "#405fc7" },
});

function normalizeMatrixText(value) {
  return String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/—/g, "-").toUpperCase()
    .split("").map((character) => (GLYPHS[character] ? character : "?")).join("");
}

function layoutMatrix(width, height, textLength) {
  let pitch = height >= 36 ? 4 : 3;
  let chartColumns = pitch === 4 ? 12 : 18;
  let textX = 1 + (chartColumns + 2) * pitch;
  let capacity = Math.floor((width - textX) / (5 * pitch));
  if (textLength > capacity) {
    pitch = pitch === 4 ? 3 : 2;
    chartColumns = pitch === 3 ? 18 : 28;
    textX = 1 + (chartColumns + 2) * pitch;
    capacity = Math.floor((width - textX) / (5 * pitch));
  }
  if (textLength > capacity && pitch === 3) {
    pitch = 2;
    chartColumns = 28;
    textX = 1 + (chartColumns + 2) * pitch;
    capacity = Math.floor((width - textX) / (5 * pitch));
  }
  if (textLength > capacity) {
    chartColumns = 12;
    textX = 1 + (chartColumns + 2) * pitch;
    capacity = Math.floor((width - textX) / (5 * pitch));
  }
  const activeDot = pitch === 4 ? 3 : 2;
  const glyphHeight = 6 * pitch + activeDot;
  const rawTextY = Math.floor((height - glyphHeight) / 2);
  const textY = Math.max(1, 1 + Math.round((rawTextY - 1) / pitch) * pitch);
  const chartRows = Math.max(3, Math.floor((height - 2) / pitch) + 1);
  return { pitch, activeDot, chartColumns, chartRows, textX, textY, capacity };
}

function rect(x, y, size, color, opacity = 1) {
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${color}"${opacity < 1 ? ` opacity="${opacity}"` : ""}/>`;
}

function renderGlyphs(text, startX, startY, pitch, dotSize, color) {
  const rectangles = [];
  let x = startX;
  for (const character of text) {
    const rows = (GLYPHS[character] || GLYPHS["?"]).split("/");
    rows.forEach((row, rowIndex) => {
      [...row].forEach((pixel, columnIndex) => {
        if (pixel === "1") rectangles.push(rect(x + columnIndex * pitch, startY + rowIndex * pitch, dotSize, color));
      });
    });
    x += 5 * pitch;
  }
  return rectangles.join("");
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

function chartDots(quote, layout, palette, showExtendedHours) {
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
  const extended = [];
  if (showExtendedHours) {
    const regularStart = Number(quote?.regularStart);
    const regularEnd = Number(quote?.regularEnd);
    if (Number.isFinite(regularStart) && Number.isFinite(regularEnd)) {
      for (const cell of cells) {
        if (cell.time < regularStart || cell.time > regularEnd) {
          for (let row = 0; row < layout.chartRows; row += 1) {
            extended.push(rect(1 + cell.column * layout.pitch, 1 + row * layout.pitch, 1, palette.extended, 0.55));
          }
        }
      }
    }
  }
  const active = [...line].map((coordinate) => {
    const [column, row] = coordinate.split(",").map(Number);
    return rect(1 + column * layout.pitch, 1 + row * layout.pitch, layout.activeDot, accent);
  });
  return extended.join("") + active.join("");
}

function renderDeskBandSvg(options = {}) {
  const width = Math.max(120, Math.round(Number(options.width) || 289));
  const height = Math.max(20, Math.round(Number(options.height) || 28));
  const quote = options.quote || null;
  const palette = PALETTES[options.theme === "light" ? "light" : "dark"];
  const symbol = normalizeMatrixText(options.symbol || quote?.symbol || "TP");
  const title = options.showTitle ? "TP " : "";
  const price = normalizeMatrixText(options.price || "-");
  const prefix = `${title}${symbol} `;
  const complete = `${prefix}${price}`;
  const layout = layoutMatrix(width, height, complete.length);
  const visible = complete.slice(0, layout.capacity);
  const visiblePrefix = prefix.slice(0, visible.length);
  const visiblePrice = visible.slice(visiblePrefix.length);
  const accent = quote?.changePercent > 0 ? palette.up : quote?.changePercent < 0 ? palette.down : palette.neutral;
  const matrix = [];
  for (let y = 1; y < height; y += layout.pitch) {
    for (let x = 1; x < width; x += layout.pitch) matrix.push(rect(x, y, 1, palette.matrix, 0.18));
  }
  const prefixMarkup = renderGlyphs(visiblePrefix, layout.textX, layout.textY, layout.pitch, layout.activeDot, palette.foreground);
  const priceX = layout.textX + visiblePrefix.length * 5 * layout.pitch;
  const priceMarkup = renderGlyphs(visiblePrice, priceX, layout.textY, layout.pitch, layout.activeDot, accent);
  const graph = chartDots(quote, layout, palette, options.showExtendedHours !== false);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">${matrix.join("")}${graph}${prefixMarkup}${priceMarkup}</svg>`;
}

module.exports = { GLYPHS, layoutMatrix, normalizeMatrixText, renderDeskBandSvg };
