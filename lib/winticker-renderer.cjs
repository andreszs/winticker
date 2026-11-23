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
  dark: { foreground: "#f4f7fb", matrix: "#8e9aa8", extended: "#7192ad", session: "#ffbd5d", up: "#42d986", down: "#ff5f72", neutral: "#a5adb8", alert: "#ffd54a", alertAlt: "#5ce1e6", error: "#ffbd5d" },
  light: { foreground: "#11151c", matrix: "#596270", extended: "#587590", session: "#a85d00", up: "#087f5b", down: "#c92f4d", neutral: "#66707d", alert: "#9a6300", alertAlt: "#006e8a", error: "#a85d00" },
});
const STANDARD_BRIGHTNESS = Object.freeze({ background: 0.16, active: 1 });
const MARKET_STATUS_DOT_COLORS = Object.freeze({
  c: "#78e4c7",
  y: "#f1c73c",
  o: "#f1922c",
  r: "#f1653a",
  m: "#d44275",
  p: "#9257d4",
  b: "#95bbf2",
});
const MARKET_STATUS_COLUMNS = 13;
const DOT_HALO_OPACITY = 0.18;
const TAPE_QUOTE_GAP_COLUMNS = 5;
const ERROR_WARNING_COLOR = "#FFD23F";
const GRID_REFERENCE_PITCH = 2;
const GRID_DOT_SIZE = 1;
const MARKET_STATUS_PATTERNS = Object.freeze({
  REGULAR: [
    ".........",
    ".........",
    "...ccc...",
    "...ccc...",
    "...ccc...",
    ".........",
    ".........",
  ],
  PRE: [
    ".........",
    "....y....",
    "y...y...y",
    ".y.....y.",
    "...ooo...",
    "..ooooo..",
    "rrrrrrrrr",
  ],
  PREPRE: [
    ".o..o..o.",
    ".........",
    "...yyy...",
    ".o.yyy.o.",
    "...yyy...",
    ".........",
    ".o..o..o.",
  ],
  POST: [
    ".........",
    "...rrr...",
    "..rrrrr..",
    ".rrrrrrr.",
    "mmmmmmmmm",
    ".p.p.p.p.",
    ".........",
  ],
  POSTPOST: [
    "...bbb...",
    "..bb.....",
    ".bb...y..",
    ".bb..yyy.",
    ".bb...y..",
    "..bb.....",
    "...bbb...",
  ],
  CLOSED: [
    "....bbb..",
    "...bb....",
    "..bb.....",
    "..bb.....",
    "..bb.....",
    "...bb....",
    "....bbb..",
  ],
});
const ALERT_BELL_PATTERN = Object.freeze([
  "...111...",
  "..11111..",
  "..11111..",
  ".1111111.",
  ".1111111.",
  "....1....",
  "...111...",
]);
const ERROR_WARNING_PATTERN = Object.freeze([
  "....1....",
  "...111...",
  "...1.1...",
  "..11.11..",
  ".1111111.",
  ".111.111.",
  "111111111",
]);

function fontFor() { return SCREEN_FONT; }
function clamp(value, minimum = 0, maximum = 1) { return Math.max(minimum, Math.min(maximum, Number(value) || 0)); }

function computeGridMetrics(width, height, dpiScale = 1) {
  const physicalWidth = Math.max(0, Math.round(Number(width) || 0));
  const physicalHeight = Math.max(0, Math.round(Number(height) || 0));
  // DPI is deliberately centralized here. The current visual design keeps its
  // two-physical-pixel pitch at every scale; a future policy can change it here
  // without teaching the native host how to calculate a grid.
  const normalizedDpiScale = Number.isFinite(Number(dpiScale)) && Number(dpiScale) > 0 ? Number(dpiScale) : 1;
  const pitch = GRID_REFERENCE_PITCH;
  const originX = 0;
  const originY = 0;
  const dotSize = GRID_DOT_SIZE;
  const dotOffsetX = Math.floor((pitch - dotSize + 1) / 2);
  const dotOffsetY = Math.floor((pitch - dotSize + 1) / 2);
  const cols = Math.floor((physicalWidth - originX) / pitch);
  const rows = Math.floor((physicalHeight - originY) / pitch);
  return {
    width: physicalWidth,
    height: physicalHeight,
    dpiScale: normalizedDpiScale,
    pitch,
    originX,
    originY,
    dotOffsetX,
    dotOffsetY,
    dotSize,
    cols,
    rows,
    remainderX: physicalWidth - originX - cols * pitch,
    remainderY: physicalHeight - originY - rows * pitch,
  };
}

