const fs = require("node:fs");
const path = require("node:path");
const opentype = require("opentype.js");

const FONT_PATHS = Object.freeze({
  screen: path.join(__dirname, "..", "assets", "fonts", "MatrixSansScreen-Regular.ttf"),
});

function loadFont(fontPath) {
  const buffer = fs.readFileSync(fontPath);
  return opentype.parse(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
}

const SCREEN_FONT = loadFont(FONT_PATHS.screen);
const PALETTES = Object.freeze({
  dark: { foreground: "#f4f7fb", matrix: "#8e9aa8", extended: "#7192ad", session: "#ffbd5d", up: "#42d986", down: "#ff5f72", neutral: "#a5adb8" },
  light: { foreground: "#11151c", matrix: "#596270", extended: "#587590", session: "#a85d00", up: "#087f5b", down: "#c92f4d", neutral: "#66707d" },
});
const BRIGHTNESS = Object.freeze({
  dim: { background: 0.08, active: 0.72 },
  standard: { background: 0.16, active: 1 },
  bright: { background: 0.25, active: 1 },
});
const MARKET_STATUS_COLORS = Object.freeze({
  REGULAR: "#39f58a",
  PRE: "#ffd84d",
  PREPRE: "#78dfff",
  POST: "#ff922e",
  POSTPOST: "#b77aff",
  CLOSED: "#ffd45c",
});
const MARKET_STATE_PREVIEW_SEQUENCE = Object.freeze(["REGULAR", "PRE", "PREPRE", "POST", "POSTPOST", "CLOSED"]);
const MARKET_STATUS_PATTERNS = Object.freeze({
  REGULAR: [
    "0000111110000",
    "0011111111100",
    "0111111111110",
    "0111111111110",
    "1111111111111",
    "1111111111111",
    "1111111111111",
    "1111111111111",
    "1111111111111",
    "0111111111110",
    "0111111111110",
    "0011111111100",
    "0000111110000",
  ],
  PRE: [
    "0000000001000000000",
    "0000000001000000000",
    "0000010001000100000",
    "0000001000001000000",
    "1110000001000000111",
    "0000000011100000000",
    "0000001111111000000",
    "0000011111111100000",
    "0000111111111110000",
    "0001111111111111000",
    "0011111111111111100",
    "0011111111111111100",
    "1111111111111111111",
  ],
  PREPRE: [
    "0000000001000000000",
    "0000000001000000000",
    "0000000011100000000",
    "0000000111110000000",
    "0000001111111000000",
    "0000011111111100000",
    "1111111111111111111",
    "0000011111111100000",
    "0000001111111000000",
    "0000000111110000000",
    "0000000011100000000",
    "0000000001000000000",
    "0000000001000000000",
  ],
  POST: [
    "0000000000000000000",
    "0000000000000000000",
    "0000000000000000000",
    "0000000111110000000",
    "0000011111111100000",
    "0000111111111110000",
    "0001111111111111000",
    "0011111111111111100",
    "0011111111111111100",
    "0011111111111111100",
    "0011111111111111100",
    "0011111111111111100",
    "1111111111111111111",
  ],
  POSTPOST: [
    "0000011111000000100",
    "0001111110000001110",
    "0011111100000000100",
    "0111111000000000000",
    "1111110000000000000",
    "1111110000000000000",
    "1111110000000000000",
    "1111111000000000000",
    "0111111100000000000",
    "0011111110000001000",
    "0001111111100010000",
    "0000111111111000000",
    "0000011111110000000",
  ],
  CLOSED: [
    "0000001111110000000",
    "0000111111100000000",
    "0001111111000000000",
    "0011111110000000000",
    "0111111100000000000",
    "1111111000000000000",
    "1111111000000000000",
    "1111111000000000000",
    "0111111100000000001",
    "0011111110000000011",
    "0001111111000000110",
    "0000111111110011100",
    "0000001111111110000",
  ],
});

function fontFor() { return SCREEN_FONT; }
function clamp(value, minimum = 0, maximum = 1) { return Math.max(minimum, Math.min(maximum, Number(value) || 0)); }

const GLYPH_MATRIX_CACHE = new Map();

function matrixTextScale(_fontSize) { return { pitch: 2, activeDot: 1 }; }

function glyphMatrix(font, character) {
  const cacheKey = `${font.names.fontFamily?.en || "matrix"}:${character}`;
  if (GLYPH_MATRIX_CACHE.has(cacheKey)) return GLYPH_MATRIX_CACHE.get(cacheKey);
  const glyph = font.charToGlyph(character);
  const pathData = glyph.getPath(0, 0, 1000);
  const cells = [];
  let contour = [];
  const finishContour = () => {
    if (!contour.length) return;
    const xs = contour.map((point) => point.x).filter(Number.isFinite);
    const ys = contour.map((point) => point.y).filter(Number.isFinite);
    if (xs.length && ys.length) {
      const centerX = (Math.min(...xs) + Math.max(...xs)) / 2;
      const centerY = (Math.min(...ys) + Math.max(...ys)) / 2;
      const column = Math.round(centerX / 100) - 1;
      const row = Math.round((centerY + 650) / 100);
      if (column >= 0 && row >= 0 && row < 7) cells.push({ column, row });
    }
    contour = [];
  };
  for (const command of pathData.commands) {
    if (command.type === "M") finishContour();
    if (Number.isFinite(command.x) && Number.isFinite(command.y)) contour.push({ x: command.x, y: command.y });
    if (command.type === "Z") finishContour();
  }
  finishContour();
  const result = {
    advance: Math.max(1, Math.round(font.getAdvanceWidth(character, 1000, { kerning: false }) / 100)),
    cells,
  };
  GLYPH_MATRIX_CACHE.set(cacheKey, result);
  return result;
}

function matrixTextWidth(font, text, fontSize) {
  const scale = matrixTextScale(fontSize);
  return [...String(text)].reduce((width, character) => width + glyphMatrix(font, character).advance * scale.pitch, 0);
}

function dot(x, y, size, color, _style, opacity = 1) {
  const opacityAttribute = opacity < 1 ? ` opacity="${Number(opacity.toFixed(3))}"` : "";
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${color}"${opacityAttribute}/>`;
}

function matrixCoordinate(value, pitch, origin = 1) {
  return origin + Math.round((value - origin) / pitch) * pitch;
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

function chartDots(quote, layout, palette, options = {}) {
  const series = Array.isArray(quote?.series)
    ? quote.series.filter((point) => Number.isFinite(point?.time) && Number.isFinite(point?.price)) : [];
  if (series.length < 2 || layout.chartColumns <= 0) return "";
  const revealColumns = Math.max(1, Math.round(layout.chartColumns * clamp(options.reveal ?? 1)));
  const prices = series.map((point) => point.price);
  let minimum = Math.min(...prices);
  let maximum = Math.max(...prices);
  if (maximum <= minimum) { minimum -= 0.01; maximum += 0.01; }
  const cells = [];
  for (let column = 0; column < revealColumns; column += 1) {
    const sourceIndex = Math.round(column * (series.length - 1) / Math.max(1, layout.chartColumns - 1));
    const point = series[sourceIndex];
    const row = Math.round((maximum - point.price) / (maximum - minimum) * (layout.chartRows - 1));
    cells.push({ column, row, time: point.time });
  }
  const line = new Set();
  cells.slice(1).forEach((cell, index) => rasterLine(cells[index].column, cells[index].row, cell.column, cell.row, line));
  line.add(`${cells[0].column},${cells[0].row}`);
  const accent = options.pulse ? palette.foreground
    : quote?.changePercent > 0 ? palette.up : quote?.changePercent < 0 ? palette.down : palette.neutral;
  const markup = [];
  if (options.showExtendedHours !== false) {
    const regularStart = Number(quote?.regularStart);
    const regularEnd = Number(quote?.regularEnd);
    if (Number.isFinite(regularStart) && Number.isFinite(regularEnd)) {
      for (const cell of cells) {
        if (cell.time < regularStart || cell.time > regularEnd) {
          for (let row = 0; row < layout.chartRows; row += 1) {
            markup.push(dot(1 + cell.column * layout.pitch, 1 + row * layout.pitch, 1, palette.extended, options.matrixFont, 0.58));
          }
        }
      }
    }
  }
  for (const coordinate of line) {
    const [column, row] = coordinate.split(",").map(Number);
    markup.push(dot(1 + column * layout.pitch, 1 + row * layout.pitch, layout.activeDot, accent, options.matrixFont, options.activeOpacity));
  }
  return markup.join("");
}

function textMetrics(font, text, fontSize) {
  const scale = matrixTextScale(fontSize);
  return { height: 6 * scale.pitch + scale.activeDot, width: matrixTextWidth(font, text, fontSize) };
}

function matrixTextMarkup(font, text, x, height, fontSize, color, opacity = 1) {
  if (!text) return "";
  const scale = matrixTextScale(fontSize);
  const matrixRows = Math.max(7, Math.floor((height - 2) / scale.pitch) + 1);
  const startY = 1 + Math.floor((matrixRows - 7) / 2) * scale.pitch;
  const output = [];
  let cursorX = matrixCoordinate(x, scale.pitch);
  for (const character of String(text)) {
    const glyph = glyphMatrix(font, character);
    glyph.cells.forEach((cell) => output.push(dot(
      cursorX + cell.column * scale.pitch,
      startY + cell.row * scale.pitch,
      scale.activeDot,
      color,
      "screen",
      opacity,
    )));
    cursorX += glyph.advance * scale.pitch;
  }
  return output.join("");
}

function matrixTriangle(direction, x, centerY, layout, color, matrixFont, opacity = 1) {
  const patterns = {
    up: ["0001000", "0011100", "0111110", "1111111"],
    down: ["1111111", "0111110", "0011100", "0001000"],
    neutral: ["1000", "1100", "1110", "1111", "1110", "1100", "1000"],
  };
  const pattern = patterns[direction] || patterns.neutral;
  const patternHeight = (pattern.length - 1) * layout.pitch + layout.activeDot;
  const startX = matrixCoordinate(x, layout.pitch);
  const startY = matrixCoordinate(centerY - patternHeight / 2, layout.pitch);
  const markup = [];
  pattern.forEach((row, rowIndex) => [...row].forEach((cell, columnIndex) => {
    if (cell === "1") markup.push(dot(startX + columnIndex * layout.pitch, startY + rowIndex * layout.pitch, layout.activeDot, color, matrixFont, opacity));
  }));
  return markup.join("");
}

function isAlwaysOpenInstrument(quote) {
  if (!quote) return false;
  const type = String(quote.instrumentType || "").trim().toUpperCase();
  const exchange = String(quote.exchange || "").trim().toUpperCase();
  return quote.is24x7 === true || quote.tradesContinuously === true
    || type === "CRYPTOCURRENCY" || exchange === "CCC";
}

function marketStatusState(quote) {
  if (!quote || isAlwaysOpenInstrument(quote)) return null;
  const state = String(quote.marketState || "").trim().toUpperCase();
  return Object.hasOwn(MARKET_STATUS_PATTERNS, state) ? state : null;
}

function quoteWithMarketStatePreview(quote, index, enabled) {
  if (!enabled || !quote) return quote;
  const normalizedIndex = Math.abs(Math.trunc(Number(index) || 0)) % MARKET_STATE_PREVIEW_SEQUENCE.length;
  return {
    ...(quote || {}),
    marketState: MARKET_STATE_PREVIEW_SEQUENCE[normalizedIndex],
    instrumentType: "DEMO",
    exchange: "DEMO",
    is24x7: false,
    tradesContinuously: false,
  };
}

function matrixMarketStatus(quote, layout, matrixFont, opacity = 1, originX = 1) {
  const state = marketStatusState(quote);
  if (!state || layout.chartColumns <= 0) return "";
  const pattern = MARKET_STATUS_PATTERNS[state];
  const patternColumns = Math.max(...pattern.map((row) => row.length));
  const startColumn = Math.max(0, Math.floor((layout.chartColumns - patternColumns) / 2));
  const startRow = Math.max(0, Math.floor((layout.chartRows - pattern.length) / 2));
  const output = [];
  pattern.forEach((row, rowIndex) => [...row].forEach((cell, columnIndex) => {
    if (cell === "1") output.push(dot(
      originX + (startColumn + columnIndex) * layout.pitch,
      1 + (startRow + rowIndex) * layout.pitch,
      layout.activeDot,
      MARKET_STATUS_COLORS[state],
      matrixFont,
      opacity,
    ));
  }));
  return `<g class="market-status-indicator" data-market-state="${state}">${output.join("")}</g>`;
}

function matrixSeparator(style, x, centerY, layout, color, matrixFont, opacity = 1) {
  const patterns = {
    diamond: ["010", "101", "010"],
    dots: ["1", "0", "1", "0", "1"],
    bar: ["1", "1", "1", "1", "1"],
    blank: [],
  };
  const pattern = patterns[style] || patterns.diamond;
  if (!pattern.length) return "";
  const height = (pattern.length - 1) * layout.pitch + layout.activeDot;
  const startX = matrixCoordinate(x, layout.pitch);
  const startY = matrixCoordinate(centerY - height / 2, layout.pitch);
  const output = [];
  pattern.forEach((row, rowIndex) => [...row].forEach((cell, columnIndex) => {
    if (cell === "1") output.push(dot(startX + columnIndex * layout.pitch, startY + rowIndex * layout.pitch, layout.activeDot, color, matrixFont, opacity));
  }));
  return output.join("");
}

function matrixBlockCursor(x, centerY, layout, color, opacity = 1) {
  const columns = 5;
  const rows = 7;
  const width = (columns - 1) * layout.pitch + layout.activeDot;
  const height = (rows - 1) * layout.pitch + layout.activeDot;
  const startX = matrixCoordinate(x, layout.pitch);
  const startY = matrixCoordinate(centerY - height / 2, layout.pitch);
  const output = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      output.push(dot(
        startX + column * layout.pitch,
        startY + row * layout.pitch,
        layout.activeDot,
        color,
        "screen",
        opacity,
      ));
    }
  }
  return `<g id="wipeCursor">${output.join("")}</g>`;
}

