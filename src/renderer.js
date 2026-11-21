const state = {
  settings: null, quotes: new Map(), instrumentMetadata: new Map(), lastUpdated: null, nextRefreshAt: null,
  refreshing: false, dirty: false, settingsSaving: false, appVersion: null, updateStatus: null,
  picker: { items: [], selected: new Map(), filter: "all", query: "", loading: false, replaceRow: null, returnFocus: null, requestId: 0 },
};

const elements = {
  watchlist: document.querySelector("#watchlist"), addSymbolButton: document.querySelector("#addSymbolButton"), sortSymbolsButton: document.querySelector("#sortSymbolsButton"),
  instrumentModal: document.querySelector("#instrumentModal"), instrumentTitle: document.querySelector("#instrumentTitle"),
  instrumentCloseButton: document.querySelector("#instrumentCloseButton"), instrumentSearchInput: document.querySelector("#instrumentSearchInput"),
  instrumentFilters: document.querySelector("#instrumentFilters"), instrumentListTitle: document.querySelector("#instrumentListTitle"),
  instrumentSearchStatus: document.querySelector("#instrumentSearchStatus"), instrumentResults: document.querySelector("#instrumentResults"),
  instrumentSelectionSummary: document.querySelector("#instrumentSelectionSummary"), instrumentConfirmButton: document.querySelector("#instrumentConfirmButton"),
  refreshButton: document.querySelector("#refreshButton"), settingsButton: document.querySelector("#settingsButton"),
  settingsModal: document.querySelector("#settingsModal"), settingsCloseButton: document.querySelector("#settingsCloseButton"),
  saveButton: document.querySelector("#saveButton"), closeButton: document.querySelector("#closeButton"),
  refreshMinutes: document.querySelector("#refreshMinutes"), launchAtLogin: document.querySelector("#launchAtLogin"),
  theme: document.querySelector("#theme"), showTitle: document.querySelector("#showTitle"),
  showExtendedHours: document.querySelector("#showExtendedHours"), displayMode: document.querySelector("#displayMode"),
  transition: document.querySelector("#transition"), motionSpeed: document.querySelector("#motionSpeed"),
  holdSeconds: document.querySelector("#holdSeconds"), scrollDirection: document.querySelector("#scrollDirection"),
  companionDisplay: document.querySelector("#companionDisplay"), previewMarketStates: document.querySelector("#previewMarketStates"), graphMode: document.querySelector("#graphMode"), metricSequence: document.querySelector("#metricSequence"),
  pauseOnHover: document.querySelector("#pauseOnHover"), pulseOnUpdate: document.querySelector("#pulseOnUpdate"), brightness: document.querySelector("#brightness"),
  statusBadge: document.querySelector("#statusBadge"), footerStatus: document.querySelector("#footerStatus"), footerStatusIndicator: document.querySelector("#footerStatusIndicator"),
  lastUpdated: document.querySelector("#lastUpdated"), updateDownload: document.querySelector("#updateDownload"), appVersion: document.querySelector("#appVersion"), repositoryLink: document.querySelector("#repositoryLink"), toast: document.querySelector("#toast"),
};

let toastTimer = null;
let searchTimer = null;
let draggedRow = null;
let dragStartOrder = "";
const settingsControls = [...elements.settingsModal.querySelectorAll("select, .toggle")];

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

function priceText(quote) {
  if (!Number.isFinite(quote?.price)) return "Waiting for quote";
  const prefix = quote.currency === "USD" ? "$" : `${quote.currency || ""} `;
  return `${prefix}${quote.price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: quote.price < 1 ? 4 : 2 })}`;
}

function percentText(quote) {
  if (!Number.isFinite(quote?.changePercent)) return "Quote unavailable";
  return `${quote.changePercent >= 0 ? "+" : ""}${quote.changePercent.toFixed(2)}% today`;
}

function setDirty(dirty = true) {
  state.dirty = dirty;
  elements.saveButton.textContent = dirty ? "Save changes" : "Saved";
  elements.saveButton.disabled = !dirty;
}

function setSettingsBusy(busy) {
  state.settingsSaving = busy;
  settingsControls.forEach((control) => { control.disabled = busy; });
  elements.settingsCloseButton.disabled = busy;
  if (!busy) updateSettingsAvailability();
}