function gridDotX(grid, column) { return grid.originX + grid.dotOffsetX + column * grid.pitch; }
function gridDotY(grid, row) { return grid.originY + grid.dotOffsetY + row * grid.pitch; }

function serializeGridMetrics(grid) {
  return [
    1,
    grid.width,
    grid.height,
    grid.pitch,
    grid.originX,
    grid.originY,
    grid.dotOffsetX,
    grid.dotOffsetY,
    grid.dotSize,
    grid.cols,
    grid.rows,
    grid.remainderX,
    grid.remainderY,
  ].join("\t");
}

const GLYPH_MATRIX_CACHE = new Map();

function matrixTextScale(_fontSize, grid = computeGridMetrics(0, 0)) {
  return {
    pitch: grid.pitch,
    activeDot: grid.dotSize,
    dotOriginX: gridDotX(grid, 0),
    dotOriginY: gridDotY(grid, 0),
  };
}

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

function matrixTextWidth(font, text, fontSize, grid) {
  const scale = matrixTextScale(fontSize, grid);
  return [...String(text)].reduce((width, character) => width + glyphMatrix(font, character).advance * scale.pitch, 0);
}

function dot(x, y, size, color, _style, opacity = 1) {
  const opacityAttribute = opacity < 1 ? ` opacity="${Number(opacity.toFixed(3))}"` : "";
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${color}"${opacityAttribute}/>`;
}