function baseLayout(width, height, graphMode = "fixed") {
  const pitch = 2;
  const activeDot = 1;
  const chartColumns = graphMode === "hidden" ? 0 : 19;
  const chartRows = Math.max(3, Math.floor((height - 2) / pitch) + 1);
  const textStart = chartColumns ? 1 + chartColumns * pitch : 1;
  return { width, height, pitch, activeDot, chartColumns, chartRows, textStart };
}

function layoutTicker(width, height, font, prefix, metric, graphMode = "fixed", options = {}) {
  const base = baseLayout(width, height, graphMode);
  let chartColumns = base.chartColumns;
  let textStart = base.textStart;
  const fontSize = 20;
  const indicatorWidth = 6 * base.pitch + base.activeDot;
  const gap = 2;
  const fits = () => {
    const prefixWidth = textMetrics(font, prefix, fontSize).width;
    const metricWidth = textMetrics(font, metric, fontSize).width;
    return { textStart, prefixWidth, metricWidth, total: textStart + prefixWidth + gap + indicatorWidth + gap + metricWidth + 2 };
  };
  let measurements = fits();
  if (measurements.total > width && chartColumns && !options.fixedCompanionWidth) {
    chartColumns = Math.max(12, Math.floor(chartColumns * 0.72));
    textStart = 1 + chartColumns * base.pitch;
    measurements = fits();
  }
  return { ...base, chartColumns, textStart, fontSize, indicatorWidth, gap, ...measurements };
}

