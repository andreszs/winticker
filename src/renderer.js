const state = {
  settings: null,
  quotes: new Map(),
  lastUpdated: null,
  refreshing: false,
  dirty: false,
  settingsSaving: false,
};

const elements = {
  watchlist: document.querySelector("#watchlist"),
  addSymbolButton: document.querySelector("#addSymbolButton"),
  refreshButton: document.querySelector("#refreshButton"),
  settingsButton: document.querySelector("#settingsButton"),
  settingsModal: document.querySelector("#settingsModal"),
  settingsCloseButton: document.querySelector("#settingsCloseButton"),
  saveButton: document.querySelector("#saveButton"),
  closeButton: document.querySelector("#closeButton"),
  refreshMinutes: document.querySelector("#refreshMinutes"),
  launchAtLogin: document.querySelector("#launchAtLogin"),
  theme: document.querySelector("#theme"),
  showTitle: document.querySelector("#showTitle"),
  showExtendedHours: document.querySelector("#showExtendedHours"),
  matrixFont: document.querySelector("#matrixFont"),
  displayMode: document.querySelector("#displayMode"),
  transition: document.querySelector("#transition"),
  motionSpeed: document.querySelector("#motionSpeed"),
  holdSeconds: document.querySelector("#holdSeconds"),
  scrollDirection: document.querySelector("#scrollDirection"),
  transitionScope: document.querySelector("#transitionScope"),
  graphMode: document.querySelector("#graphMode"),
  metricSequence: document.querySelector("#metricSequence"),
  separator: document.querySelector("#separator"),
  pauseOnHover: document.querySelector("#pauseOnHover"),
  pulseOnUpdate: document.querySelector("#pulseOnUpdate"),
  brightness: document.querySelector("#brightness"),
  statusBadge: document.querySelector("#statusBadge"),
  lastUpdated: document.querySelector("#lastUpdated"),
  toast: document.querySelector("#toast"),
};

let toastTimer = null;

const settingsControls = [...elements.settingsModal.querySelectorAll("select, .toggle")];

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
  elements.transition.disabled = tape;
  elements.holdSeconds.disabled = tape;
  elements.transitionScope.disabled = tape;
  elements.scrollDirection.disabled = !tape;
  elements.separator.disabled = !tape;
  elements.graphMode.disabled = tape;
}

function openSettings() {
  if (!state.settings) return;
  renderSettings();
  elements.settingsModal.hidden = false;
  elements.settingsButton.setAttribute("aria-expanded", "true");
  elements.settingsCloseButton.focus();
}

function closeSettings() {
  if (state.settingsSaving) return;
  elements.settingsModal.hidden = true;
  elements.settingsButton.setAttribute("aria-expanded", "false");
  elements.settingsButton.focus();
}

function currentSymbols() {
  return [...elements.watchlist.querySelectorAll(".symbol-input")]
    .map((input) => input.value.trim().toUpperCase())
    .filter(Boolean);
}

function removeIcon() {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M8 7l1 13h6l1-13M10 11v5M14 11v5"/></svg>`;
}

function createStockRow(symbol, index) {
  const quote = state.quotes.get(symbol);
  const row = document.createElement("div");
  row.className = "stock-row";
  row.innerHTML = `
    <div class="stock-index">${String(index + 1).padStart(2, "0")}</div>
    <div class="symbol-field">
      <label for="symbol-${index}">SYMBOL</label>
      <input class="symbol-input" id="symbol-${index}" maxlength="15" spellcheck="false" value="${symbol}" aria-label="Stock symbol ${index + 1}" />
    </div>
    <div class="quote-preview">
      <strong>${quote ? priceText(quote) : "Waiting for quote"}</strong>
      <span class="${quote?.changePercent > 0 ? "up" : quote?.changePercent < 0 ? "down" : ""}">${quote ? percentText(quote) : "Updates after saving"}</span>
    </div>
    <button class="remove-button" type="button" title="Remove ${symbol}" aria-label="Remove ${symbol}">${removeIcon()}</button>`;
  const input = row.querySelector(".symbol-input");
  input.addEventListener("input", () => {
    input.value = input.value.toUpperCase().replace(/[^A-Z0-9.^=-]/g, "");
    setDirty();
  });
  row.querySelector(".remove-button").addEventListener("click", () => {
    if (elements.watchlist.children.length <= 1) {
      showToast("TickerPin needs at least one symbol.", "error");
      return;
    }
    row.remove();
    renumberRows();
    setDirty();
  });
  return row;
}