function updateSettingsAvailability() {
  const tape = elements.displayMode.value === "tape";
  elements.transition.disabled = tape; elements.holdSeconds.disabled = tape; elements.scrollDirection.disabled = !tape;
  elements.companionDisplay.disabled = false;
  elements.previewMarketStates.disabled = elements.companionDisplay.value !== "market-status";
  elements.graphMode.disabled = elements.companionDisplay.value !== "price-chart";
}

function openSettings() {
  if (!state.settings) return;
  renderSettings(); elements.settingsModal.hidden = false;
  elements.settingsButton.setAttribute("aria-expanded", "true"); elements.settingsCloseButton.focus();
}

function closeSettings() {
  if (state.settingsSaving) return;
  elements.settingsModal.hidden = true; elements.settingsButton.setAttribute("aria-expanded", "false"); elements.settingsButton.focus();
}

function currentSymbols() { return [...elements.watchlist.children].map((row) => row.dataset.symbol).filter(Boolean); }
function removeIcon() { return `<svg class="trash-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12Zm2-10h8v10H8V9Zm7.5-5-1-1h-5l-1 1H5v2h14V4h-3.5Z"/></svg>`; }
function gripIcon() { return `<svg class="grip-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h.01M16 6h.01M8 12h.01M16 12h.01M8 18h.01M16 18h.01" stroke-width="3.2"/></svg>`; }
function instrumentName(symbol) { return state.quotes.get(symbol)?.shortName || state.instrumentMetadata.get(symbol)?.name || symbol; }

function moveRowWithKeyboard(row, direction) {
  const rows = [...elements.watchlist.children];
  const index = rows.indexOf(row);
  const target = rows[index + direction];
  if (!target) return;
  if (direction < 0) target.before(row);
  else target.after(row);
  renumberRows(); updateAddAvailability(); setDirty();
  row.querySelector(".drag-handle").focus();
}

function finishRowDrag() {
  if (!draggedRow) return;
  const changed = dragStartOrder !== currentSymbols().join("\0");
  draggedRow.classList.remove("dragging");
  draggedRow = null; dragStartOrder = "";
  renumberRows(); updateAddAvailability();
  if (changed) setDirty();
}

function createStockRow(symbol, index) {
  const quote = state.quotes.get(symbol);
  const row = document.createElement("div");
  row.className = "stock-row"; row.dataset.symbol = symbol;
  row.innerHTML = `
    <button class="drag-handle" type="button" draggable="true" title="Drag to reorder ${escapeHtml(symbol)}" aria-label="Move ${escapeHtml(symbol)}, position ${index + 1}"><span class="stock-index">${String(index + 1).padStart(2, "0")}</span>${gripIcon()}</button>
    <div class="symbol-field"><button class="symbol-button" type="button" title="Change ${escapeHtml(symbol)}" aria-label="Change ${escapeHtml(symbol)}"><span>SYMBOL · CLICK TO CHANGE</span><strong>${escapeHtml(symbol)}</strong></button></div>
    <div class="quote-preview"><strong>${quote ? escapeHtml(priceText(quote)) : "Waiting for quote"}</strong><span class="${quote?.changePercent > 0 ? "up" : quote?.changePercent < 0 ? "down" : ""}" title="${escapeHtml(instrumentName(symbol))}">${quote ? escapeHtml(percentText(quote)) : escapeHtml(instrumentName(symbol))}</span></div>
    <button class="remove-button" type="button" title="Remove ${escapeHtml(symbol)}" aria-label="Remove ${escapeHtml(symbol)}">${removeIcon()}</button>`;
  row.querySelector(".symbol-button").addEventListener("click", (event) => openInstrumentPicker(row, event.currentTarget));
  const handle = row.querySelector(".drag-handle");
  handle.addEventListener("dragstart", (event) => {
    draggedRow = row; dragStartOrder = currentSymbols().join("\0"); row.classList.add("dragging");
    event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", symbol);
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
    row.remove(); renumberRows(); updateAddAvailability(); setDirty();
  });
  return row;
}