function directionFor(quote) { return quote?.changePercent > 0 ? "up" : quote?.changePercent < 0 ? "down" : "neutral"; }
function accentFor(palette, direction, pulse) { return pulse ? palette.foreground : palette[direction]; }

function normalizeItem(item = {}, options = {}) {
  const quote = item.quote || options.quote || null;
  const symbol = String(item.symbol || options.symbol || quote?.symbol || "WT").toUpperCase();
  const rawMetric = item.metric ?? (options.showPercentage !== false ? (options.percent || "0.00%") : (options.price || "-"));
  return { quote, symbol, metric: String(rawMetric).replace(/^[+-]/, "") };
}

function quoteParts(item, layout, font, palette, options = {}) {
  const prefix = `${options.showTitle ? "WT " : ""}${item.symbol}`;
  const direction = directionFor(item.quote);
  const accent = accentFor(palette, direction, options.pulse);
  const prefixX = layout.textStart;
  const prefixMarkup = matrixTextMarkup(font, prefix, prefixX, layout.height, layout.fontSize, palette.foreground, options.activeOpacity);
  const indicatorX = 1 + Math.ceil((prefixX + layout.prefixWidth + layout.gap - 1) / layout.pitch) * layout.pitch;
  const indicatorMarkup = matrixTriangle(direction, indicatorX, Math.floor(layout.height / 2), layout, accent, options.matrixFont, options.activeOpacity);
  const metricX = indicatorX + layout.indicatorWidth + layout.gap;
  const metricMarkup = matrixTextMarkup(font, item.metric, metricX, layout.height, layout.fontSize, accent, options.activeOpacity);
  return { prefixMarkup, indicatorMarkup, metricMarkup };
}