function renumberRows() {
  [...elements.watchlist.children].forEach((row, index) => {
    row.querySelector(".stock-index").textContent = String(index + 1).padStart(2, "0");
    row.querySelector("label").setAttribute("for", `symbol-${index}`);
    row.querySelector(".symbol-input").id = `symbol-${index}`;
  });
}

function renderWatchlist() {
  const focused = document.activeElement?.classList.contains("symbol-input") ? document.activeElement.id : null;
  const symbols = state.settings?.symbols || [];
  elements.watchlist.replaceChildren(...symbols.map(createStockRow));
  if (focused) document.querySelector(`#${focused}`)?.focus();
  elements.addSymbolButton.disabled = symbols.length >= 10;
}

function renderSettings() {
  elements.refreshMinutes.value = String(state.settings.refreshMinutes);
  elements.theme.value = state.settings.theme;
  elements.launchAtLogin.classList.toggle("on", state.settings.launchAtLogin);
  elements.launchAtLogin.setAttribute("aria-checked", String(state.settings.launchAtLogin));
  elements.showTitle.classList.toggle("on", state.settings.showTitle);
  elements.showTitle.setAttribute("aria-checked", String(state.settings.showTitle));
  elements.showExtendedHours.classList.toggle("on", state.settings.showExtendedHours);
  elements.showExtendedHours.setAttribute("aria-checked", String(state.settings.showExtendedHours));
  elements.matrixFont.value = state.settings.matrixFont;
  elements.displayMode.value = state.settings.displayMode;
  elements.transition.value = state.settings.transition;
  elements.motionSpeed.value = state.settings.motionSpeed;
  elements.holdSeconds.value = String(state.settings.holdSeconds);
  elements.scrollDirection.value = state.settings.scrollDirection;
  elements.transitionScope.value = state.settings.transitionScope;
  elements.graphMode.value = state.settings.graphMode;
  elements.metricSequence.value = state.settings.metricSequence;
  elements.separator.value = state.settings.separator;
  elements.pauseOnHover.classList.toggle("on", state.settings.pauseOnHover);
  elements.pauseOnHover.setAttribute("aria-checked", String(state.settings.pauseOnHover));
  elements.pulseOnUpdate.classList.toggle("on", state.settings.pulseOnUpdate);
  elements.pulseOnUpdate.setAttribute("aria-checked", String(state.settings.pulseOnUpdate));
  elements.brightness.value = state.settings.brightness;
  updateSettingsAvailability();
  applyTheme(state.settings.theme);
}

function settingsPayload(symbols) {
  return {
    symbols,
    rotationSeconds: 5,
    refreshMinutes: Number(elements.refreshMinutes.value),
    launchAtLogin: elements.launchAtLogin.classList.contains("on"),
    theme: elements.theme.value,
    showTitle: elements.showTitle.classList.contains("on"),
    showExtendedHours: elements.showExtendedHours.classList.contains("on"),
    matrixFont: elements.matrixFont.value,
    showPercentage: elements.metricSequence.value !== "price",
    displayMode: elements.displayMode.value,
    transition: elements.transition.value,
    motionSpeed: elements.motionSpeed.value,
    holdSeconds: Number(elements.holdSeconds.value),
    scrollDirection: elements.scrollDirection.value,
    transitionScope: elements.transitionScope.value,
    graphMode: elements.graphMode.value,
    metricSequence: elements.metricSequence.value,
    separator: elements.separator.value,
    pauseOnHover: elements.pauseOnHover.classList.contains("on"),
    pulseOnUpdate: elements.pulseOnUpdate.classList.contains("on"),
    brightness: elements.brightness.value,
  };
}

async function saveModalSettings() {
  if (state.settingsSaving) return;
  setSettingsBusy(true);
  try {
    const snapshot = await window.tickerPin.saveSettings(settingsPayload([...state.settings.symbols]));
    applySnapshot(snapshot, true);
  } catch (error) {
    renderSettings();
    showToast(error.message || String(error), "error");
  } finally {
    setSettingsBusy(false);
  }
}