function renumberRows() {
  [...elements.watchlist.children].forEach((row, index) => {
    row.querySelector(".stock-index").textContent = String(index + 1).padStart(2, "0");
    row.querySelector(".drag-handle").setAttribute("aria-label", `Move ${row.dataset.symbol}, position ${index + 1}`);
  });
}
function updateAddAvailability() {
  const symbols = currentSymbols();
  elements.addSymbolButton.disabled = symbols.length >= 10;
  const sorted = [...symbols].sort((left, right) => left.localeCompare(right, "en", { sensitivity: "base", numeric: true }));
  elements.sortSymbolsButton.disabled = symbols.length < 2 || symbols.every((symbol, index) => symbol === sorted[index]);
}
function renderWatchlist() {
  const symbols = state.settings?.symbols || [];
  elements.watchlist.replaceChildren(...symbols.map(createStockRow)); updateAddAvailability();
}

function pickerCapacity() { return state.picker.replaceRow ? 1 : Math.max(0, 10 - currentSymbols().length); }
function resultAlreadyTracked(symbol) { const replaced = state.picker.replaceRow?.dataset.symbol; return currentSymbols().includes(symbol) && symbol !== replaced; }
function filteredPickerItems() {
  const query = state.picker.query.trim().toLocaleLowerCase("en-US");
  return state.picker.items.filter((item) => (state.picker.filter === "all" || item.type === state.picker.filter)
    && (!query || item.symbol.toLocaleLowerCase("en-US").includes(query) || item.name.toLocaleLowerCase("en-US").includes(query)));
}

function renderPickerSelection() {
  const count = state.picker.selected.size; const capacity = pickerCapacity();
  elements.instrumentConfirmButton.disabled = count === 0;
  elements.instrumentConfirmButton.textContent = state.picker.replaceRow ? "Replace symbol" : `Add selected${count ? ` (${count})` : ""}`;
  elements.instrumentSelectionSummary.textContent = state.picker.replaceRow
    ? count ? "Ready to replace this instrument" : "Select a replacement instrument"
    : count ? `${count} selected · ${capacity - count} slot${capacity - count === 1 ? "" : "s"} left` : `${capacity} slot${capacity === 1 ? "" : "s"} available`;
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
      const market = [item.exchange, item.currency].filter(Boolean).join(" · ") || "Yahoo Finance";
      return `<button class="instrument-result${selected ? " selected" : ""}" type="button" role="option" data-symbol="${escapeHtml(item.symbol)}" aria-selected="${selected}" ${tracked ? "disabled" : ""}>
        <span class="instrument-result-symbol"><strong>${escapeHtml(item.symbol)}</strong><span>${tracked ? "Already tracked" : escapeHtml(market)}</span></span>
        <span class="instrument-result-name"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.typeLabel)}</span></span>
        <span class="instrument-type-badge">${escapeHtml(item.typeLabel)}</span><span class="instrument-result-check" aria-hidden="true">✓</span></button>`;
    }).join("");
    elements.instrumentResults.querySelectorAll(".instrument-result:not(:disabled)").forEach((button) => button.addEventListener("click", () => togglePickerSelection(button.dataset.symbol)));
  }
  renderPickerSelection();
}