function quoteMarkup(item, layout, font, palette, options = {}) {
  const parts = quoteParts(item, layout, font, palette, options);
  return `${parts.prefixMarkup}${parts.indicatorMarkup}${parts.metricMarkup}`;
}

function companionMarkup(item, layout, palette, options = {}) {
  if (options.companionDisplay === "market-status") {
    return matrixMarketStatus(item.quote, layout, options.matrixFont, options.activeOpacity);
  }
  return options.includeGraph === false ? "" : chartDots(item.quote, layout, palette, options);
}

function layerMarkup(item, layout, font, palette, options = {}) {
  return `${companionMarkup(item, layout, palette, options)}${quoteMarkup(item, layout, font, palette, options)}`;
}

function fixedQuoteMarkup(item, layout, font, palette, options = {}) {
  const parts = quoteParts(item, layout, font, palette, options);
  return `${companionMarkup(item, layout, palette, options)}${parts.prefixMarkup}${parts.indicatorMarkup}`;
}

function metricMarkup(item, layout, font, palette, options = {}) {
  return quoteParts(item, layout, font, palette, options).metricMarkup;
}

function widestMetric(items, symbol, font, height, fallback) {
  const fontSize = 20;
  return items
    .filter((item) => item.symbol === symbol)
    .reduce((widest, item) => (
      textMetrics(font, item.metric, fontSize).width > textMetrics(font, widest, fontSize).width
        ? item.metric
        : widest
    ), fallback);
}