function renderStatus(errors = 0) {
  const badge = elements.statusBadge;
  const label = badge.querySelector("strong");
  elements.refreshButton.classList.toggle("spinning", state.refreshing);
  elements.refreshButton.disabled = state.refreshing;
  badge.classList.remove("live", "error");
  if (state.refreshing) {
    label.textContent = "Updating";
  } else if (errors > 0 && state.quotes.size === 0) {
    badge.classList.add("error");
    label.textContent = "Offline";
  } else {
    badge.classList.add("live");
    label.textContent = errors > 0 ? "Partially live" : "Live";
  }
  elements.lastUpdated.textContent = state.lastUpdated
    ? `Updated ${new Date(state.lastUpdated).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
    : "Waiting for first update";
}

function applySnapshot(snapshot, preserveForm = false) {
  state.settings = snapshot.settings;
  state.quotes = new Map(snapshot.quotes.filter((quote) => Number.isFinite(quote.price)).map((quote) => [quote.symbol, quote]));
  state.lastUpdated = snapshot.lastUpdated;
  state.refreshing = snapshot.refreshing;
  if (!preserveForm || !state.dirty) {
    renderWatchlist();
    renderSettings();
  } else {
    const symbols = currentSymbols();
    [...elements.watchlist.children].forEach((row, index) => {
      const quote = state.quotes.get(symbols[index]);
      const preview = row.querySelector(".quote-preview");
      preview.querySelector("strong").textContent = quote ? priceText(quote) : "Waiting for quote";
      const detail = preview.querySelector("span");
      detail.textContent = quote ? percentText(quote) : "Updates after saving";
      detail.className = quote?.changePercent > 0 ? "up" : quote?.changePercent < 0 ? "down" : "";
    });
  }
  renderStatus(snapshot.quotes.filter((quote) => quote.error).length);
}

elements.addSymbolButton.addEventListener("click", () => {
  const symbols = currentSymbols();
  if (symbols.length >= 10) return;
  elements.watchlist.append(createStockRow("", symbols.length));
  elements.watchlist.lastElementChild.querySelector("input").focus();
  elements.addSymbolButton.disabled = elements.watchlist.children.length >= 10;
  setDirty();
});

elements.settingsButton.addEventListener("click", openSettings);
elements.settingsCloseButton.addEventListener("click", closeSettings);
elements.settingsModal.addEventListener("mousedown", (event) => {
  if (event.target === elements.settingsModal) closeSettings();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !elements.settingsModal.hidden) closeSettings();
});

[
  elements.refreshMinutes,
  elements.transition,
  elements.motionSpeed,
  elements.holdSeconds,
  elements.scrollDirection,
  elements.transitionScope,
  elements.graphMode,
  elements.metricSequence,
  elements.separator,
  elements.matrixFont,
  elements.brightness,
].forEach((control) => control.addEventListener("change", saveModalSettings));
elements.displayMode.addEventListener("change", () => {
  updateSettingsAvailability();
  void saveModalSettings();
});
elements.theme.addEventListener("change", () => {
  applyTheme(elements.theme.value);
  void saveModalSettings();
});

function bindSavedToggle(control) {
  control.addEventListener("click", () => {
    const enabled = !control.classList.contains("on");
    control.classList.toggle("on", enabled);
    control.setAttribute("aria-checked", String(enabled));
    void saveModalSettings();
  });
}

[elements.launchAtLogin, elements.showTitle, elements.showExtendedHours, elements.pauseOnHover, elements.pulseOnUpdate]
  .forEach(bindSavedToggle);

elements.refreshButton.addEventListener("click", async () => {
  state.refreshing = true;
  renderStatus();
  try {
    applySnapshot(await window.tickerPin.refreshQuotes(), true);
  } catch (error) {
    state.refreshing = false;
    renderStatus(1);
    showToast(error.message || String(error), "error");
  }
});

elements.saveButton.addEventListener("click", async () => {
  const symbols = currentSymbols();
  if (!symbols.length) return showToast("Add at least one valid stock symbol.", "error");
  if (new Set(symbols).size !== symbols.length) return showToast("Each stock symbol must be unique.", "error");
  elements.saveButton.disabled = true;
  elements.saveButton.textContent = "Saving…";
  try {
    const snapshot = await window.tickerPin.saveSettings(settingsPayload(symbols));
    state.dirty = false;
    applySnapshot(snapshot);
    setDirty(false);
    showToast("Settings saved. The tray rotation is active.");
  } catch (error) {
    elements.saveButton.disabled = false;
    elements.saveButton.textContent = "Save changes";
    showToast(error.message || String(error), "error");
  }
});

elements.closeButton.addEventListener("click", () => window.tickerPin.hideWindow());

window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (elements.theme.value === "system") applyTheme("system");
});

window.tickerPin.onQuotesUpdated((snapshot) => applySnapshot(snapshot, true));
window.tickerPin.onStatusUpdated((status) => {
  state.refreshing = status.refreshing;
  state.lastUpdated = status.lastUpdated;
  renderStatus(status.errors || 0);
});

window.tickerPin.bootstrap().then((snapshot) => {
  applySnapshot(snapshot);
  setDirty(false);
}).catch((error) => showToast(error.message || String(error), "error"));