function togglePickerSelection(symbol) {
  if (state.picker.selected.has(symbol)) state.picker.selected.delete(symbol);
  else {
    const item = state.picker.items.find((candidate) => candidate.symbol === symbol); if (!item) return;
    if (state.picker.replaceRow) state.picker.selected.clear();
    if (state.picker.selected.size >= pickerCapacity()) return showToast("The watchlist can contain up to 10 instruments.", "error");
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
  if (!replaceRow && currentSymbols().length >= 10) return;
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
  const selected = [...state.picker.selected.values()]; if (!selected.length) return;
  selected.forEach((item) => state.instrumentMetadata.set(item.symbol, item));
  if (state.picker.replaceRow) {
    const row = state.picker.replaceRow; const index = [...elements.watchlist.children].indexOf(row); const replacement = createStockRow(selected[0].symbol, index);
    row.replaceWith(replacement); state.picker.returnFocus = replacement.querySelector(".symbol-button");
  } else {
    const start = elements.watchlist.children.length;
    selected.slice(0, pickerCapacity()).forEach((item, offset) => elements.watchlist.append(createStockRow(item.symbol, start + offset)));
  }
  renumberRows(); updateAddAvailability(); setDirty(); closeInstrumentPicker();
}

function renderSettings() {
  elements.refreshMinutes.value = String(state.settings.refreshMinutes); elements.theme.value = state.settings.theme;
  for (const [control, enabled] of [[elements.launchAtLogin, state.settings.launchAtLogin], [elements.showTitle, state.settings.showTitle], [elements.showExtendedHours, state.settings.showExtendedHours], [elements.previewMarketStates, state.settings.previewMarketStates], [elements.pauseOnHover, state.settings.pauseOnHover], [elements.pulseOnUpdate, state.settings.pulseOnUpdate]]) {
    control.classList.toggle("on", enabled); control.setAttribute("aria-checked", String(enabled));
  }
  elements.displayMode.value = state.settings.displayMode; elements.transition.value = state.settings.transition; elements.motionSpeed.value = state.settings.motionSpeed;
  elements.holdSeconds.value = String(state.settings.holdSeconds); elements.scrollDirection.value = state.settings.scrollDirection; elements.companionDisplay.value = state.settings.companionDisplay; elements.graphMode.value = state.settings.graphMode;
  elements.metricSequence.value = state.settings.metricSequence; elements.brightness.value = state.settings.brightness;
  updateSettingsAvailability(); applyTheme(state.settings.theme);
}

function settingsPayload(symbols) {
  return { symbols, rotationSeconds: 5, refreshMinutes: Number(elements.refreshMinutes.value), launchAtLogin: elements.launchAtLogin.classList.contains("on"),
    theme: elements.theme.value, showTitle: elements.showTitle.classList.contains("on"), showExtendedHours: elements.showExtendedHours.classList.contains("on"),
    showPercentage: elements.metricSequence.value !== "price", displayMode: elements.displayMode.value, transition: elements.transition.value,
    motionSpeed: elements.motionSpeed.value, holdSeconds: Number(elements.holdSeconds.value), scrollDirection: elements.scrollDirection.value,
    companionDisplay: elements.companionDisplay.value, previewMarketStates: elements.previewMarketStates.classList.contains("on"), graphMode: elements.graphMode.value, metricSequence: elements.metricSequence.value,
    pauseOnHover: elements.pauseOnHover.classList.contains("on"), pulseOnUpdate: elements.pulseOnUpdate.classList.contains("on"), brightness: elements.brightness.value };
}

async function saveModalSettings() {
  if (state.settingsSaving) return; setSettingsBusy(true);
  try { applySnapshot(await window.winTicker.saveSettings(settingsPayload([...state.settings.symbols])), true); }
  catch (error) { renderSettings(); showToast(error.message || String(error), "error"); }
  finally { setSettingsBusy(false); }
}

function renderStatus(errors = 0) {
  const badge = elements.statusBadge; const label = badge.querySelector("strong");
  elements.refreshButton.classList.toggle("spinning", state.refreshing); elements.refreshButton.disabled = state.refreshing; badge.classList.remove("live", "error");
  if (state.refreshing) label.textContent = "Updating";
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

function renderRefreshTiming() {
  if (state.updateStatus) {
    renderFooterMessage(state.updateStatus.kind, state.updateStatus.message, state.updateStatus.releaseUrl);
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
    renderFooterMessage("idle", `Market data from Yahoo Finance · ${updated}`);
    return;
  }
  const totalSeconds = Math.max(0, Math.ceil((target - Date.now()) / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  renderFooterMessage("idle", `Market data from Yahoo Finance · ${updated} · Next refresh in ${minutes}:${seconds}`);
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
  state.settings = snapshot.settings; state.quotes = new Map(snapshot.quotes.filter((quote) => Number.isFinite(quote.price)).map((quote) => [quote.symbol, quote]));
  state.lastUpdated = snapshot.lastUpdated; state.nextRefreshAt = snapshot.nextRefreshAt; state.refreshing = snapshot.refreshing;
  if (!preserveForm || !state.dirty) { renderWatchlist(); renderSettings(); }
  else [...elements.watchlist.children].forEach((row) => {
    const quote = state.quotes.get(row.dataset.symbol); const preview = row.querySelector(".quote-preview");
    preview.querySelector("strong").textContent = quote ? priceText(quote) : "Waiting for quote";
    const detail = preview.querySelector("span"); detail.textContent = quote ? percentText(quote) : instrumentName(row.dataset.symbol);
    detail.className = quote?.changePercent > 0 ? "up" : quote?.changePercent < 0 ? "down" : "";
  });
  renderStatus(snapshot.quotes.filter((quote) => quote.error).length);
}

elements.addSymbolButton.addEventListener("click", (event) => openInstrumentPicker(null, event.currentTarget));
elements.sortSymbolsButton.addEventListener("click", () => {
  const rows = [...elements.watchlist.children].sort((left, right) => left.dataset.symbol.localeCompare(right.dataset.symbol, "en", { sensitivity: "base", numeric: true }));
  elements.watchlist.replaceChildren(...rows); renumberRows(); updateAddAvailability(); setDirty();
});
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

elements.settingsButton.addEventListener("click", openSettings); elements.settingsCloseButton.addEventListener("click", closeSettings);
elements.settingsModal.addEventListener("mousedown", (event) => { if (event.target === elements.settingsModal) closeSettings(); });
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (!elements.instrumentModal.hidden) closeInstrumentPicker();
    else if (!elements.settingsModal.hidden) closeSettings();
  }
});

[elements.refreshMinutes, elements.transition, elements.motionSpeed, elements.holdSeconds, elements.scrollDirection, elements.graphMode, elements.metricSequence, elements.brightness]
  .forEach((control) => control.addEventListener("change", saveModalSettings));
elements.companionDisplay.addEventListener("change", () => { updateSettingsAvailability(); void saveModalSettings(); });
elements.displayMode.addEventListener("change", () => { updateSettingsAvailability(); void saveModalSettings(); });
elements.theme.addEventListener("change", () => { applyTheme(elements.theme.value); void saveModalSettings(); });
function bindSavedToggle(control) { control.addEventListener("click", () => { const enabled = !control.classList.contains("on"); control.classList.toggle("on", enabled); control.setAttribute("aria-checked", String(enabled)); void saveModalSettings(); }); }
[elements.launchAtLogin, elements.showTitle, elements.showExtendedHours, elements.previewMarketStates, elements.pauseOnHover, elements.pulseOnUpdate].forEach(bindSavedToggle);

elements.refreshButton.addEventListener("click", async () => {
  state.refreshing = true; renderStatus();
  try { applySnapshot(await window.winTicker.refreshQuotes(), true); }
  catch (error) { state.refreshing = false; renderStatus(1); showToast(error.message || String(error), "error"); }
});

elements.saveButton.addEventListener("click", async () => {
  const symbols = currentSymbols();
  if (!symbols.length) return showToast("Add at least one valid instrument.", "error");
  if (new Set(symbols).size !== symbols.length) return showToast("Each instrument must be unique.", "error");
  elements.saveButton.disabled = true; elements.saveButton.textContent = "Saving…";
  try { const snapshot = await window.winTicker.saveSettings(settingsPayload(symbols)); state.dirty = false; applySnapshot(snapshot); setDirty(false); showToast("Settings saved. The tray rotation is active."); }
  catch (error) { elements.saveButton.disabled = false; elements.saveButton.textContent = "Save changes"; showToast(error.message || String(error), "error"); }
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
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (elements.theme.value === "system") applyTheme("system"); });
window.winTicker.onQuotesUpdated((snapshot) => applySnapshot(snapshot, true));
window.winTicker.onStatusUpdated((status) => { state.refreshing = status.refreshing; state.lastUpdated = status.lastUpdated; state.nextRefreshAt = status.nextRefreshAt; renderStatus(status.errors || 0); });
window.winTicker.bootstrap().then((snapshot) => { applySnapshot(snapshot); setDirty(false); }).catch((error) => showToast(error.message || String(error), "error"));
window.winTicker.getAppVersion().then((version) => {
  state.appVersion = version;
  elements.appVersion.textContent = `v${version}`;
  elements.appVersion.title = `Check for updates (installed version ${version})`;
  elements.appVersion.disabled = false;
}).catch(() => { elements.appVersion.title = "Application version unavailable"; });
setInterval(renderRefreshTiming, 1000);