function backgroundMarkup(width, height, layout, palette, matrixFont, opacity) {
  const backgroundDot = dot(1, 1, 1, palette.matrix, matrixFont, opacity);
  return `<defs><pattern id="matrixBackground" width="${layout.pitch}" height="${layout.pitch}" patternUnits="userSpaceOnUse">${backgroundDot}</pattern></defs><rect width="${width}" height="${height}" fill="url(#matrixBackground)"/>`;
}

function dissolveMasks(width, height, pitch, progress) {
  const selected = [];
  const rejected = [];
  const threshold = Math.round(clamp(progress) * 100);
  for (let row = 0; row < Math.ceil(height / pitch); row += 1) {
    for (let column = 0; column < Math.ceil(width / pitch); column += 1) {
      const hash = (column * 37 + row * 61 + column * row * 17) % 100;
      const rectangle = `<rect x="${column * pitch}" y="${row * pitch}" width="${pitch}" height="${pitch}" fill="white"/>`;
      (hash < threshold ? selected : rejected).push(rectangle);
    }
  }
  return `<mask id="newDots" maskUnits="userSpaceOnUse"><rect width="${width}" height="${height}" fill="black"/>${selected.join("")}</mask><mask id="oldDots" maskUnits="userSpaceOnUse"><rect width="${width}" height="${height}" fill="black"/>${rejected.join("")}</mask>`;
}