function dotHaloDefinition(width, height) {
  const halo = DOT_HALO_OPACITY;
  return `<filter id="dotHalo" filterUnits="userSpaceOnUse" x="-1" y="-1" width="${width + 2}" height="${height + 2}" color-interpolation-filters="sRGB"><feConvolveMatrix in="SourceGraphic" order="3" kernelMatrix="${halo} ${halo} ${halo} ${halo} 0 ${halo} ${halo} ${halo} ${halo}" divisor="1" bias="0" targetX="1" targetY="1" edgeMode="none" preserveAlpha="false" result="dotHaloLayer"/><feMerge><feMergeNode in="dotHaloLayer"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
}

function dotHaloMarkup(content) {
  return `<g class="active-dot-halo" filter="url(#dotHalo)">${content}</g>`;
}

function matrixCoordinate(value, pitch, origin = 1) {
  return origin + Math.round((value - origin) / pitch) * pitch;
}

function textMetrics(font, text, fontSize, grid) {
  const scale = matrixTextScale(fontSize, grid);
  return { height: 6 * scale.pitch + scale.activeDot, width: matrixTextWidth(font, text, fontSize, grid) };
}

function matrixTextMarkup(font, text, x, height, fontSize, color, opacity = 1, grid) {
  if (!text) return "";
  const scale = matrixTextScale(fontSize, grid);
  const matrixRows = Math.max(7, grid?.rows ?? Math.floor(height / scale.pitch));
  const startY = scale.dotOriginY + Math.floor((matrixRows - 7) / 2) * scale.pitch;
  const output = [];
  let cursorX = matrixCoordinate(x, scale.pitch, scale.dotOriginX);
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
  const startX = matrixCoordinate(x, layout.pitch, layout.dotOriginX ?? 1);
  const startY = matrixCoordinate(centerY - patternHeight / 2, layout.pitch, layout.dotOriginY ?? 1);
  const markup = [];
  pattern.forEach((row, rowIndex) => [...row].forEach((cell, columnIndex) => {
    if (cell === "1") markup.push(dot(startX + columnIndex * layout.pitch, startY + rowIndex * layout.pitch, layout.activeDot, color, matrixFont, opacity));
  }));
  return markup.join("");
}

function marketStatusState(quote) {
  const state = String(quote?.marketState || "").trim().toUpperCase();
  return Object.hasOwn(MARKET_STATUS_PATTERNS, state) ? state : null;
}

function matrixMarketStatus(quote, layout, matrixFont, opacity = 1, originX = layout.dotOriginX ?? 1) {
  const state = marketStatusState(quote);
  if (!state || layout.companionColumns <= 0) return "";
  const pattern = MARKET_STATUS_PATTERNS[state];
  const patternColumns = Math.max(...pattern.map((row) => row.length));
  const startColumn = Math.max(0, Math.floor((layout.companionColumns - patternColumns) / 2));
  const startRow = Math.max(0, Math.floor((layout.companionRows - pattern.length) / 2));
  const output = [];
  pattern.forEach((row, rowIndex) => [...row].forEach((cell, columnIndex) => {
    const color = MARKET_STATUS_DOT_COLORS[cell];
    if (color) output.push(dot(
      originX + (startColumn + columnIndex) * layout.pitch,
      (layout.dotOriginY ?? 1) + (startRow + rowIndex) * layout.pitch,
      layout.activeDot,
      color,
      matrixFont,
      opacity,
    ));
  }));
  return `<g class="market-status-indicator" data-market-state="${state}">${output.join("")}</g>`;
}

function matrixAlertBell(layout, matrixFont, color, opacity = 1, originX = layout.dotOriginX ?? 1) {
  if (layout.companionColumns <= 0) return "";
  const columns = Math.max(...ALERT_BELL_PATTERN.map((row) => row.length));
  const startColumn = Math.max(0, Math.floor((layout.companionColumns - columns) / 2));
  const startRow = Math.max(0, Math.floor((layout.companionRows - ALERT_BELL_PATTERN.length) / 2));
  const output = [];
  ALERT_BELL_PATTERN.forEach((row, rowIndex) => [...row].forEach((cell, columnIndex) => {
    if (cell === "1") output.push(dot(
      originX + (startColumn + columnIndex) * layout.pitch,
      (layout.dotOriginY ?? 1) + (startRow + rowIndex) * layout.pitch,
      layout.activeDot,
      color,
      matrixFont,
      opacity,
    ));
  }));
  return `<g class="price-alert-bell">${output.join("")}</g>`;
}

function matrixErrorWarning(layout, matrixFont, opacity = 1, originX = layout.dotOriginX ?? 1) {
  if (layout.companionColumns <= 0) return "";
  const columns = Math.max(...ERROR_WARNING_PATTERN.map((row) => row.length));
  const startColumn = Math.max(0, Math.floor((layout.companionColumns - columns) / 2));
  const startRow = Math.max(0, Math.floor((layout.companionRows - ERROR_WARNING_PATTERN.length) / 2));
  const output = [];
  ERROR_WARNING_PATTERN.forEach((row, rowIndex) => [...row].forEach((cell, columnIndex) => {
    if (cell === "1") output.push(dot(
      originX + (startColumn + columnIndex) * layout.pitch,
      (layout.dotOriginY ?? 1) + (startRow + rowIndex) * layout.pitch,
      layout.activeDot,
      ERROR_WARNING_COLOR,
      matrixFont,
      opacity,
    ));
  }));
  return `<g class="quote-error-indicator">${output.join("")}</g>`;
}

function matrixBlockCursor(x, centerY, layout, color, opacity = 1) {
  const columns = 5;
  const rows = 7;
  const width = (columns - 1) * layout.pitch + layout.activeDot;
  const height = (rows - 1) * layout.pitch + layout.activeDot;
  const startX = matrixCoordinate(x, layout.pitch, layout.dotOriginX ?? 1);
  const startY = matrixCoordinate(centerY - height / 2, layout.pitch, layout.dotOriginY ?? 1);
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

function baseLayout(width, height, companionMode = "fixed", requestedCompanionColumns = MARKET_STATUS_COLUMNS, grid = computeGridMetrics(width, height)) {
  const pitch = grid.pitch;
  const activeDot = grid.dotSize;
  const companionColumns = companionMode === "hidden" ? 0 : requestedCompanionColumns;
  const companionRows = Math.max(3, grid.rows);
  const dotOriginX = gridDotX(grid, 0);
  const dotOriginY = gridDotY(grid, 0);
  const textStart = companionColumns ? dotOriginX + companionColumns * pitch : dotOriginX;
  return { ...grid, width, height, pitch, activeDot, dotOriginX, dotOriginY, companionColumns, companionRows, textStart };
}

function layoutTicker(width, height, font, prefix, metric, companionMode = "fixed", options = {}) {
  const base = baseLayout(width, height, companionMode, options.companionColumns, options.grid);
  let companionColumns = base.companionColumns;
  let textStart = base.textStart;
  const fontSize = 20;
  const indicatorWidth = 6 * base.pitch + base.activeDot;
  const gap = base.pitch;
  const fits = () => {
    const prefixWidth = textMetrics(font, prefix, fontSize, base).width;
    const metricWidth = textMetrics(font, metric, fontSize, base).width;
    return { textStart, prefixWidth, metricWidth, total: textStart + prefixWidth + gap + indicatorWidth + gap + metricWidth + 2 };
  };
  let measurements = fits();
  if (measurements.total > width && companionColumns && !options.fixedCompanionWidth) {
    companionColumns = Math.max(12, Math.floor(companionColumns * 0.72));
    textStart = base.dotOriginX + companionColumns * base.pitch;
    measurements = fits();
  }
  return { ...base, companionColumns, textStart, fontSize, indicatorWidth, gap, ...measurements };
}

function directionFor(quote) { return quote?.changePercent > 0 ? "up" : quote?.changePercent < 0 ? "down" : "neutral"; }
function accentFor(palette, direction, pulse) { return pulse ? palette.foreground : palette[direction]; }
function pulseForItem(item, options = {}) {
  if (options.pulse) return true;
  const symbol = String(item?.symbol || "").toUpperCase();
  if (options.pulseSymbols instanceof Set) return options.pulseSymbols.has(symbol);
  return Array.isArray(options.pulseSymbols) && options.pulseSymbols.some((candidate) => String(candidate).toUpperCase() === symbol);
}

function normalizeItem(item = {}, options = {}) {
  const quote = item.quote || options.quote || null;
  const symbol = String(item.symbol || options.symbol || quote?.symbol || "WT").toUpperCase();
  const rawMetric = item.metric ?? (options.showPercentage !== false ? (options.percent || "0.00%") : (options.price || "-"));
  return {
    quote,
    symbol,
    metric: String(rawMetric).replace(/^[+-]/, ""),
    alertActive: Boolean(item.alertActive || options.alertActive),
    alertId: item.alertId || options.alertId || null,
    errorActive: Boolean(item.errorActive || options.errorActive),
    errorStatus: item.errorStatus || options.errorStatus || null,
  };
}

function quoteParts(item, layout, font, palette, options = {}) {
  const prefix = `${options.showTitle ? "WT " : ""}${item.symbol}`;
  const direction = directionFor(item.quote);
  const alertColor = item.alertActive ? (options.alertPhase ? palette.alertAlt : palette.alert) : null;
  const errorColor = item.errorActive ? ERROR_WARNING_COLOR : null;
  const accent = alertColor || errorColor || accentFor(palette, direction, pulseForItem(item, options));
  const prefixX = layout.textStart;
  const prefixMarkup = matrixTextMarkup(font, prefix, prefixX, layout.height, layout.fontSize, alertColor || errorColor || palette.foreground, options.activeOpacity, layout);
  const indicatorX = layout.dotOriginX + Math.ceil((prefixX + layout.prefixWidth + layout.gap - layout.dotOriginX) / layout.pitch) * layout.pitch;
  const indicatorMarkup = matrixTriangle(direction, indicatorX, Math.floor(layout.height / 2), layout, accent, options.matrixFont, options.activeOpacity);
  const metricX = indicatorX + layout.indicatorWidth + layout.gap;
  const metricMarkup = matrixTextMarkup(font, item.metric, metricX, layout.height, layout.fontSize, accent, options.activeOpacity, layout);
  return { prefixMarkup, indicatorMarkup, metricMarkup };
}

function quoteMarkup(item, layout, font, palette, options = {}) {
  const parts = quoteParts(item, layout, font, palette, options);
  return `${parts.prefixMarkup}${parts.indicatorMarkup}${parts.metricMarkup}`;
}

function companionMarkup(item, layout, palette, options = {}) {
  if (item.alertActive) {
    const color = options.alertPhase ? palette.alertAlt : palette.alert;
    return matrixAlertBell(layout, options.matrixFont, color, options.activeOpacity);
  }
  if (item.errorActive) return matrixErrorWarning(layout, options.matrixFont, options.activeOpacity);
  return matrixMarketStatus(item.quote, layout, options.matrixFont, options.activeOpacity);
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

function widestMetric(items, symbol, font, height, fallback, grid) {
  const fontSize = 20;
  return items
    .filter((item) => item.symbol === symbol)
    .reduce((widest, item) => (
      textMetrics(font, item.metric, fontSize, grid).width > textMetrics(font, widest, fontSize, grid).width
        ? item.metric
        : widest
    ), fallback);
}

function backgroundMarkup(width, height, layout, palette, matrixFont, opacity) {
  const cells = [];
  for (let row = 0; row < layout.rows; row += 1) {
    for (let column = 0; column < layout.cols; column += 1) {
      cells.push(dot(gridDotX(layout, column), gridDotY(layout, row), layout.dotSize, palette.matrix, matrixFont, opacity));
    }
  }
  return `<g class="matrix-background" data-cols="${layout.cols}" data-rows="${layout.rows}">${cells.join("")}</g>`;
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

function tapeItemMarkup(item, x, layout, font, palette, options = {}) {
  const fontSize = 20;
  const prefix = `${options.showTitle ? "WT " : ""}${item.symbol}`;
  const prefixWidth = textMetrics(font, prefix, fontSize, layout).width;
  const metricWidth = textMetrics(font, item.metric, fontSize, layout).width;
  const gap = layout.pitch;
  const statusLayout = baseLayout(layout.width, layout.height, "fixed", MARKET_STATUS_COLUMNS, layout);
  const companionAdvance = statusLayout.companionColumns * layout.pitch;
  const indicatorWidth = 6 * layout.pitch + layout.activeDot;
  const direction = directionFor(item.quote);
  const alertColor = item.alertActive ? (options.alertPhase ? palette.alertAlt : palette.alert) : null;
  const errorColor = item.errorActive ? ERROR_WARNING_COLOR : null;
  const accent = alertColor || errorColor || accentFor(palette, direction, pulseForItem(item, options));
  let companion = "";
  if (item.alertActive) {
    companion = matrixAlertBell(statusLayout, options.matrixFont, accent, options.activeOpacity, x);
  } else if (item.errorActive) {
    companion = matrixErrorWarning(statusLayout, options.matrixFont, options.activeOpacity, x);
  } else {
    companion = matrixMarketStatus(item.quote, statusLayout, options.matrixFont, options.activeOpacity, x);
  }
  const prefixX = x + companionAdvance;
  const prefixMarkup = matrixTextMarkup(font, prefix, prefixX, layout.height, fontSize, alertColor || errorColor || palette.foreground, options.activeOpacity, layout);
  const indicatorX = layout.dotOriginX + Math.ceil((prefixX + prefixWidth + gap - layout.dotOriginX) / layout.pitch) * layout.pitch;
  const indicator = matrixTriangle(direction, indicatorX, Math.floor(layout.height / 2), layout, accent, options.matrixFont, options.activeOpacity);
  const metricX = indicatorX + indicatorWidth + gap;
  const metricMarkup = matrixTextMarkup(font, item.metric, metricX, layout.height, fontSize, accent, options.activeOpacity, layout);
  const gapX = layout.dotOriginX + Math.ceil((metricX + metricWidth + gap - layout.dotOriginX) / layout.pitch) * layout.pitch;
  const endX = gapX + TAPE_QUOTE_GAP_COLUMNS * layout.pitch;
  return { markup: `${companion}${prefixMarkup}${indicator}${metricMarkup}`, width: Math.ceil((endX - x) / layout.pitch) * layout.pitch };
}

function renderTape(options, items, layout, font, palette, common) {
  const measured = items.map((item) => tapeItemMarkup(item, 0, layout, font, palette, common));
  const totalWidth = Math.max(layout.pitch, measured.reduce((sum, value) => sum + value.width, 0));
  const offset = (Math.max(0, Number(options.tapeOffsetCells) || 0) * layout.pitch) % totalWidth;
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
  return `<g clip-path="url(#textClip)">${cycles.join("")}</g>`;
}

function buildTapeStrip(options = {}) {
  const height = Math.max(20, Math.round(Number(options.height) || 40));
  const font = fontFor();
  const palette = PALETTES[options.theme === "light" ? "light" : "dark"];
  const brightness = STANDARD_BRIGHTNESS;
  const grid = computeGridMetrics(Math.max(120, Math.round(Number(options.width) || 335)), height, options.dpiScale);
  const layout = baseLayout(grid.width, height, "hidden", MARKET_STATUS_COLUMNS, grid);
  const rawItems = Array.isArray(options.items) && options.items.length ? options.items : [options];
  const items = rawItems.map((item) => normalizeItem(item, options));
  const common = {
    matrixFont: "screen",
    showTitle: Boolean(options.showTitle),
    activeOpacity: brightness.active,
    pulse: Boolean(options.pulse),
    pulseSymbols: new Set((options.pulseSymbols || []).map((symbol) => String(symbol).toUpperCase())),
    alertPhase: Number(options.alertPhase) === 1 ? 1 : 0,
  };
  const measured = items.map((item) => tapeItemMarkup(item, 0, layout, font, palette, common));
  const measuredWidth = measured.reduce((sum, value) => sum + value.width, 0);
  const width = Math.max(layout.pitch, Math.ceil(measuredWidth / layout.pitch) * layout.pitch);
  let x = layout.dotOriginX;
  const markup = [];
  items.forEach((item) => {
    const rendered = tapeItemMarkup(item, x, layout, font, palette, common);
    markup.push(rendered.markup);
    x += rendered.width;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="geometricPrecision"><defs>${dotHaloDefinition(width, height)}</defs>${dotHaloMarkup(markup.join(""))}</svg>`;
  return { svg, width, height, pitch: layout.pitch, grid: { ...grid, width, cols: width / layout.pitch, remainderX: 0 } };
}

