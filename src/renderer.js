const state = {
  settings: null, appBarPlatform: {}, providerCredentials: {}, quotes: new Map(), quoteFailures: new Map(), alerts: [], instrumentMetadata: new Map(), lastUpdated: null, nextRefreshAt: null,
  refreshing: false, watchlistSaving: false, settingsSaving: false, appVersion: null, updateStatus: null,
  alertEditor: { symbol: null, editingId: null, returnFocus: null },
  quoteError: { symbol: null, returnFocus: null },
  picker: { items: [], selected: new Map(), filter: "all", query: "", loading: false, replaceRow: null, returnFocus: null, requestId: 0 },
};

const elements = {
  watchlist: document.querySelector("#watchlist"), addSymbolButton: document.querySelector("#addSymbolButton"), sortSymbolsButton: document.querySelector("#sortSymbolsButton"), sortByTypeButton: document.querySelector("#sortByTypeButton"),
  instrumentModal: document.querySelector("#instrumentModal"), instrumentTitle: document.querySelector("#instrumentTitle"),
  instrumentCloseButton: document.querySelector("#instrumentCloseButton"), instrumentSearchInput: document.querySelector("#instrumentSearchInput"),
  instrumentFilters: document.querySelector("#instrumentFilters"), instrumentListTitle: document.querySelector("#instrumentListTitle"),
  instrumentSearchStatus: document.querySelector("#instrumentSearchStatus"), instrumentResults: document.querySelector("#instrumentResults"),
  instrumentSelectionSummary: document.querySelector("#instrumentSelectionSummary"), instrumentConfirmButton: document.querySelector("#instrumentConfirmButton"),
  alertModal: document.querySelector("#alertModal"), alertTitle: document.querySelector("#alertTitle"), alertCurrent: document.querySelector("#alertCurrent"),
  alertCloseButton: document.querySelector("#alertCloseButton"), alertType: document.querySelector("#alertType"), alertThreshold: document.querySelector("#alertThreshold"),
  alertValuePrefix: document.querySelector("#alertValuePrefix"), alertValueSuffix: document.querySelector("#alertValueSuffix"), alertHint: document.querySelector("#alertHint"),
  alertSaveButton: document.querySelector("#alertSaveButton"), alertCancelEditButton: document.querySelector("#alertCancelEditButton"),
  alertList: document.querySelector("#alertList"), alertCount: document.querySelector("#alertCount"), alertPollNote: document.querySelector("#alertPollNote"),
  quoteErrorModal: document.querySelector("#quoteErrorModal"), quoteErrorCloseButton: document.querySelector("#quoteErrorCloseButton"),
  quoteErrorTitle: document.querySelector("#quoteErrorTitle"), quoteErrorSymbol: document.querySelector("#quoteErrorSymbol"), quoteErrorProvider: document.querySelector("#quoteErrorProvider"),
  quoteErrorStatus: document.querySelector("#quoteErrorStatus"), quoteErrorRetry: document.querySelector("#quoteErrorRetry"), quoteErrorSummary: document.querySelector("#quoteErrorSummary"), quoteErrorResponse: document.querySelector("#quoteErrorResponse"),
  themeToggleButton: document.querySelector("#themeToggleButton"), refreshButton: document.querySelector("#refreshButton"), settingsButton: document.querySelector("#settingsButton"),
  settingsModal: document.querySelector("#settingsModal"), settingsCloseButton: document.querySelector("#settingsCloseButton"),
  closeButton: document.querySelector("#closeButton"),
  dataProvider: document.querySelector("#dataProvider"), providerDescription: document.querySelector("#providerDescription"), cryptoProvider: document.querySelector("#cryptoProvider"), cryptoProviderDescription: document.querySelector("#cryptoProviderDescription"), refreshMinutes: document.querySelector("#refreshMinutes"), refreshSettingTitle: document.querySelector("#refreshSettingTitle"), refreshSettingDescription: document.querySelector("#refreshSettingDescription"), mainRefreshWarning: document.querySelector("#mainRefreshWarning"), settingsRefreshWarning: document.querySelector("#settingsRefreshWarning"), launchAtLogin: document.querySelector("#launchAtLogin"),
  alpacaCredentials: document.querySelector("#alpacaCredentials"), alpacaCredentialStatus: document.querySelector("#alpacaCredentialStatus"), alpacaStreamStatus: document.querySelector("#alpacaStreamStatus"),
  alpacaKeyId: document.querySelector("#alpacaKeyId"), alpacaSecretKey: document.querySelector("#alpacaSecretKey"), alpacaConnectButton: document.querySelector("#alpacaConnectButton"), alpacaClearButton: document.querySelector("#alpacaClearButton"),
  finnhubCredentials: document.querySelector("#finnhubCredentials"), finnhubCredentialStatus: document.querySelector("#finnhubCredentialStatus"), finnhubStreamStatus: document.querySelector("#finnhubStreamStatus"),
  finnhubApiKey: document.querySelector("#finnhubApiKey"), finnhubConnectButton: document.querySelector("#finnhubConnectButton"), finnhubClearButton: document.querySelector("#finnhubClearButton"),
  binanceCredentials: document.querySelector("#binanceCredentials"), binanceStreamStatus: document.querySelector("#binanceStreamStatus"),
  theme: document.querySelector("#theme"), showTitle: document.querySelector("#showTitle"), useAppBar: document.querySelector("#useAppBar"), appBarDescription: document.querySelector("#appBarDescription"),
  showExtendedHours: document.querySelector("#showExtendedHours"), displayMode: document.querySelector("#displayMode"),
  transition: document.querySelector("#transition"), motionSpeed: document.querySelector("#motionSpeed"),
  holdSeconds: document.querySelector("#holdSeconds"), scrollDirection: document.querySelector("#scrollDirection"),
  metricOptions: document.querySelector("#metricOptions"),
  pauseOnHover: document.querySelector("#pauseOnHover"), pulseOnUpdate: document.querySelector("#pulseOnUpdate"),
  statusBadge: document.querySelector("#statusBadge"), footerStatus: document.querySelector("#footerStatus"), footerStatusIndicator: document.querySelector("#footerStatusIndicator"),
  lastUpdated: document.querySelector("#lastUpdated"), updateDownload: document.querySelector("#updateDownload"), appVersion: document.querySelector("#appVersion"), repositoryLink: document.querySelector("#repositoryLink"), toast: document.querySelector("#toast"),
};

let toastTimer = null;
let searchTimer = null;
let draggedRow = null;
let dragStartOrder = "";
let activeSettingsPage = "data";
const settingsControls = [...elements.settingsModal.querySelectorAll('select, .toggle, input[name="metric"]')];
const metricCheckboxes = [...elements.metricOptions.querySelectorAll('input[name="metric"]')];
const MIN_METRICS = 1;
const MAX_METRICS = 3;

function selectedMetrics() {
  return metricCheckboxes.filter((checkbox) => checkbox.checked).map((checkbox) => checkbox.value);
}

// One to three values: lock the last checked box, and the unchecked boxes once three are chosen.
function updateMetricAvailability() {
  const count = selectedMetrics().length;
  for (const checkbox of metricCheckboxes) {
    const locked = checkbox.checked ? count <= MIN_METRICS : count >= MAX_METRICS;
    checkbox.disabled = state.settingsSaving || locked;
    checkbox.closest(".metric-option").title = !locked ? ""
      : checkbox.checked ? "At least one value is required." : "Up to three values can be shown.";
  }
}
const settingsNavButtons = [...elements.settingsModal.querySelectorAll("[data-settings-page]")];
const settingsPages = [...elements.settingsModal.querySelectorAll("[data-settings-panel]")];

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
}

function showToast(message, type = "success") {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.className = `toast show ${type}`;
  toastTimer = setTimeout(() => { elements.toast.className = "toast"; }, 2400);
}