function separatorWidth(style, layout) {
  if (style === "blank") return layout.pitch * 5;
  if (style === "dots" || style === "bar") return layout.pitch * 3;
  return layout.pitch * 5;
}

function tapeItemMarkup(item, x, layout, font, palette, options = {}) {
  const fontSize = 20;
  const prefix = `${options.showTitle ? "WT " : ""}${item.symbol}`;
  const prefixWidth = textMetrics(font, prefix, fontSize).width;
  const metricWidth = textMetrics(font, item.metric, fontSize).width;
  const gap = layout.pitch;
  const statusLayout = baseLayout(335, layout.height, "fixed");
  const showMarketStatus = options.companionDisplay === "market-status" && Boolean(marketStatusState(item.quote));
  const companionAdvance = showMarketStatus ? statusLayout.chartColumns * layout.pitch : 0;
  const indicatorWidth = 6 * layout.pitch + layout.activeDot;
  const direction = directionFor(item.quote);
  const accent = accentFor(palette, direction, options.pulse);
  const companion = showMarketStatus
    ? matrixMarketStatus(item.quote, statusLayout, options.matrixFont, options.activeOpacity, x)
    : "";
  const prefixX = x + companionAdvance;
  const prefixMarkup = matrixTextMarkup(font, prefix, prefixX, layout.height, fontSize, palette.foreground, options.activeOpacity);
  const indicatorX = 1 + Math.ceil((prefixX + prefixWidth + gap - 1) / layout.pitch) * layout.pitch;
  const indicator = matrixTriangle(direction, indicatorX, Math.floor(layout.height / 2), layout, accent, options.matrixFont, options.activeOpacity);
  const metricX = indicatorX + indicatorWidth + gap;
  const metricMarkup = matrixTextMarkup(font, item.metric, metricX, layout.height, fontSize, accent, options.activeOpacity);
  const separatorX = 1 + Math.ceil((metricX + metricWidth + gap - 1) / layout.pitch) * layout.pitch;
  const separator = matrixSeparator(options.separator, separatorX, Math.floor(layout.height / 2), layout, palette.matrix, options.matrixFont, Math.min(1, options.activeOpacity * 0.85));
  const endX = separatorX + separatorWidth(options.separator, layout);
  return { markup: `${companion}${prefixMarkup}${indicator}${metricMarkup}${separator}`, width: Math.ceil((endX - x) / layout.pitch) * layout.pitch };
}

function renderTape(options, items, layout, font, palette, common) {
  const measured = items.map((item) => tapeItemMarkup(item, 0, layout, font, palette, common));
  const totalWidth = Math.max(layout.pitch, measured.reduce((sum, value) => sum + value.width, 0));
  const offset = (Math.max(0, Number(options.tapeOffsetCells) || 0) * layout.pitch) % totalWidth;
  const leadingPosition = options.scrollDirection === "right" ? (totalWidth - offset) % totalWidth : offset;
  let leadingIndex = 0;
  let accumulated = 0;
  for (let index = 0; index < measured.length; index += 1) {
    accumulated += measured[index].width;
    if (leadingPosition < accumulated) { leadingIndex = index; break; }
  }
  const graph = layout.chartColumns ? chartDots(items[leadingIndex]?.quote, layout, palette, common) : "";
  const start = options.scrollDirection === "right" ? layout.textStart - totalWidth + offset : layout.textStart - offset;
  const cycles = [];
  for (let cycle = -1; cycle <= 2; cycle += 1) {
    let x = start + cycle * totalWidth;
    items.forEach((item) => {
      const rendered = tapeItemMarkup(item, x, layout, font, palette, common);
      cycles.push(rendered.markup);
      x += rendered.width;
    });
  }
  return `${graph}<g clip-path="url(#textClip)">${cycles.join("")}</g>`;
}