function buildGridBackground(options = {}) {
  const width = Math.max(120, Math.round(Number(options.width) || 335));
  const height = Math.max(20, Math.round(Number(options.height) || 40));
  const grid = computeGridMetrics(width, height, options.dpiScale);
  const palette = PALETTES[options.theme === "light" ? "light" : "dark"];
  const markup = backgroundMarkup(width, height, grid, palette, "screen", STANDARD_BRIGHTNESS.background);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="geometricPrecision">${markup}</svg>`;
  return { svg, width, height, grid, manifest: serializeGridMetrics(grid) };
}

function renderAnimatedDeskBandSvg(options = {}) {
  const width = Math.max(120, Math.round(Number(options.width) || 335));
  const height = Math.max(20, Math.round(Number(options.height) || 40));
  const grid = computeGridMetrics(width, height, options.dpiScale);
  const matrixFont = "screen";
  const font = fontFor();
  const palette = PALETTES[options.theme === "light" ? "light" : "dark"];
  const brightness = STANDARD_BRIGHTNESS;
  const mode = options.mode === "tape" ? "tape" : "rotate";
  const rawItems = Array.isArray(options.items) && options.items.length ? options.items : [options];
  const items = rawItems.map((item) => normalizeItem(item, options));
  const current = normalizeItem(options.current || items[0], options);
  const next = normalizeItem(options.next || current, options);
  const layoutItems = [...items, current, next];
  const progress = clamp(options.progress);
  const pulse = Boolean(options.pulse);
  const pulseSymbols = new Set((options.pulseSymbols || []).map((symbol) => String(symbol).toUpperCase()));
  const layoutModeFor = (item) => {
    if (mode === "tape") return "hidden";
    return "fixed";
  };
  const currentLayoutMode = layoutModeFor(current);
  const nextLayoutMode = layoutModeFor(next);
  const companionColumns = MARKET_STATUS_COLUMNS;
  const tapeLayout = baseLayout(width, height, mode === "tape" ? "hidden" : currentLayoutMode, companionColumns, grid);
  const currentPrefix = `${options.showTitle ? "WT " : ""}${current.symbol}`;
  const nextPrefix = `${options.showTitle ? "WT " : ""}${next.symbol}`;
  const currentLayoutMetric = widestMetric(layoutItems, current.symbol, font, height, current.metric, grid);
  const nextLayoutMetric = widestMetric(layoutItems, next.symbol, font, height, next.metric, grid);
  const layoutOptions = { fixedCompanionWidth: true, companionColumns, grid };
  const currentLayout = layoutTicker(width, height, font, currentPrefix, currentLayoutMetric, currentLayoutMode, layoutOptions);
  const nextLayout = layoutTicker(width, height, font, nextPrefix, nextLayoutMetric, nextLayoutMode, layoutOptions);
  const common = {
    matrixFont,
    showTitle: Boolean(options.showTitle),
    activeOpacity: brightness.active,
    pulse,
    pulseSymbols,
    alertPhase: Number(options.alertPhase) === 1 ? 1 : 0,
  };
  const background = backgroundMarkup(width, height, currentLayout, palette, matrixFont, brightness.background);
  const clipStart = tapeLayout.textStart;
  let definitions = `${dotHaloDefinition(width, height)}<clipPath id="panelClip"><rect width="${width}" height="${height}"/></clipPath><clipPath id="textClip"><rect x="${clipStart}" width="${width - clipStart}" height="${height}"/></clipPath>`;
  let content;

  if (mode === "tape") {
    content = renderTape(options, items, tapeLayout, font, palette, common);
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
      const cursorX = Math.max(currentLayout.dotOriginX, Math.min(wipeWidth - cursorWidth, boundary - cursorWidth));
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
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="geometricPrecision"><defs>${definitions}</defs>${background}${dotHaloMarkup(content)}</svg>`;
}

function renderDeskBandSvg(options = {}) {
  return renderAnimatedDeskBandSvg({ ...options, mode: "rotate", transition: "instant", progress: 0 });
}

module.exports = {
  FONT_PATHS,
  buildGridBackground,
  buildTapeStrip,
  computeGridMetrics,
  fontFor,
  layoutTicker,
  marketStatusState,
  matrixBlockCursor,
  matrixMarketStatus,
  matrixTriangle,
  renderAnimatedDeskBandSvg,
  renderDeskBandSvg,
  serializeGridMetrics,
};