function applyTheme(theme) {
  const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

const THEME_SEQUENCE = ["light", "dark", "system"];
const THEME_ICONS = Object.freeze({
  light: "M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5M2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1m18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1M11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1m0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1M5.99 4.58a.996.996 0 0 0-1.41 0 .996.996 0 0 0 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41zm12.37 12.37a.996.996 0 0 0-1.41 0 .996.996 0 0 0 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0a.996.996 0 0 0 0-1.41zm1.06-10.96a.996.996 0 0 0 0-1.41.996.996 0 0 0-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0zM7.05 18.36a.996.996 0 0 0 0-1.41.996.996 0 0 0-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0z",
  dark: "M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.39 5.39 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1",
  system: "M10.85 12.65h2.3L12 9zM20 8.69V4h-4.69L12 .69 8.69 4H4v4.69L.69 12 4 15.31V20h4.69L12 23.31 15.31 20H20v-4.69L23.31 12zM14.3 16l-.7-2h-3.2l-.7 2H7.8L11 7h2l3.2 9z",
});

function themeToggleDescription(theme) {
  const next = THEME_SEQUENCE[(THEME_SEQUENCE.indexOf(theme) + 1) % THEME_SEQUENCE.length];
  const names = { light: "Light", dark: "Dark", system: "Auto" };
  if (theme === "system") {
    const current = window.matchMedia("(prefers-color-scheme: dark)").matches ? "Dark" : "Light";
    return `Theme: Auto (currently ${current}). Click to switch to Light.`;
  }
  return `Theme: ${names[theme]}. Click to switch to ${names[next]}.`;
}

function renderThemeToggle(theme = state.settings?.theme || "system") {
  const preference = THEME_SEQUENCE.includes(theme) ? theme : "system";
  const description = themeToggleDescription(preference);
  elements.themeToggleButton.dataset.themePreference = preference;
  elements.themeToggleButton.title = description;
  elements.themeToggleButton.setAttribute("aria-label", description);
  elements.themeToggleButton.querySelector("path").setAttribute("d", THEME_ICONS[preference]);
  elements.themeToggleButton.disabled = !state.settings || state.settingsSaving;
}

function priceText(quote) {
  if (!Number.isFinite(quote?.price)) return "Waiting for quote";
  const prefix = quote.currency === "USD" ? "$" : `${quote.currency || ""} `;
  return `${prefix}${quote.price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: quote.price < 1 ? 4 : 2 })}`;
}

function percentText(quote) {
  if (!Number.isFinite(quote?.changePercent)) return "Quote unavailable";
  const period = String(quote.instrumentType || "").includes("CRYPTO") ? "24h" : "today";
  return `${quote.changePercent >= 0 ? "+" : ""}${quote.changePercent.toFixed(2)}% ${period}`;
}

function failureLabel(failure) {
  const raw = String(failure?.error || "Quote unavailable");
  return raw
    .replace(/\s*\(HTTP\s+\d{3}\)/gi, "")
    .replace(/\s+with HTTP\s+\d{3}/gi, "")
    .replace(/^HTTP\s+\d{3}\s*[:\-–]?\s*/i, "")
    .replace(/\s{2,}/g, " ")
    .trim() || "Quote unavailable";
}

function failureDetail(failure) {
  if (!failure) return "";
  if (failure.permanentError) return failureLabel(failure);
  if (!Number.isFinite(Number(failure.retryAt))) return failureLabel(failure);
  const remaining = Math.max(0, Number(failure.retryAt) - Date.now());
  const totalSeconds = Math.ceil(remaining / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${failureLabel(failure)} · retry in ${minutes}:${String(seconds).padStart(2, "0")}`;
}

function renderFailureCountdowns() {
  [...elements.watchlist.children].forEach((row) => {
    const failure = state.quoteFailures.get(row.dataset.symbol);
    if (!failure) return;
    const detail = row.querySelector(".quote-preview span");
    detail.textContent = failureDetail(failure);
    detail.title = failure.errorDetail || failure.error || failureLabel(failure);
    scheduleMatrixPaint(row);
  });
}

function openQuoteErrorModal(symbol, returnFocus) {
  const failure = state.quoteFailures.get(symbol);
  if (!failure) return;
  state.quoteError = { symbol, returnFocus };
  elements.quoteErrorTitle.textContent = `${symbol} quote error`;
  elements.quoteErrorSymbol.textContent = symbol;
  elements.quoteErrorProvider.textContent = providerName(failure.errorProvider, instrumentDetails(symbol).type === "cryptocurrency");
  const httpStatus = Number(failure.errorStatus);
  elements.quoteErrorStatus.textContent = Number.isInteger(httpStatus) && httpStatus >= 100 && httpStatus <= 599
    ? `HTTP ${httpStatus}`
    : "No HTTP response received";
  elements.quoteErrorRetry.textContent = failure.permanentError ? "Automatic retries disabled" : "Will retry automatically";
  elements.quoteErrorSummary.textContent = failure.error || failureLabel(failure);
  elements.quoteErrorResponse.textContent = failure.errorDetail || "The provider did not return additional details.";
  elements.quoteErrorModal.hidden = false;
  elements.quoteErrorCloseButton.focus();
}

function closeQuoteErrorModal() {
  const returnFocus = state.quoteError.returnFocus;
  elements.quoteErrorModal.hidden = true;
  state.quoteError = { symbol: null, returnFocus: null };
  if (returnFocus?.isConnected) returnFocus.focus();
}

function bindQuoteErrorDetail(detail, symbol, failure) {
  detail.classList.toggle("quote-error-link", Boolean(failure));
  if (!failure) {
    detail.removeAttribute("role"); detail.removeAttribute("tabindex"); detail.removeAttribute("aria-label");
    detail.onclick = null; detail.onkeydown = null;
    return;
  }
  detail.setAttribute("role", "button"); detail.setAttribute("tabindex", "0");
  detail.setAttribute("aria-label", `Show error details for ${symbol}`);
  detail.onclick = () => openQuoteErrorModal(symbol, detail);
  detail.onkeydown = (event) => {
    if (!["Enter", " "].includes(event.key)) return;
    event.preventDefault(); openQuoteErrorModal(symbol, detail);
  };
}

function setSettingsBusy(busy) {
  state.settingsSaving = busy;
  settingsControls.forEach((control) => { control.disabled = busy; });
  [elements.alpacaKeyId, elements.alpacaSecretKey, elements.alpacaConnectButton, elements.alpacaClearButton,
    elements.finnhubApiKey, elements.finnhubConnectButton, elements.finnhubClearButton].forEach((control) => { control.disabled = busy; });
  elements.settingsCloseButton.disabled = busy;
  elements.themeToggleButton.disabled = busy || !state.settings;
  if (!busy) updateSettingsAvailability();
}

function updateSettingsAvailability() {
  const appBar = elements.useAppBar.classList.contains("on") || Boolean(state.appBarPlatform?.required);
  if (appBar) elements.displayMode.value = "tape";
  const tape = elements.displayMode.value === "tape";
  elements.displayMode.disabled = appBar;
  elements.transition.disabled = tape; elements.holdSeconds.disabled = tape; elements.scrollDirection.disabled = !tape;
  elements.useAppBar.disabled = Boolean(state.appBarPlatform?.required);
  updateMetricAvailability();
  elements.appBarDescription.textContent = state.appBarPlatform?.required
    ? "Windows 11 does not support DeskBands, so the top AppBar and continuous tape are the only available ticker host and mode."
    : "Show the ticker across the top of the primary monitor, reserve that desktop space, and use continuous tape.";
  const provider = elements.dataProvider.value;
  const cryptoProvider = elements.cryptoProvider.value;
  const streaming = provider === "alpaca" || provider === "finnhub" || cryptoProvider === "alpaca" || cryptoProvider === "binance";
  elements.alpacaCredentials.hidden = provider !== "alpaca" && cryptoProvider !== "alpaca";
  elements.finnhubCredentials.hidden = provider !== "finnhub";
  elements.binanceCredentials.hidden = cryptoProvider !== "binance";
  elements.providerDescription.textContent = ({
    yahoo: "Global Yahoo Finance quotes without an API key; refreshed by polling.",
    alpaca: "Alpaca Free streams US stocks and ETFs from IEX.",
    finnhub: "Finnhub Stock combines REST snapshots with a live trade stream.",
  })[provider] || "Choose the source for traditional markets.";
  elements.cryptoProviderDescription.textContent = ({
    binance: "Recommended: public live crypto streams without an API key.",
    alpaca: "Uses Alpaca's dedicated crypto REST API and WebSocket.",
    yahoo: "Uses Yahoo Finance polling; no public WebSocket is available.",
  })[cryptoProvider] || "Choose the cryptocurrency source.";
  elements.refreshSettingTitle.textContent = streaming ? "REST safety refresh" : "Refresh quotes";
  elements.refreshSettingDescription.textContent = streaming
    ? "Live providers stream continuously; this interval reloads complete REST snapshots for recovery and verification."
    : "Choose how often WinTicker requests fresh market data.";
}

function updateRefreshWarnings() {
  if (!state.settings) return;
  const hidden = new Set(state.settings.hiddenSymbols || []);
  const symbolCount = (currentSymbols().length ? currentSymbols() : state.settings.symbols).filter((symbol) => !hidden.has(symbol)).length;
  const minutes = Math.max(1, Number(elements.refreshMinutes.value) || state.settings.refreshMinutes);
  const shouldWarn = (elements.dataProvider.value === "yahoo" || elements.cryptoProvider.value === "yahoo") && minutes === 1 && symbolCount >= 6;
  elements.mainRefreshWarning.hidden = !shouldWarn;
  elements.settingsRefreshWarning.hidden = !shouldWarn;
}

function selectSettingsPage(page, focus = false) {
  const selected = settingsNavButtons.find((button) => button.dataset.settingsPage === page) || settingsNavButtons[0];
  if (!selected) return;
  activeSettingsPage = selected.dataset.settingsPage;
  for (const button of settingsNavButtons) {
    const active = button === selected;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
  }
  for (const panel of settingsPages) panel.hidden = panel.dataset.settingsPanel !== activeSettingsPage;
  if (focus) selected.focus();
}

function openSettings() {
  if (!state.settings) return;
  renderSettings(); selectSettingsPage(activeSettingsPage); elements.settingsModal.hidden = false;
  elements.settingsButton.setAttribute("aria-expanded", "true"); elements.settingsCloseButton.focus();
}

function closeSettings() {
  if (state.settingsSaving) return;
  elements.settingsModal.hidden = true; elements.settingsButton.setAttribute("aria-expanded", "false"); elements.settingsButton.focus();
}

function currentSymbols() { return [...elements.watchlist.children].map((row) => row.dataset.symbol).filter(Boolean); }
function removeIcon() { return `<svg class="trash-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12Zm2-10h8v10H8V9Zm7.5-5-1-1h-5l-1 1H5v2h14V4h-3.5Z"/></svg>`; }
function gripIcon() { return `<svg class="grip-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h.01M16 6h.01M8 12h.01M16 12h.01M8 18h.01M16 18h.01" stroke-width="4.2"/></svg>`; }
const MARKET_STATE_LABELS = Object.freeze({
  REGULAR: "Market open",
  PREPRE: "Pre-pre-market",
  PRE: "Pre-market",
  POST: "After-hours",
  POSTPOST: "Post-post-market",
  CLOSED: "Market closed",
});
// Dot-matrix watchlist cards. Each card keeps its HTML (buttons, focus, clicks,
// drag) but renders it invisibly; a canvas behind it paints every marked
// element as lit dots on the deskband's own grid: 2-device-pixel pitch,
// 1-pixel dots, the same dim background dots and neighbour halo. The font
// cells and pictograms come from the main process, so cards match the ticker.
const matrix = { assets: null, pending: new Set(), frame: 0, observer: null };
function matrixGlyph(character, tabular) {
  const { glyphs, tabularDigits } = matrix.assets;
  return (tabular && tabularDigits[character]) || glyphs[character] || glyphs["?"];
}
function matrixTextColumns(text, tabular = false) {
  let columns = 0;
  for (const character of String(text)) columns += matrixGlyph(character, tabular)[0];
  return columns;
}
// Trims text that would overflow `available` columns and ends it with an ellipsis.
function matrixFitText(text, available, tabular = false) {
  if (matrixTextColumns(text, tabular) <= available) return text;
  const ellipsis = matrix.assets.glyphs["…"] ? "…" : "...";
  let fitted = String(text);
  while (fitted && matrixTextColumns(fitted.trimEnd() + ellipsis, tabular) > available) fitted = fitted.slice(0, -1);
  return fitted ? fitted.trimEnd() + ellipsis : "";
}
function matrixRoleColor(role) {
  const palette = matrix.assets.palette;
  return ({ label: palette.extended, symbol: palette.foreground, name: palette.neutral, price: palette.foreground, up: palette.up, down: palette.down, neutral: palette.neutral, error: palette.warning, muted: palette.matrix, alert: palette.alert })[role] || palette.foreground;
}
function matrixIconColor(element, row) {
  const palette = matrix.assets.palette;
  const active = element.matches(":hover, :focus-visible");
  if (element.classList.contains("drag-handle")) return active || row.classList.contains("dragging") ? palette.foreground : row.matches(":hover") ? palette.neutral : palette.matrix;
  if (element.classList.contains("alert-button")) return element.classList.contains("configured") || active ? palette.alert : palette.neutral;
  if (element.classList.contains("remove-button")) return active ? palette.down : palette.neutral;
  if (element.classList.contains("visibility-button")) return active ? palette.foreground : row.classList.contains("symbol-hidden") ? palette.matrix : palette.neutral;
  return matrixRoleColor(element.dataset.mxRole);
}
function paintMatrixCard(row) {
  const assets = matrix.assets;
  const canvas = row.querySelector(":scope > .card-matrix");
  if (!assets || !canvas || !row.isConnected) return;
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(row.clientWidth * ratio); const height = Math.round(row.clientHeight * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width; canvas.height = height;
    canvas.style.width = `${width / ratio}px`; canvas.style.height = `${height / ratio}px`;
  }
  const { pitch, dotSize, background, halo } = assets.grid;
  const offset = Math.floor((pitch - dotSize + 1) / 2);
  const columns = Math.floor(width / pitch); const rows = Math.floor(height / pitch);
  const bounds = row.getBoundingClientRect();
  const originX = bounds.left + row.clientLeft; const originY = bounds.top + row.clientTop;
  const dimmed = row.classList.contains("symbol-hidden");
  const dots = [];
  const lit = (column, line, color, opacity = 1) => { if (column >= 0 && line >= 0 && column < columns && line < rows) dots.push([column, line, color, opacity]); };
  const box = (element) => {
    const rect = element.getBoundingClientRect();
    return { left: (rect.left - originX) * ratio / pitch, right: (rect.right - originX) * ratio / pitch, middle: (rect.top + rect.height / 2 - originY) * ratio / pitch };
  };
  const drawText = (text, startColumn, line, color, opacity, tabular) => {
    let column = startColumn;
    for (const character of String(text)) {
      const [advance, cells] = matrixGlyph(character, tabular);
      for (let index = 0; index < cells.length; index += 2) lit(column + cells[index], line + cells[index + 1], color, opacity);
      column += advance;
    }
  };
  const drawPattern = (pattern, startColumn, line, colorFor, opacity) => {
    pattern.forEach((patternRow, y) => [...patternRow].forEach((cell, x) => { const color = colorFor(cell); if (color) lit(startColumn + x, line + y, color, opacity); }));
  };
  for (const element of row.querySelectorAll("[data-mx], [data-mx-icon]")) {
    if (!element.getClientRects().length) continue;
    const area = box(element);
    const opacity = dimmed && !element.classList.contains("visibility-button") ? 0.45 : 1;
    const iconName = element.dataset.mxIcon;
    if (iconName) {
      const market = iconName.startsWith("market:") ? assets.marketPatterns[iconName.slice(7)] : null;
      const pattern = market || assets.icons[iconName];
      if (!pattern) continue;
      const patternColumns = Math.max(...pattern.map((line) => line.length));
      const badge = element.dataset.mxBadge || "";
      const total = patternColumns + (badge ? 1 + matrixTextColumns(badge, true) : 0);
      const start = Math.round((area.left + area.right) / 2 - total / 2);
      const line = Math.round(area.middle - pattern.length / 2);
      const color = matrixIconColor(element, row);
      drawPattern(pattern, start, line, market ? (cell) => assets.marketColors[cell] : (cell) => (cell === "1" ? color : null), opacity);
      if (badge) drawText(badge, start + patternColumns + 1, Math.round(area.middle - 3.5), color, opacity, true);
      continue;
    }
    const raw = element.dataset.mxText ?? element.textContent;
    if (!raw) continue;
    const role = element.dataset.mx;
    const active = element.matches(".quote-error-link:hover, .quote-error-link:focus-visible, .symbol-button:hover *, .symbol-button:focus-visible *");
    const color = active && role !== "label" ? assets.palette.foreground : matrixRoleColor(role);
    const tabular = role === "price" || ["up", "down", "neutral"].includes(role);
    const prefix = element.dataset.mxPrefix ? assets.icons[element.dataset.mxPrefix] : null;
    const prefixColumns = prefix ? Math.max(...prefix.map((line) => line.length)) + 2 : 0;
    const available = Math.floor(area.right) - Math.ceil(area.left) - prefixColumns;
    const text = matrixFitText(raw, available, tabular);
    const textColumns = matrixTextColumns(text, tabular);
    const line = Math.round(area.middle - 3.5);
    const start = element.dataset.mxAlign === "right" ? Math.floor(area.right) - textColumns : Math.ceil(area.left) + prefixColumns;
    if (prefix) drawPattern(prefix, start - prefixColumns, Math.round(area.middle - prefix.length / 2), (cell) => (cell === "1" ? color : null), opacity);
    drawText(text, start, line, color, opacity, tabular);
  }
  const context = canvas.getContext("2d");
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalAlpha = 1;
  context.clearRect(0, 0, width, height);
  context.fillStyle = assets.palette.matrix;
  context.globalAlpha = background;
  for (let line = 0; line < rows; line += 1) for (let column = 0; column < columns; column += 1) context.fillRect(column * pitch + offset, line * pitch + offset, dotSize, dotSize);
  for (const [column, line, color, opacity] of dots) {
    context.fillStyle = color; context.globalAlpha = halo * opacity;
    context.fillRect(column * pitch + offset - 1, line * pitch + offset - 1, dotSize + 2, dotSize + 2);
  }
  for (const [column, line, color, opacity] of dots) {
    context.fillStyle = color; context.globalAlpha = opacity;
    context.fillRect(column * pitch + offset, line * pitch + offset, dotSize, dotSize);
  }
  context.globalAlpha = 1;
}
function scheduleMatrixPaint(row) {
  if (!matrix.assets) return;
  if (row) matrix.pending.add(row); else [...elements.watchlist.children].forEach((item) => matrix.pending.add(item));
  if (matrix.frame) return;
  matrix.frame = requestAnimationFrame(() => {
    matrix.frame = 0;
    const rows = [...matrix.pending]; matrix.pending.clear();
    rows.forEach(paintMatrixCard);
  });
}
function watchMatrixCard(row) {
  if (!matrix.observer) matrix.observer = new ResizeObserver((entries) => entries.forEach((entry) => scheduleMatrixPaint(entry.target)));
  matrix.observer.observe(row);
  const repaint = () => scheduleMatrixPaint(row);
  for (const type of ["pointerover", "pointerout", "focusin", "focusout"]) row.addEventListener(type, repaint);
}
// The quote column is as wide as the widest price or change in the watchlist,
// and each ticker symbol is as wide as its dots, so the company name follows
// it on the same line.
function layoutMatrixCards() {
  if (!matrix.assets) return;
  const ratio = window.devicePixelRatio || 1; const pitch = matrix.assets.grid.pitch;
  for (const element of elements.watchlist.querySelectorAll('[data-mx="symbol"]')) {
    element.style.width = `${Math.ceil((matrixTextColumns(element.textContent) * pitch) / ratio)}px`;
  }
  let widest = 0;
  for (const element of elements.watchlist.querySelectorAll(".quote-lines [data-mx]")) {
    if (element.dataset.mx === "error" || element.dataset.mx === "muted") continue;
    const text = element.dataset.mxText ?? element.textContent;
    const prefix = element.dataset.mxPrefix ? Math.max(...matrix.assets.icons[element.dataset.mxPrefix].map((line) => line.length)) + 2 : 0;
    widest = Math.max(widest, matrixTextColumns(text, true) + prefix);
  }
  elements.watchlist.style.setProperty("--mx-quote-width", `${Math.ceil(((widest + 2) * pitch) / ratio)}px`);
  scheduleMatrixPaint();
}
async function enableMatrixCards() {
  if (typeof window.winTicker.getMatrixAssets !== "function") return;
  try {
    matrix.assets = await window.winTicker.getMatrixAssets();
    elements.watchlist.classList.add("matrix-cards");
    [...elements.watchlist.children].forEach((row) => fillQuotePreview(row));
    layoutMatrixCards();
  } catch (error) {
    console.error("Dot-matrix cards are unavailable:", error);
  }
}
function fillInstrumentLines(row) {
  const instrument = instrumentDetails(row.dataset.symbol);
  const label = [instrument.typeLabel, instrument.exchange, instrument.currency].filter(Boolean).join(" · ") || "Instrument";
  const button = row.querySelector(".symbol-button");
  const labelLine = button.querySelector("span");
  labelLine.textContent = label; labelLine.dataset.mxText = label.toUpperCase();
  button.querySelector("small").textContent = instrument.name;
}
function quoteSummary(symbol, quote, failure, hidden) {
  if (hidden) return `${symbol}: hidden from the ticker`;
  if (failure) return `${symbol}: ${failure.error || "quote unavailable"}`;
  if (!quote) return `${symbol}: waiting for quote`;
  const market = MARKET_STATE_LABELS[String(quote.marketState || "").toUpperCase()];
  return [`${symbol} ${priceText(quote)}`, percentText(quote), market].filter(Boolean).join(" · ");
}
// Fills a card's quote column; the same elements serve the dot-matrix and the plain HTML card.
function fillQuotePreview(row) {
  const symbol = row.dataset.symbol;
  const hidden = (state.settings?.hiddenSymbols || []).includes(symbol);
  const quote = hidden ? null : state.quotes.get(symbol) || null;
  const failure = hidden ? null : state.quoteFailures.get(symbol) || null;
  const preview = row.querySelector(".quote-preview");
  const alertActive = row.classList.contains("alert-active");
  const marketState = String(quote?.marketState || "").toUpperCase();
  const slot = preview.querySelector(".market-slot");
  const icon = hidden ? "" : alertActive ? "bell" : failure ? "warning" : quote && matrix.assets?.marketPatterns[marketState] ? `market:${marketState}` : "";
  if (icon) slot.dataset.mxIcon = icon; else delete slot.dataset.mxIcon;
  slot.dataset.mxRole = alertActive ? "alert" : "error";
  const price = preview.querySelector("strong"); const change = preview.querySelector("em"); const detail = preview.querySelector("span");
  price.textContent = hidden ? "Hidden" : quote ? priceText(quote) : failure ? "Quote unavailable" : "Waiting for quote";
  price.dataset.mxText = hidden ? "OFF" : quote ? priceText(quote) : failure ? (failure.errorStatus ? `ERR ${failure.errorStatus}` : "DATA ERR") : "- - -";
  price.dataset.mx = hidden || (!quote && !failure) ? "muted" : !quote ? "error" : alertActive ? "alert" : "price";
  const direction = quote?.changePercent > 0 ? "up" : quote?.changePercent < 0 ? "down" : "neutral";
  const hasChange = Boolean(quote) && !failure && Number.isFinite(quote.changePercent);
  change.textContent = hasChange ? percentText(quote) : "";
  change.dataset.mxText = hasChange ? `${quote.changePercent >= 0 ? "+" : ""}${quote.changePercent.toFixed(2)}%` : "";
  change.dataset.mx = direction;
  if (hasChange) change.dataset.mxPrefix = direction; else delete change.dataset.mxPrefix;
  change.className = direction === "neutral" ? "" : direction;
  detail.textContent = hidden ? "Not queried · not shown" : failure ? failureDetail(failure) : "";
  detail.dataset.mx = failure ? "error" : "muted";
  detail.className = failure ? "error" : "";
  detail.title = hidden ? "Not queried or shown in the ticker" : failure?.errorDetail || failure?.error || "";
  bindQuoteErrorDetail(detail, symbol, failure);
  preview.title = quoteSummary(symbol, quote, failure, hidden);
  scheduleMatrixPaint(row);
}
function bellIcon() { return `<svg class="bell-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>`; }
function eyeIcon(hidden) {
  return hidden
    ? `<svg class="eye-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6A2 2 0 0 0 13.4 13.4M9.9 5.2A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a17.5 17.5 0 0 1-2.1 3.1M6.6 6.6C3.6 8.4 2 12 2 12s3.5 7 10 7c1.6 0 3-.4 4.2-1"/></svg>`
    : `<svg class="eye-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`;
}
function quoteType(quote) {
  const type = String(quote?.instrumentType || "").toUpperCase();
  if (type.includes("ETF")) return { type: "etf", typeLabel: "ETF" };
  if (type.includes("INDEX")) return { type: "index", typeLabel: "Index" };
  if (type.includes("CURRENCY")) return { type: "currency", typeLabel: "Currency" };
  if (type.includes("CRYPTO")) return { type: "cryptocurrency", typeLabel: "Crypto" };
  return { type: "equity", typeLabel: "Stock" };
}

function instrumentDetails(symbol) {
  const quote = state.quotes.get(symbol);
  const stored = state.instrumentMetadata.get(symbol) || {};
  const fallbackType = quoteType(quote);
  return {
    symbol,
    name: stored.name && stored.name !== symbol ? stored.name : quote?.shortName || symbol,
    type: stored.type || fallbackType.type,
    typeLabel: stored.typeLabel || fallbackType.typeLabel,
    exchange: stored.exchange || quote?.exchange || "",
    currency: stored.currency || quote?.currency || "",
  };
}

function instrumentName(symbol) { return instrumentDetails(symbol).name; }

const INSTRUMENT_TYPE_ORDER = Object.freeze({ equity: 0, etf: 1, index: 2, currency: 3, cryptocurrency: 4 });
function compareSymbols(left, right) {
  return left.localeCompare(right, "en", { sensitivity: "base", numeric: true });
}
function compareRowsAlphabetically(left, right) {
  return compareSymbols(left.dataset.symbol, right.dataset.symbol);
}
function compareRowsByType(left, right) {
  const leftRank = INSTRUMENT_TYPE_ORDER[instrumentDetails(left.dataset.symbol).type] ?? Number.MAX_SAFE_INTEGER;
  const rightRank = INSTRUMENT_TYPE_ORDER[instrumentDetails(right.dataset.symbol).type] ?? Number.MAX_SAFE_INTEGER;
  return leftRank - rightRank || compareRowsAlphabetically(left, right);
}
function rowsMatchOrder(rows, sorted) {
  return rows.every((row, index) => row === sorted[index]);
}
function sortWatchlist(compare) {
  const rows = [...elements.watchlist.children].sort(compare);
  elements.watchlist.replaceChildren(...rows); renumberRows(); updateAddAvailability(); void saveWatchlist();
}

function moveRowWithKeyboard(row, direction) {
  const rows = [...elements.watchlist.children];
  const index = rows.indexOf(row);
  const target = rows[index + direction];
  if (!target) return;
  if (direction < 0) target.before(row);
  else target.after(row);
  renumberRows(); updateAddAvailability();
  row.querySelector(".drag-handle").focus();
  void saveWatchlist();
}

function finishRowDrag() {
  if (!draggedRow) return;
  const changed = dragStartOrder !== currentSymbols().join("\0");
  draggedRow.classList.remove("dragging");
  draggedRow = null; dragStartOrder = "";
  renumberRows(); updateAddAvailability();
  if (changed) void saveWatchlist();
}

function confirmAlertRemoval(symbol, action) {
  const count = state.alerts.filter((alert) => alert.symbol === symbol).length;
  return !count || confirm(`${action} ${symbol} will also delete ${count} alert${count === 1 ? "" : "s"}. Continue?`);
}

function createStockRow(symbol, index) {
  const hidden = (state.settings.hiddenSymbols || []).includes(symbol);
  const failure = hidden ? null : state.quoteFailures.get(symbol);
  const symbolAlerts = state.alerts.filter((alert) => alert.symbol === symbol);
  const activeAlert = !hidden && symbolAlerts.some((alert) => alert.status === "triggered");
  const row = document.createElement("div");
  row.className = `stock-row${hidden ? " symbol-hidden" : ""}${activeAlert ? " alert-active" : ""}${failure ? " quote-error" : ""}`; row.dataset.symbol = symbol;
  row.innerHTML = `
    <canvas class="card-matrix" aria-hidden="true"></canvas>
    <button class="drag-handle" type="button" draggable="true" data-mx-icon="grip" title="Drag to reorder ${escapeHtml(symbol)}" aria-label="Move ${escapeHtml(symbol)}, position ${index + 1}">${gripIcon()}</button>
    <div class="symbol-field"><button class="symbol-button" type="button" title="Change ${escapeHtml(symbol)}" aria-label="Change ${escapeHtml(symbol)}"><span data-mx="label"></span><span class="symbol-line"><strong data-mx="symbol">${escapeHtml(symbol)}</strong><small data-mx="name"></small></span></button></div>
    <div class="quote-preview"><i class="market-slot" aria-hidden="true"></i><div class="quote-lines"><strong data-mx-align="right"></strong><em data-mx-align="right"></em><span data-mx-align="right"></span></div></div>
    <button class="visibility-button${hidden ? " hidden" : ""}" type="button" data-mx-icon="${hidden ? "eyeClosed" : "eye"}" title="${hidden ? "Show" : "Hide"} ${escapeHtml(symbol)} in the ticker" aria-label="${hidden ? "Show" : "Hide"} ${escapeHtml(symbol)} in the ticker" aria-pressed="${String(!hidden)}">${eyeIcon(hidden)}</button>
    <button class="alert-button${symbolAlerts.length ? " configured" : ""}${activeAlert ? " active" : ""}" type="button" data-mx-icon="bell"${symbolAlerts.length ? ` data-mx-badge="${symbolAlerts.length}"` : ""} title="Price alerts for ${escapeHtml(symbol)}" aria-label="Manage price alerts for ${escapeHtml(symbol)}">${bellIcon()}${symbolAlerts.length ? `<span>${symbolAlerts.length}</span>` : ""}</button>
    <button class="remove-button" type="button" data-mx-icon="trash" title="Remove ${escapeHtml(symbol)}" aria-label="Remove ${escapeHtml(symbol)}">${removeIcon()}</button>`;
  row.querySelector(".symbol-button").addEventListener("click", (event) => openInstrumentPicker(row, event.currentTarget));
  row.querySelector(".visibility-button").addEventListener("click", (event) => void toggleSymbolVisibility(row, event.currentTarget));
  row.querySelector(".alert-button").addEventListener("click", (event) => openAlertModal(symbol, event.currentTarget));
  fillInstrumentLines(row);
  fillQuotePreview(row);
  watchMatrixCard(row);
  const handle = row.querySelector(".drag-handle");
  handle.addEventListener("dragstart", (event) => {
    draggedRow = row; dragStartOrder = currentSymbols().join("\0");
    event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", symbol);
    const bounds = row.getBoundingClientRect();
    event.dataTransfer.setDragImage(row, event.clientX - bounds.left, event.clientY - bounds.top);
    requestAnimationFrame(() => { if (draggedRow === row) row.classList.add("dragging"); });
  });
  handle.addEventListener("dragend", finishRowDrag);
  handle.addEventListener("keydown", (event) => {
    if (!event.altKey || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault(); moveRowWithKeyboard(row, event.key === "ArrowUp" ? -1 : 1);
  });
  row.addEventListener("dragover", (event) => {
    if (!draggedRow || draggedRow === row) return;
    event.preventDefault(); event.dataTransfer.dropEffect = "move";
    const bounds = row.getBoundingClientRect();
    if (event.clientY < bounds.top + bounds.height / 2) row.before(draggedRow);
    else row.after(draggedRow);
    renumberRows();
  });
  row.addEventListener("drop", (event) => { event.preventDefault(); finishRowDrag(); });
  row.querySelector(".remove-button").addEventListener("click", () => {
    if (elements.watchlist.children.length <= 1) return showToast("WinTicker needs at least one instrument.", "error");
    if (!confirmAlertRemoval(symbol, "Removing")) return;
    row.remove(); renumberRows(); updateAddAvailability(); void saveWatchlist();
  });
  return row;
}

async function toggleSymbolVisibility(row, button) {
  const symbol = row.dataset.symbol;
  if (!state.settings.symbols.includes(symbol)) {
    showToast("Wait for this instrument to finish saving before changing its visibility.", "error");
    return;
  }
  const visible = row.classList.contains("symbol-hidden");
  button.disabled = true;
  try {
    applySnapshot(await window.winTicker.setSymbolVisibility(symbol, visible));
    showToast(`${symbol} is now ${visible ? "shown in" : "hidden from"} the ticker.`);
  } catch (error) {
    button.disabled = false;
    showToast(error.message || String(error), "error");
  }
}

function renumberRows() {
  [...elements.watchlist.children].forEach((row, index) => {
    row.querySelector(".drag-handle").setAttribute("aria-label", `Move ${row.dataset.symbol}, position ${index + 1}`);
  });
}
function updateAddAvailability() {
  const rows = [...elements.watchlist.children];
  elements.addSymbolButton.disabled = state.watchlistSaving;
  const alphabetic = [...rows].sort(compareRowsAlphabetically);
  const byType = [...rows].sort(compareRowsByType);
  elements.sortSymbolsButton.disabled = state.watchlistSaving || rows.length < 2 || rowsMatchOrder(rows, alphabetic);
  elements.sortByTypeButton.disabled = state.watchlistSaving || rows.length < 2 || rowsMatchOrder(rows, byType);
  updateRefreshWarnings();
}
function renderWatchlist() {
  const symbols = state.settings?.symbols || [];
  elements.watchlist.replaceChildren(...symbols.map(createStockRow)); updateAddAvailability();
}

function alertTypeText(type, threshold) {
  const value = Number(threshold).toLocaleString("en-US", { maximumFractionDigits: 4 });
  if (type === "price-above") return `Price ≥ ${value}`;
  if (type === "price-below") return `Price ≤ ${value}`;
  if (type === "percent-above") return `Daily change ≥ +${value}%`;
  return `Daily change ≤ -${value}%`;
}

function alertStatusText(status) {
  return ({ armed: "Armed", triggered: "Triggered", resolved: "Completed", acknowledged: "Acknowledged", disabled: "Disabled" })[status] || status;
}

function updateAlertEditor() {
  const percent = elements.alertType.value.startsWith("percent");
  const quote = state.quotes.get(state.alertEditor.symbol);
  elements.alertValuePrefix.textContent = percent ? "" : quote?.currency === "USD" ? "$" : `${quote?.currency || ""} `;
  elements.alertValueSuffix.textContent = percent ? "%" : "";
  elements.alertHint.textContent = "Fires once on a future crossing, then remains saved until you rearm it.";
}

function resetAlertEditor() {
  state.alertEditor.editingId = null;
  elements.alertType.value = "price-above";
  elements.alertThreshold.value = "";
  elements.alertSaveButton.textContent = "Create alert";
  elements.alertCancelEditButton.hidden = true;
  updateAlertEditor();
}

function refreshAlertDecorations() {
  [...elements.watchlist.children].forEach((row) => {
    const symbolAlerts = state.alerts.filter((alert) => alert.symbol === row.dataset.symbol);
    const active = !row.classList.contains("symbol-hidden") && symbolAlerts.some((alert) => alert.status === "triggered");
    row.classList.toggle("alert-active", active);
    const button = row.querySelector(".alert-button");
    button.classList.toggle("configured", symbolAlerts.length > 0);
    button.classList.toggle("active", active);
    button.innerHTML = `${bellIcon()}${symbolAlerts.length ? `<span>${symbolAlerts.length}</span>` : ""}`;
    if (symbolAlerts.length) button.dataset.mxBadge = String(symbolAlerts.length); else delete button.dataset.mxBadge;
    fillQuotePreview(row);
  });
}

function renderAlertList() {
  const symbolAlerts = state.alerts.filter((alert) => alert.symbol === state.alertEditor.symbol);
  elements.alertCount.textContent = `${symbolAlerts.length} alert${symbolAlerts.length === 1 ? "" : "s"}`;
  elements.alertPollNote.textContent = `Evaluated with every live update when available, or each refresh · REST interval ${state.settings.refreshMinutes} min.`;
  if (!symbolAlerts.length) {
    elements.alertList.innerHTML = '<div class="alert-empty">No alerts configured for this instrument.</div>';
    return;
  }
  elements.alertList.innerHTML = symbolAlerts.map((alert) => {
    const primaryAction = alert.status === "armed" ? "Disable" : alert.status === "triggered" ? "Acknowledge" : "Rearm";
    const primaryStatus = alert.status === "armed" ? "disabled" : alert.status === "triggered" ? "acknowledged" : "armed";
    return `<div class="alert-item${alert.status === "triggered" ? " triggered" : ""}" data-id="${escapeHtml(alert.id)}">
      <div><strong>${escapeHtml(alertTypeText(alert.type, alert.threshold))}</strong><span class="alert-status ${escapeHtml(alert.status)}">${escapeHtml(alertStatusText(alert.status))}</span></div>
      <div class="alert-item-actions">
        <button type="button" data-action="edit">Edit</button>
        <button type="button" data-action="status" data-status="${primaryStatus}">${primaryAction}</button>
        <button type="button" data-action="delete">Delete</button>
      </div>
    </div>`;
  }).join("");
  elements.alertList.querySelectorAll("button").forEach((button) => button.addEventListener("click", () => {
    const item = button.closest(".alert-item");
    const alert = state.alerts.find((candidate) => candidate.id === item.dataset.id);
    if (!alert) return;
    if (button.dataset.action === "edit") {
      state.alertEditor.editingId = alert.id;
      elements.alertType.value = alert.type;
      elements.alertThreshold.value = alert.threshold;
      elements.alertSaveButton.textContent = "Save alert";
      elements.alertCancelEditButton.hidden = false;
      updateAlertEditor(); elements.alertThreshold.focus(); elements.alertThreshold.select();
    } else if (button.dataset.action === "status") {
      void setAlertStatus(alert.id, button.dataset.status);
    } else if (button.dataset.action === "delete" && confirm(`Delete this ${alert.symbol} alert?`)) {
      void deleteAlert(alert.id);
    }
  }));
}

function openAlertModal(symbol, returnFocus) {
  if (!state.settings.symbols.includes(symbol)) return showToast("Save this instrument before creating an alert.", "error");
  if (!state.quotes.has(symbol)) return showToast("Wait for a valid quote before creating an alert.", "error");
  state.alertEditor.symbol = symbol; state.alertEditor.returnFocus = returnFocus;
  const quote = state.quotes.get(symbol);
  elements.alertTitle.textContent = `${symbol} alerts`;
  elements.alertCurrent.textContent = `${priceText(quote)} · ${percentText(quote)}`;
  elements.alertModal.hidden = false;
  resetAlertEditor(); renderAlertList(); elements.alertType.focus();
}

function closeAlertModal() {
  elements.alertModal.hidden = true;
  state.alertEditor.returnFocus?.focus();
  state.alertEditor.symbol = null; state.alertEditor.editingId = null; state.alertEditor.returnFocus = null;
}

function applyAlertSnapshot(snapshot) {
  state.alerts = Array.isArray(snapshot.alerts) ? snapshot.alerts : [];
  refreshAlertDecorations();
  if (!elements.alertModal.hidden) renderAlertList();
}

async function saveAlert() {
  const threshold = Number(elements.alertThreshold.value.trim().replace(",", "."));
  if (!Number.isFinite(threshold) || threshold <= 0) return showToast("Enter a valid positive target.", "error");
  elements.alertSaveButton.disabled = true;
  try {
    const snapshot = await window.winTicker.saveAlert({
      id: state.alertEditor.editingId, symbol: state.alertEditor.symbol, type: elements.alertType.value, threshold,
    });
    applyAlertSnapshot(snapshot); resetAlertEditor(); showToast("Price alert saved.");
  } catch (error) { showToast(error.message || String(error), "error"); }
  finally { elements.alertSaveButton.disabled = false; }
}

async function setAlertStatus(id, status) {
  try { applyAlertSnapshot(await window.winTicker.setAlertStatus(id, status)); }
  catch (error) { showToast(error.message || String(error), "error"); }
}

async function deleteAlert(id) {
  try { applyAlertSnapshot(await window.winTicker.deleteAlert(id)); showToast("Price alert deleted."); }
  catch (error) { showToast(error.message || String(error), "error"); }
}

function pickerCapacity() { return state.picker.replaceRow ? 1 : Infinity; }
function resultAlreadyTracked(symbol) { const replaced = state.picker.replaceRow?.dataset.symbol; return currentSymbols().includes(symbol) && symbol !== replaced; }
function resultIsCurrent(symbol) { return state.picker.replaceRow?.dataset.symbol === symbol; }
function providerSupportsInstrument() { return true; }
function providerRestrictionText(item) {
  return "Not supported by the active provider";
}
function filteredPickerItems() {
  const query = state.picker.query.trim().toLocaleLowerCase("en-US");
  return state.picker.items.filter((item) => (state.picker.filter === "all" || item.type === state.picker.filter)
    && (!query || item.symbol.toLocaleLowerCase("en-US").includes(query) || item.name.toLocaleLowerCase("en-US").includes(query)));
}

function renderPickerSelection() {
  const count = state.picker.selected.size; const capacity = pickerCapacity();
  const restrictedCrypto = false;
  elements.instrumentConfirmButton.disabled = count === 0;
  elements.instrumentConfirmButton.textContent = state.picker.replaceRow ? "Replace symbol" : `Add selected${count ? ` (${count})` : ""}`;
  elements.instrumentSelectionSummary.textContent = state.picker.replaceRow
    ? count ? "Ready to replace this instrument"
      : restrictedCrypto ? "Finnhub Stock does not support cryptocurrencies in WinTicker"
        : "Select a replacement instrument"
    : count ? `${count} selected · no watchlist limit`
      : restrictedCrypto ? "Finnhub Stock does not support cryptocurrencies in WinTicker"
        : "No watchlist limit";
}

function renderPickerResults() {
  const items = filteredPickerItems();
  elements.instrumentListTitle.textContent = state.picker.query ? "Search results" : "Popular";
  if (state.picker.loading && !items.length) {
    elements.instrumentResults.innerHTML = '<div class="instrument-empty">Searching Yahoo Finance…</div>';
  } else if (!items.length) {
    elements.instrumentResults.innerHTML = '<div class="instrument-empty">No instruments match this search and category.<br>Try another name, symbol, or filter.</div>';
  } else {
    elements.instrumentResults.innerHTML = items.map((item) => {
      const selected = state.picker.selected.has(item.symbol); const tracked = resultAlreadyTracked(item.symbol);
      const current = resultIsCurrent(item.symbol); const unsupported = !providerSupportsInstrument(item);
      const disabled = tracked || current || unsupported;
      const market = [item.exchange, item.currency].filter(Boolean).join(" · ") || "Yahoo Finance";
      const detail = current ? "Current instrument" : tracked ? "Already tracked" : unsupported ? providerRestrictionText(item) : market;
      const badge = current ? "Current" : unsupported ? "Unavailable" : item.typeLabel;
      return `<button class="instrument-result${selected ? " selected" : ""}${current ? " current" : ""}${unsupported && !current ? " unsupported" : ""}" type="button" role="option" data-symbol="${escapeHtml(item.symbol)}" aria-selected="${selected}"${current ? ' aria-current="true"' : ""} ${disabled ? "disabled" : ""}>
        <span class="instrument-result-symbol"><strong>${escapeHtml(item.symbol)}</strong><span>${escapeHtml(detail)}</span></span>
        <span class="instrument-result-name"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.typeLabel)}</span></span>
        <span class="instrument-type-badge${current ? " current" : unsupported ? " unavailable" : ""}">${escapeHtml(badge)}</span><span class="instrument-result-check" aria-hidden="true">${unsupported && !current ? "—" : "✓"}</span></button>`;
    }).join("");
    elements.instrumentResults.querySelectorAll(".instrument-result:not(:disabled)").forEach((button) => button.addEventListener("click", () => togglePickerSelection(button.dataset.symbol)));
  }
  renderPickerSelection();
}

function togglePickerSelection(symbol) {
  if (state.picker.selected.has(symbol)) state.picker.selected.delete(symbol);
  else {
    const item = state.picker.items.find((candidate) => candidate.symbol === symbol); if (!item) return;
    if (resultIsCurrent(symbol) || resultAlreadyTracked(symbol) || !providerSupportsInstrument(item)) return;
    if (state.picker.replaceRow) state.picker.selected.clear();
    if (Number.isFinite(pickerCapacity()) && state.picker.selected.size >= pickerCapacity()) return;
    state.picker.selected.set(symbol, item);
  }
  renderPickerResults();
}

async function loadPickerItems(query = "") {
  const requestId = ++state.picker.requestId; state.picker.loading = true;
  elements.instrumentSearchStatus.textContent = query ? "Searching Yahoo Finance…" : "Loading popular instruments…"; renderPickerResults();
  try {
    const items = await window.winTicker.searchInstruments(query);
    if (requestId !== state.picker.requestId || elements.instrumentModal.hidden) return;
    state.picker.items = items; items.forEach((item) => state.instrumentMetadata.set(item.symbol, item));
    elements.instrumentSearchStatus.textContent = `${items.length} instrument${items.length === 1 ? "" : "s"}`;
  } catch (error) {
    if (requestId !== state.picker.requestId) return;
    state.picker.items = []; elements.instrumentSearchStatus.textContent = "Yahoo Finance unavailable"; showToast(error.message || String(error), "error");
  } finally {
    if (requestId === state.picker.requestId) { state.picker.loading = false; renderPickerResults(); }
  }
}

function openInstrumentPicker(replaceRow = null, returnFocus = elements.addSymbolButton) {
  clearTimeout(searchTimer);
  Object.assign(state.picker, { items: [], filter: "all", query: "", loading: true, replaceRow, returnFocus }); state.picker.selected.clear();
  elements.instrumentTitle.textContent = replaceRow ? `Replace ${replaceRow.dataset.symbol}` : "Add instruments";
  elements.instrumentSearchInput.value = "";
  elements.instrumentFilters.querySelectorAll(".instrument-filter").forEach((button) => { const active = button.dataset.type === "all"; button.classList.toggle("active", active); button.setAttribute("aria-pressed", String(active)); });
  elements.instrumentModal.hidden = false; elements.addSymbolButton.setAttribute("aria-expanded", "true"); renderPickerResults(); elements.instrumentSearchInput.focus(); void loadPickerItems();
}

function closeInstrumentPicker() {
  clearTimeout(searchTimer); state.picker.requestId += 1; elements.instrumentModal.hidden = true; elements.addSymbolButton.setAttribute("aria-expanded", "false");
  const returnFocus = state.picker.returnFocus; state.picker.replaceRow = null; state.picker.returnFocus = null; if (returnFocus?.isConnected) returnFocus.focus();
}

function confirmPickerSelection() {
  const selected = [...state.picker.selected.values()];
  if (!selected.length || elements.instrumentConfirmButton.disabled) return;

  const existingSymbols = new Set(currentSymbols());
  if (state.picker.replaceRow) existingSymbols.delete(state.picker.replaceRow.dataset.symbol);
  const uniqueSelected = selected.filter((item) => {
    if (existingSymbols.has(item.symbol)) return false;
    existingSymbols.add(item.symbol);
    return true;
  });
  if (!uniqueSelected.length) { closeInstrumentPicker(); return; }
  if (state.picker.replaceRow && !confirmAlertRemoval(state.picker.replaceRow.dataset.symbol, "Replacing")) return;

  elements.instrumentConfirmButton.disabled = true;
  state.picker.selected.clear();
  uniqueSelected.forEach((item) => state.instrumentMetadata.set(item.symbol, item));
  if (state.picker.replaceRow) {
    const row = state.picker.replaceRow; const index = [...elements.watchlist.children].indexOf(row); const replacement = createStockRow(uniqueSelected[0].symbol, index);
    row.replaceWith(replacement); state.picker.returnFocus = replacement.querySelector(".symbol-button");
  } else {
    const start = elements.watchlist.children.length;
    uniqueSelected.forEach((item, offset) => elements.watchlist.append(createStockRow(item.symbol, start + offset)));
  }
  renumberRows(); updateAddAvailability(); closeInstrumentPicker(); void saveWatchlist();
}

function renderSettings() {
  elements.dataProvider.value = state.settings.dataProvider || "yahoo"; elements.cryptoProvider.value = state.settings.cryptoProvider || "binance"; elements.refreshMinutes.value = String(state.settings.refreshMinutes); elements.theme.value = state.settings.theme;
  for (const [control, enabled] of [[elements.launchAtLogin, state.settings.launchAtLogin], [elements.useAppBar, state.settings.useAppBar], [elements.showTitle, state.settings.showTitle], [elements.showExtendedHours, state.settings.showExtendedHours], [elements.pauseOnHover, state.settings.pauseOnHover], [elements.pulseOnUpdate, state.settings.pulseOnUpdate]]) {
    control.classList.toggle("on", enabled); control.setAttribute("aria-checked", String(enabled));
  }
  elements.displayMode.value = state.settings.displayMode; elements.transition.value = state.settings.transition; elements.motionSpeed.value = state.settings.motionSpeed;
  elements.holdSeconds.value = String(state.settings.holdSeconds); elements.scrollDirection.value = state.settings.scrollDirection;
  const metrics = new Set(state.settings.metrics || ["percent"]);
  for (const checkbox of metricCheckboxes) checkbox.checked = metrics.has(checkbox.value);
  const alpaca = state.providerCredentials?.alpaca || {};
  elements.alpacaCredentialStatus.textContent = alpaca.configured ? `Encrypted key ${alpaca.keyHint}` : "Not configured";
  elements.alpacaStreamStatus.textContent = alpaca.streamState === "live" ? "Live stream" : alpaca.streamState === "partial" ? "Partially live" : alpaca.streamState === "connecting" ? "Connecting…" : alpaca.streamState === "error" ? "Reconnecting…" : "REST fallback";
  elements.alpacaStreamStatus.classList.toggle("live", ["live", "partial"].includes(alpaca.streamState));
  elements.alpacaKeyId.value = ""; elements.alpacaSecretKey.value = "";
  elements.alpacaClearButton.hidden = !alpaca.configured;
  const finnhub = state.providerCredentials?.finnhub || {};
  elements.finnhubCredentialStatus.textContent = finnhub.configured ? `Encrypted key ${finnhub.keyHint}` : "Not configured";
  elements.finnhubStreamStatus.textContent = finnhub.streamState === "live" ? "Live stream" : finnhub.streamState === "connecting" ? "Connecting…" : finnhub.streamState === "error" ? "Reconnecting…" : "REST fallback";
  elements.finnhubStreamStatus.classList.toggle("live", finnhub.streamState === "live");
  elements.finnhubApiKey.value = "";
  elements.finnhubClearButton.hidden = !finnhub.configured;
  const binance = state.providerCredentials?.binance || {};
  elements.binanceStreamStatus.textContent = binance.streamState === "live" ? "Live stream" : binance.streamState === "connecting" ? "Connecting…" : binance.streamState === "error" ? "Reconnecting…" : "REST fallback";
  elements.binanceStreamStatus.classList.toggle("live", binance.streamState === "live");
  updateSettingsAvailability(); applyTheme(state.settings.theme); renderThemeToggle(state.settings.theme);
  updateRefreshWarnings();
}

function settingsPayload(symbols) {
  const instruments = symbols.map((symbol) => instrumentDetails(symbol));
  const hiddenSymbols = (state.settings.hiddenSymbols || []).filter((symbol) => symbols.includes(symbol));
  return { symbols, hiddenSymbols, instruments, dataProvider: elements.dataProvider.value, cryptoProvider: elements.cryptoProvider.value, rotationSeconds: 5, refreshMinutes: Number(elements.refreshMinutes.value), launchAtLogin: elements.launchAtLogin.classList.contains("on"),
    updatesPaused: state.settings.updatesPaused === true,
    useAppBar: elements.useAppBar.classList.contains("on"),
    theme: elements.theme.value, showTitle: elements.showTitle.classList.contains("on"), showExtendedHours: elements.showExtendedHours.classList.contains("on"),
    showPercentage: selectedMetrics().includes("percent"), displayMode: elements.displayMode.value, transition: elements.transition.value,
    motionSpeed: elements.motionSpeed.value, holdSeconds: Number(elements.holdSeconds.value), scrollDirection: elements.scrollDirection.value,
    metrics: selectedMetrics(),
    pauseOnHover: elements.pauseOnHover.classList.contains("on"), pulseOnUpdate: elements.pulseOnUpdate.classList.contains("on") };
}

function setWatchlistBusy(busy) {
  state.watchlistSaving = busy;
  elements.watchlist.setAttribute("aria-busy", String(busy));
  elements.settingsButton.disabled = busy;
  [...elements.watchlist.children].forEach((row) => {
    row.querySelectorAll("button").forEach((button) => { button.disabled = busy; });
    row.querySelector(".drag-handle").draggable = !busy;
  });
  updateAddAvailability();
}

async function saveWatchlist() {
  if (state.watchlistSaving) return;
  const symbols = currentSymbols();
  if (!symbols.length || new Set(symbols).size !== symbols.length) {
    renderWatchlist();
    showToast("The watchlist could not be saved because every instrument must be unique.", "error");
    return;
  }
  setWatchlistBusy(true);
  try {
    applySnapshot(await window.winTicker.saveSettings(settingsPayload(symbols)));
  } catch (error) {
    renderWatchlist();
    showToast(`${error.message || String(error)} The last saved watchlist was restored.`, "error");
  } finally {
    setWatchlistBusy(false);
  }
}

async function saveAlpacaCredentials() {
  if (state.settingsSaving) return;
  const keyId = elements.alpacaKeyId.value.trim();
  const secretKey = elements.alpacaSecretKey.value.trim();
  if (!keyId || !secretKey) return showToast("Enter both Alpaca credentials.", "error");
  setSettingsBusy(true); elements.alpacaConnectButton.textContent = "Verifying…";
  try {
    applySnapshot(await window.winTicker.saveAlpacaCredentials({ keyId, secretKey }), true);
    showToast("Alpaca credentials verified and encrypted.");
  } catch (error) {
    showToast(error.message || String(error), "error");
  } finally {
    elements.alpacaKeyId.value = ""; elements.alpacaSecretKey.value = "";
    elements.alpacaConnectButton.textContent = "Verify and save"; setSettingsBusy(false);
  }
}

async function clearAlpacaCredentials() {
  if (state.settingsSaving || !confirm("Remove the encrypted Alpaca credentials from this computer?")) return;
  setSettingsBusy(true);
  try { applySnapshot(await window.winTicker.clearAlpacaCredentials(), true); showToast("Alpaca credentials removed."); }
  catch (error) { showToast(error.message || String(error), "error"); }
  finally { setSettingsBusy(false); }
}

async function saveFinnhubApiKey() {
  if (state.settingsSaving) return;
  const apiKey = elements.finnhubApiKey.value.trim();
  if (!apiKey) return showToast("Enter the Finnhub API key.", "error");
  setSettingsBusy(true); elements.finnhubConnectButton.textContent = "Verifying…";
  try {
    applySnapshot(await window.winTicker.saveFinnhubApiKey(apiKey), true);
    showToast("Finnhub API key verified and encrypted.");
  } catch (error) {
    showToast(error.message || String(error), "error");
  } finally {
    elements.finnhubApiKey.value = "";
    elements.finnhubConnectButton.textContent = "Verify and save"; setSettingsBusy(false);
  }
}

async function clearFinnhubApiKey() {
  if (state.settingsSaving || !confirm("Remove the encrypted Finnhub API key from this computer?")) return;
  setSettingsBusy(true);
  try { applySnapshot(await window.winTicker.clearFinnhubApiKey(), true); showToast("Finnhub API key removed."); }
  catch (error) { showToast(error.message || String(error), "error"); }
  finally { setSettingsBusy(false); }
}

async function saveModalSettings() {
  if (state.settingsSaving) return; setSettingsBusy(true);
  try { applySnapshot(await window.winTicker.saveSettings(settingsPayload(currentSymbols())), true); }
  catch (error) { renderSettings(); showToast(error.message || String(error), "error"); }
  finally { setSettingsBusy(false); }
}

function renderStatus(errors = 0) {
  const badge = elements.statusBadge; const label = badge.querySelector("strong");
  const paused = state.settings?.updatesPaused === true;
  elements.refreshButton.classList.toggle("spinning", state.refreshing); elements.refreshButton.disabled = state.refreshing || paused; badge.classList.remove("live", "error");
  if (paused) label.textContent = "Paused";
  else if (state.refreshing) label.textContent = "Updating";
  else if (errors > 0 && state.quotes.size === 0) { badge.classList.add("error"); label.textContent = "Offline"; }
  else { badge.classList.add("live"); label.textContent = errors > 0 ? "Partially live" : "Live"; }
  renderRefreshTiming();
}

function footerStatusIcon(kind) {
  if (kind === "idle") return `<span class="status-ready-dot"></span>`;
  const paths = {
    busy: "M6 2v6l4 4-4 4v6h12v-6l-4-4 4-4V2H6Zm10 14.5V20H8v-3.5l4-4 4 4ZM12 11 8 7.5V4h8v3.5L12 11Z",
    success: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9Z",
    error: "M11 15h2v2h-2v-2Zm0-8h2v6h-2V7Zm1-5a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z",
    update: "M17 18.5H7V17h10v1.5ZM12 3v9.17l3.59-3.58L17 10l-5 5-5-5 1.41-1.41L11 12.17V3h1Z",
  };
  return `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[kind] || paths.error}"/></svg>`;
}

function renderFooterMessage(kind, message, releaseUrl = null) {
  elements.footerStatus.className = `status-message ${kind}`;
  elements.footerStatusIndicator.innerHTML = footerStatusIcon(kind);
  elements.lastUpdated.textContent = message;
  elements.updateDownload.hidden = !(kind === "update" && releaseUrl);
  elements.updateDownload.dataset.url = releaseUrl || "";
}

function providerName(provider, crypto = false) {
  if (provider === "binance") return "Binance Crypto";
  if (provider === "alpaca") return crypto ? "Alpaca Crypto" : "Alpaca IEX";
  return ({ yahoo: "Yahoo Finance", finnhub: "Finnhub Stock" })[provider] || "Market data";
}

function activeProviderRoutes() {
  const hidden = new Set(state.settings?.hiddenSymbols || []);
  const symbols = (currentSymbols().length ? currentSymbols() : state.settings?.symbols || []).filter((symbol) => !hidden.has(symbol));
  const routes = [];
  if (symbols.some((symbol) => instrumentDetails(symbol).type !== "cryptocurrency")) routes.push({ provider: state.settings?.dataProvider, crypto: false });
  if (symbols.some((symbol) => instrumentDetails(symbol).type === "cryptocurrency")) routes.push({ provider: state.settings?.cryptoProvider, crypto: true });
  return routes.filter((route) => route.provider);
}

function activeProviderName() {
  const routes = activeProviderRoutes();
  if (!routes.length) return providerName(state.settings?.dataProvider);
  return routes.map((route) => providerName(route.provider, route.crypto)).join(" + ");
}

function activeProviderStreams() {
  return activeProviderRoutes().some((route) => ["live", "partial"].includes(state.providerCredentials?.[route.provider]?.streamState));
}

function renderRefreshTiming() {
  renderFailureCountdowns();
  if (state.updateStatus) {
    renderFooterMessage(state.updateStatus.kind, state.updateStatus.message, state.updateStatus.releaseUrl);
    return;
  }
  if (state.settings?.updatesPaused) {
    renderFooterMessage("idle", "Updates paused · showing the last received prices");
    return;
  }
  const updated = state.lastUpdated
    ? `Updated ${new Date(state.lastUpdated).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
    : "Waiting for first update";
  if (state.refreshing) {
    renderFooterMessage("busy", `${updated} · Refreshing now…`);
    return;
  }
  const target = Number(state.nextRefreshAt);
  if (!Number.isFinite(target)) {
    renderFooterMessage("idle", `Market data from ${activeProviderName()} · ${updated}`);
    return;
  }
  const totalSeconds = Math.max(0, Math.ceil((target - Date.now()) / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  const source = activeProviderName();
  const live = activeProviderStreams() ? " · Streaming live" : "";
  const nextRefreshLabel = activeProviderStreams() ? "Next REST snapshot" : "Next refresh";
  renderFooterMessage("idle", `Market data from ${source}${live} · ${updated} · ${nextRefreshLabel} in ${minutes}:${seconds}`);
}

async function checkForUpdates() {
  if (!state.appVersion || elements.appVersion.disabled) return;
  state.updateStatus = { kind: "busy", message: "Checking for updates…", releaseUrl: null };
  elements.appVersion.disabled = true;
  renderRefreshTiming();
  try {
    const result = await window.winTicker.checkForUpdates();
    if (result.status === "available") {
      state.updateStatus = { kind: "update", message: `Version ${result.latestVersion} is available.`, releaseUrl: result.releaseUrl };
    } else if (result.status === "current") {
      state.updateStatus = { kind: "success", message: "WinTicker is up to date.", releaseUrl: null };
    } else {
      state.updateStatus = { kind: "error", message: "Could not check whether a newer version is available.", releaseUrl: null };
    }
  } catch {
    state.updateStatus = { kind: "error", message: "Could not check whether a newer version is available.", releaseUrl: null };
  } finally {
    elements.appVersion.disabled = false;
    renderRefreshTiming();
  }
}

function applySnapshot(snapshot, preserveForm = false) {
  state.settings = snapshot.settings; state.appBarPlatform = snapshot.appBarPlatform || {}; state.providerCredentials = snapshot.providerCredentials || {}; state.quotes = new Map(snapshot.quotes.filter((quote) => Number.isFinite(quote.price)).map((quote) => [quote.symbol, quote]));
  const persistedMetadata = new Map((snapshot.settings.instruments || []).map((item) => [item.symbol, item]));
  for (const [symbol, item] of state.instrumentMetadata) {
    if (snapshot.settings.symbols.includes(symbol) && !persistedMetadata.has(symbol)) persistedMetadata.set(symbol, item);
  }
  state.instrumentMetadata = persistedMetadata;
  state.quoteFailures = new Map(snapshot.quotes.filter((quote) => quote.error).map((quote) => [quote.symbol, quote]));
  state.alerts = Array.isArray(snapshot.alerts) ? snapshot.alerts : [];
  state.lastUpdated = snapshot.lastUpdated; state.nextRefreshAt = snapshot.nextRefreshAt; state.refreshing = snapshot.refreshing;
  const snapshotOrder = state.settings.symbols.join("\0");
  const preserveRows = preserveForm && (state.watchlistSaving || currentSymbols().join("\0") === snapshotOrder);
  if (!preserveRows) { renderWatchlist(); renderSettings(); }
  else [...elements.watchlist.children].forEach((row) => {
    const symbol = row.dataset.symbol;
    const hidden = (state.settings.hiddenSymbols || []).includes(symbol);
    const failure = hidden ? null : state.quoteFailures.get(symbol);
    fillInstrumentLines(row);
    row.classList.toggle("symbol-hidden", hidden);
    row.classList.toggle("quote-error", Boolean(failure));
    fillQuotePreview(row);
  });
  refreshAlertDecorations();
  layoutMatrixCards();
  if (!elements.alertModal.hidden && state.alertEditor.symbol) {
    const quote = state.quotes.get(state.alertEditor.symbol);
    if (quote) elements.alertCurrent.textContent = `${priceText(quote)} · ${percentText(quote)}`;
    renderAlertList();
  }
  renderStatus(snapshot.quotes.filter((quote) => quote.error).length);
}

elements.addSymbolButton.addEventListener("click", (event) => openInstrumentPicker(null, event.currentTarget));
elements.sortSymbolsButton.addEventListener("click", () => {
  sortWatchlist(compareRowsAlphabetically);
});
elements.sortByTypeButton.addEventListener("click", () => sortWatchlist(compareRowsByType));
elements.instrumentCloseButton.addEventListener("click", closeInstrumentPicker); elements.instrumentConfirmButton.addEventListener("click", confirmPickerSelection);
elements.instrumentModal.addEventListener("mousedown", (event) => { if (event.target === elements.instrumentModal) closeInstrumentPicker(); });
elements.instrumentSearchInput.addEventListener("input", () => {
  clearTimeout(searchTimer); state.picker.query = elements.instrumentSearchInput.value.trim(); renderPickerResults();
  searchTimer = setTimeout(() => void loadPickerItems(state.picker.query), state.picker.query ? 280 : 0);
});
elements.instrumentFilters.addEventListener("click", (event) => {
  const button = event.target.closest(".instrument-filter"); if (!button) return; state.picker.filter = button.dataset.type;
  elements.instrumentFilters.querySelectorAll(".instrument-filter").forEach((candidate) => { const active = candidate === button; candidate.classList.toggle("active", active); candidate.setAttribute("aria-pressed", String(active)); }); renderPickerResults();
});

elements.alertCloseButton.addEventListener("click", closeAlertModal);
elements.alertModal.addEventListener("mousedown", (event) => { if (event.target === elements.alertModal) closeAlertModal(); });
elements.alertType.addEventListener("change", updateAlertEditor);
elements.alertSaveButton.addEventListener("click", () => void saveAlert());
elements.alertThreshold.addEventListener("keydown", (event) => { if (event.key === "Enter") void saveAlert(); });
elements.alertCancelEditButton.addEventListener("click", resetAlertEditor);

elements.quoteErrorCloseButton.addEventListener("click", closeQuoteErrorModal);
elements.quoteErrorModal.addEventListener("mousedown", (event) => { if (event.target === elements.quoteErrorModal) closeQuoteErrorModal(); });

elements.settingsButton.addEventListener("click", openSettings); elements.settingsCloseButton.addEventListener("click", closeSettings);
elements.settingsModal.addEventListener("mousedown", (event) => { if (event.target === elements.settingsModal) closeSettings(); });
settingsNavButtons.forEach((button, index) => {
  button.addEventListener("click", () => selectSettingsPage(button.dataset.settingsPage));
  button.addEventListener("keydown", (event) => {
    let nextIndex = null;
    if (["ArrowDown", "ArrowRight"].includes(event.key)) nextIndex = (index + 1) % settingsNavButtons.length;
    if (["ArrowUp", "ArrowLeft"].includes(event.key)) nextIndex = (index - 1 + settingsNavButtons.length) % settingsNavButtons.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = settingsNavButtons.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    selectSettingsPage(settingsNavButtons[nextIndex].dataset.settingsPage, true);
  });
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (!elements.quoteErrorModal.hidden) closeQuoteErrorModal();
    else if (!elements.instrumentModal.hidden) closeInstrumentPicker();
    else if (!elements.alertModal.hidden) closeAlertModal();
    else if (!elements.settingsModal.hidden) closeSettings();
  }
});

[elements.dataProvider, elements.cryptoProvider, elements.refreshMinutes, elements.transition, elements.motionSpeed, elements.holdSeconds, elements.scrollDirection]
  .forEach((control) => control.addEventListener("change", saveModalSettings));
metricCheckboxes.forEach((checkbox) => checkbox.addEventListener("change", () => {
  if (selectedMetrics().length < MIN_METRICS) checkbox.checked = true;
  updateMetricAvailability();
  void saveModalSettings();
}));
elements.dataProvider.addEventListener("change", () => { updateSettingsAvailability(); updateRefreshWarnings(); });
elements.cryptoProvider.addEventListener("change", () => { updateSettingsAvailability(); updateRefreshWarnings(); });
elements.refreshMinutes.addEventListener("change", updateRefreshWarnings);
elements.displayMode.addEventListener("change", () => { updateSettingsAvailability(); void saveModalSettings(); });
elements.theme.addEventListener("change", () => { applyTheme(elements.theme.value); renderThemeToggle(elements.theme.value); void saveModalSettings(); });
elements.themeToggleButton.addEventListener("click", () => {
  if (!state.settings || state.settingsSaving) return;
  const current = THEME_SEQUENCE.includes(elements.theme.value) ? elements.theme.value : "system";
  const next = THEME_SEQUENCE[(THEME_SEQUENCE.indexOf(current) + 1) % THEME_SEQUENCE.length];
  elements.theme.value = next; applyTheme(next); renderThemeToggle(next); void saveModalSettings();
});
function bindSavedToggle(control, onChange = () => {}) { control.addEventListener("click", () => { const enabled = !control.classList.contains("on"); control.classList.toggle("on", enabled); control.setAttribute("aria-checked", String(enabled)); onChange(enabled); void saveModalSettings(); }); }
[elements.launchAtLogin, elements.showTitle, elements.showExtendedHours, elements.pauseOnHover, elements.pulseOnUpdate].forEach(bindSavedToggle);
bindSavedToggle(elements.useAppBar, (enabled) => { if (enabled) elements.displayMode.value = "tape"; updateSettingsAvailability(); });
elements.alpacaConnectButton.addEventListener("click", () => void saveAlpacaCredentials());
elements.alpacaClearButton.addEventListener("click", () => void clearAlpacaCredentials());
elements.alpacaSecretKey.addEventListener("keydown", (event) => { if (event.key === "Enter") void saveAlpacaCredentials(); });
elements.finnhubConnectButton.addEventListener("click", () => void saveFinnhubApiKey());
elements.finnhubClearButton.addEventListener("click", () => void clearFinnhubApiKey());
elements.finnhubApiKey.addEventListener("keydown", (event) => { if (event.key === "Enter") void saveFinnhubApiKey(); });

elements.refreshButton.addEventListener("click", async () => {
  state.refreshing = true; renderStatus();
  try { applySnapshot(await window.winTicker.refreshQuotes(), true); }
  catch (error) { state.refreshing = false; renderStatus(1); showToast(error.message || String(error), "error"); }
});

elements.closeButton.addEventListener("click", () => window.winTicker.hideWindow());
elements.appVersion.addEventListener("click", checkForUpdates);
elements.updateDownload.addEventListener("click", () => {
  const url = elements.updateDownload.dataset.url;
  if (url) void window.winTicker.openExternal(url);
});
elements.repositoryLink.addEventListener("click", (event) => {
  event.preventDefault();
  void window.winTicker.openExternal(event.currentTarget.href);
});
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (elements.theme.value === "system") { applyTheme("system"); renderThemeToggle("system"); } });
window.winTicker.onQuotesUpdated((snapshot) => applySnapshot(snapshot, true));
window.winTicker.onStatusUpdated((status) => { state.refreshing = status.refreshing; state.lastUpdated = status.lastUpdated; state.nextRefreshAt = status.nextRefreshAt; renderStatus(status.errors || 0); });
window.winTicker.onAlertsUpdated(applyAlertSnapshot);
void enableMatrixCards();
window.winTicker.bootstrap().then(applySnapshot).catch((error) => showToast(error.message || String(error), "error"));
window.winTicker.getAppVersion().then((version) => {
  state.appVersion = version;
  elements.appVersion.textContent = `v${version}`;
  elements.appVersion.title = `Check for updates (installed version ${version})`;
  elements.appVersion.disabled = false;
}).catch(() => { elements.appVersion.title = "Application version unavailable"; });
setInterval(renderRefreshTiming, 1000);