function buildTapeStrip(options = {}) {
  const height = Math.max(20, Math.round(Number(options.height) || 40));
  const font = fontFor();
  const palette = PALETTES[options.theme === "light" ? "light" : "dark"];
  const brightness = BRIGHTNESS[options.brightness] || BRIGHTNESS.standard;
  const layout = baseLayout(335, height, "hidden");
  const rawItems = Array.isArray(options.items) && options.items.length ? options.items : [options];
  const items = rawItems.map((item) => normalizeItem(item, options));
  const common = {
    matrixFont: "screen",
    showTitle: Boolean(options.showTitle),
    companionDisplay: options.companionDisplay === "price-chart" ? "price-chart" : "market-status",
    activeOpacity: brightness.active,
    pulse: Boolean(options.pulse),
    separator: options.separator || "diamond",
  };
  const measured = items.map((item) => tapeItemMarkup(item, 0, layout, font, palette, common));
  const width = Math.max(layout.pitch, measured.reduce((sum, value) => sum + value.width, 0));
  let x = 1;
  const markup = [];
  items.forEach((item) => {
    const rendered = tapeItemMarkup(item, x, layout, font, palette, common);
    markup.push(rendered.markup);
    x += rendered.width;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="geometricPrecision">${markup.join("")}</svg>`;
  return { svg, width, height, pitch: layout.pitch };
}

function renderAnimatedDeskBandSvg(options = {}) {
  const width = Math.max(120, Math.round(Number(options.width) || 335));
  const height = Math.max(20, Math.round(Number(options.height) || 40));
  const matrixFont = "screen";
  const font = fontFor();
  const palette = PALETTES[options.theme === "light" ? "light" : "dark"];
  const brightness = BRIGHTNESS[options.brightness] || BRIGHTNESS.standard;
  const mode = options.mode === "tape" ? "tape" : "rotate";
  const companionDisplay = options.companionDisplay === "price-chart" ? "price-chart" : "market-status";
  const requestedGraphMode = ["fixed", "animated", "hidden"].includes(options.graphMode) ? options.graphMode : "fixed";
  const rawItems = Array.isArray(options.items) && options.items.length ? options.items : [options];
  const items = rawItems.map((item) => normalizeItem(item, options));
  const current = normalizeItem(options.current || items[0], options);
  const next = normalizeItem(options.next || current, options);
  const layoutItems = [...items, current, next];
  const progress = clamp(options.progress);
  const pulse = Boolean(options.pulse);
  const reveal = companionDisplay === "price-chart" && requestedGraphMode === "animated" ? clamp(options.graphReveal ?? 1) : 1;
  const layoutModeFor = (item) => {
    if (mode === "tape") return "hidden";
    if (companionDisplay === "price-chart") return requestedGraphMode;
    return marketStatusState(item.quote) ? "fixed" : "hidden";
  };
  const currentLayoutMode = layoutModeFor(current);
  const nextLayoutMode = layoutModeFor(next);
  const graphLayout = baseLayout(width, height, mode === "tape" ? "hidden" : currentLayoutMode);
  const currentPrefix = `${options.showTitle ? "WT " : ""}${current.symbol}`;
  const nextPrefix = `${options.showTitle ? "WT " : ""}${next.symbol}`;
  const currentLayoutMetric = widestMetric(layoutItems, current.symbol, font, height, current.metric);
  const nextLayoutMetric = widestMetric(layoutItems, next.symbol, font, height, next.metric);
  const layoutOptions = { fixedCompanionWidth: companionDisplay === "market-status" };
  const currentLayout = layoutTicker(width, height, font, currentPrefix, currentLayoutMetric, currentLayoutMode, layoutOptions);
  const nextLayout = layoutTicker(width, height, font, nextPrefix, nextLayoutMetric, nextLayoutMode, layoutOptions);
  const common = {
    matrixFont,
    showTitle: Boolean(options.showTitle),
    companionDisplay,
    showExtendedHours: options.showExtendedHours !== false,
    activeOpacity: brightness.active,
    pulse,
    reveal,
    separator: options.separator || "diamond",
  };
  const background = backgroundMarkup(width, height, currentLayout, palette, matrixFont, brightness.background);
  const clipStart = graphLayout.textStart;
  let definitions = `<clipPath id="panelClip"><rect width="${width}" height="${height}"/></clipPath><clipPath id="textClip"><rect x="${clipStart}" width="${width - clipStart}" height="${height}"/></clipPath>`;
  let content;

  if (mode === "tape") {
    content = renderTape(options, items, graphLayout, font, palette, common);
  } else {
    const oldLayer = layerMarkup(current, currentLayout, font, palette, common);
    const newLayer = layerMarkup(next, nextLayout, font, palette, common);
    const transition = options.transition || "instant";
    const metricOnly = transition === "vertical" && current.symbol === next.symbol;
    if (metricOnly && progress > 0 && progress < 1) {
      const rows = Math.ceil(height / currentLayout.pitch);
      const movedRows = Math.round(rows * progress);
      const travel = rows * currentLayout.pitch;
      const fixedLayer = fixedQuoteMarkup(current, currentLayout, font, palette, common);
      const oldMetric = metricMarkup(current, currentLayout, font, palette, common);
      const newMetric = metricMarkup(next, nextLayout, font, palette, common);
      content = `${fixedLayer}<g id="metricTransition" clip-path="url(#panelClip)"><g transform="translate(0 ${-movedRows * currentLayout.pitch})">${oldMetric}</g><g transform="translate(0 ${travel - movedRows * currentLayout.pitch})">${newMetric}</g></g>`;
    } else if (transition === "vertical" && progress > 0 && progress < 1) {
      const rows = Math.ceil(height / currentLayout.pitch);
      const movedRows = Math.round(rows * progress);
      const travel = rows * currentLayout.pitch;
      content = `<g clip-path="url(#panelClip)"><g transform="translate(0 ${-movedRows * currentLayout.pitch})">${oldLayer}</g><g transform="translate(0 ${travel - movedRows * currentLayout.pitch})">${newLayer}</g></g>`;
    } else if (transition === "wipe" && progress > 0 && progress < 1) {
      const wipeWidth = Math.min(width, Math.max(currentLayout.total, nextLayout.total));
      const columns = Math.ceil(wipeWidth / currentLayout.pitch);
      const boundary = Math.round(columns * progress) * currentLayout.pitch;
      const cursorWidth = 4 * currentLayout.pitch + currentLayout.activeDot;
      const cursorX = Math.max(1, Math.min(wipeWidth - cursorWidth, boundary - cursorWidth));
      const cursor = matrixBlockCursor(cursorX, height / 2, currentLayout, palette.foreground, brightness.active);
      definitions += `<clipPath id="newWipe"><rect width="${boundary}" height="${height}"/></clipPath><clipPath id="oldWipe"><rect x="${boundary}" width="${Math.max(0, width - boundary)}" height="${height}"/></clipPath>`;
      content = `<g clip-path="url(#oldWipe)">${oldLayer}</g><g clip-path="url(#newWipe)">${newLayer}</g>${cursor}`;
    } else if (transition === "dissolve" && progress > 0 && progress < 1) {
      definitions += dissolveMasks(width, height, currentLayout.pitch, progress);
      content = `<g mask="url(#oldDots)">${oldLayer}</g><g mask="url(#newDots)">${newLayer}</g>`;
    } else {
      content = progress >= 1
        ? layerMarkup(next, nextLayout, font, palette, common)
        : layerMarkup(current, currentLayout, font, palette, common);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="geometricPrecision"><defs>${definitions}</defs>${background}${content}</svg>`;
}

function renderDeskBandSvg(options = {}) {
  return renderAnimatedDeskBandSvg({ ...options, mode: "rotate", transition: "instant", progress: 0 });
}

module.exports = {
  FONT_PATHS,
  buildTapeStrip,
  fontFor,
  layoutTicker,
  marketStatusState,
  matrixSeparator,
  matrixBlockCursor,
  matrixMarketStatus,
  matrixTriangle,
  quoteWithMarketStatePreview,
  renderAnimatedDeskBandSvg,
  renderDeskBandSvg,
  isAlwaysOpenInstrument,
};
