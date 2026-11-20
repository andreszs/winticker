const FRAME_WIDTH = 670;
const FRAME_HEIGHT = 80;

const PALETTES = {
  dark: {
    background: "#181818",
    extendedBackground: "#0a0d14",
    panel: "#242831",
    extendedShade: "#0c1019",
    grid: "#495160",
    foreground: "#ffffff",
    muted: "#bec6d3",
  },
  light: {
    background: "#f5f5f5",
    extendedBackground: "#e2e6ee",
    panel: "#e8ebf0",
    extendedShade: "#d1d6e0",
    grid: "#a4acb9",
    foreground: "#1c222d",
    muted: "#5c6779",
  },
};

function escapeXml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function chartGeometry(series, box) {
  if (!Array.isArray(series) || series.length < 2) return null;
  const points = series.filter((point) => Number.isFinite(point?.time) && Number.isFinite(point?.price));
  if (points.length < 2) return null;
  const minTime = points[0].time;
  const maxTime = points.at(-1).time;
  if (maxTime <= minTime) return null;
  let minPrice = Math.min(...points.map((point) => point.price));
  let maxPrice = Math.max(...points.map((point) => point.price));
  if (maxPrice <= minPrice) {
    const padding = Math.max(Math.abs(maxPrice) * 0.002, 0.01);
    minPrice -= padding;
    maxPrice += padding;
  }
  const x = (time) => box.x + ((time - minTime) / (maxTime - minTime)) * box.width;
  const y = (price) => box.y + box.height - ((price - minPrice) / (maxPrice - minPrice)) * box.height;
  return {
    minTime,
    maxTime,
    x,
    points: points.map((point) => `${x(point.time).toFixed(1)},${y(point.price).toFixed(1)}`).join(" "),
    last: { x: x(points.at(-1).time), y: y(points.at(-1).price) },
  };
}

function renderDeskBandSvg(options = {}) {
  const quote = options.quote || null;
  const theme = options.theme === "light" ? "light" : "dark";
  const palette = PALETTES[theme];
  const session = quote?.session || quote?.marketState || "";
  const showExtendedHours = options.showExtendedHours !== false;
  const extendedSession = showExtendedHours && (session === "PRE" || session === "POST");
  const accent = quote?.changePercent > 0 ? "#35d399"
    : quote?.changePercent < 0 ? "#ff7085" : "#748ef8";
  const titleWidth = options.showTitle ? 108 : 0;
  const chart = { x: 12 + titleWidth, y: 10, width: 164, height: 60 };
  const geometry = chartGeometry(quote?.series, chart);
  const textX = chart.x + chart.width + 18;
  const background = extendedSession ? palette.extendedBackground : palette.background;
  const symbol = escapeXml(options.symbol || quote?.symbol || "TickerPin");
  const price = escapeXml(options.price || "—");
  const percent = escapeXml(options.percent || "");
  const badge = extendedSession ? (session === "POST" ? "AH" : "PRE") : "";
  const detail = [price, percent, badge].filter(Boolean).join("   ");

  const shades = [];
  if (geometry && showExtendedHours) {
    const regularStart = Number(quote?.regularStart);
    const regularEnd = Number(quote?.regularEnd);
    if (Number.isFinite(regularStart) && regularStart > geometry.minTime) {
      const edge = geometry.x(Math.min(regularStart, geometry.maxTime));
      shades.push(`<rect x="${chart.x}" y="${chart.y}" width="${Math.max(0, edge - chart.x).toFixed(1)}" height="${chart.height}" fill="${palette.extendedShade}"/>`);
    }
    if (Number.isFinite(regularEnd) && regularEnd < geometry.maxTime) {
      const edge = geometry.x(Math.max(regularEnd, geometry.minTime));
      shades.push(`<rect x="${edge.toFixed(1)}" y="${chart.y}" width="${Math.max(0, chart.x + chart.width - edge).toFixed(1)}" height="${chart.height}" fill="${palette.extendedShade}"/>`);
    }
  }

  const line = geometry
    ? `<polyline points="${geometry.points}" fill="none" stroke="${accent}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${geometry.last.x.toFixed(1)}" cy="${geometry.last.y.toFixed(1)}" r="4.4" fill="${accent}"/>`
    : `<path d="M${chart.x + 8} ${chart.y + 42} L${chart.x + 54} ${chart.y + 28} L${chart.x + 92} ${chart.y + 36} L${chart.x + 154} ${chart.y + 18}" fill="none" stroke="${accent}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" opacity=".65"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${FRAME_WIDTH}" height="${FRAME_HEIGHT}" viewBox="0 0 ${FRAME_WIDTH} ${FRAME_HEIGHT}">
  <rect width="${FRAME_WIDTH}" height="${FRAME_HEIGHT}" fill="${background}"/>
  ${options.showTitle ? `<text x="12" y="47" font-family="Segoe UI,Arial" font-size="15" font-weight="700" fill="${palette.muted}">TickerPin</text>` : ""}
  <rect x="${chart.x}" y="${chart.y}" width="${chart.width}" height="${chart.height}" rx="4" fill="${palette.panel}"/>
  <line x1="${chart.x}" y1="${chart.y + chart.height / 2}" x2="${chart.x + chart.width}" y2="${chart.y + chart.height / 2}" stroke="${palette.grid}" stroke-width="1"/>
  ${shades.join("")}
  ${line}
  <text x="${textX}" y="31" font-family="Segoe UI,Arial" font-size="20" font-weight="700" fill="${palette.foreground}">${symbol}</text>
  <text x="${textX}" y="61" font-family="Segoe UI,Arial" font-size="17" font-weight="600" fill="${percent ? accent : palette.muted}">${detail}</text>
</svg>`;
}

module.exports = {
  FRAME_HEIGHT,
  FRAME_WIDTH,
  chartGeometry,
  renderDeskBandSvg,
};
