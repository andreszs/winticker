const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { randomInt, randomUUID } = require("node:crypto");
const { spawn, spawnSync } = require("node:child_process");
const sharp = require("sharp");
const {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeImage,
  nativeTheme,
  Notification,
  safeStorage,
  shell,
  Tray,
} = require("electron");
const { fetchQuotes } = require("../lib/quote-service.cjs");
const {
  ALPACA_STREAM_ENDPOINT,
  applyAlpacaStreamEvent,
  fetchAlpacaMarketClock,
  fetchAlpacaSnapshots,
  verifyAlpacaCredentials,
} = require("../lib/alpaca-service.cjs");
const {
  FINNHUB_STREAM_ENDPOINT,
  applyFinnhubTrade,
  fetchFinnhubMarketStatus,
  fetchFinnhubQuotes,
  verifyFinnhubApiKey,
} = require("../lib/finnhub-service.cjs");
const {
  fetchInstrumentDetails,
  inferInstrumentMetadata,
  searchYahooInstruments,
} = require("../lib/instrument-search.cjs");
const { nextMarketRefreshAt } = require("../lib/market-schedule.cjs");
const { metricGroups } = require("../lib/metric-sequence.cjs");
const { classifyProviderFailure } = require("../lib/provider-errors.cjs");
const { buildGridBackground, buildTapeStrip, renderAnimatedDeskBandSvg } = require("../lib/winticker-renderer.cjs");
const { DEFAULT_SETTINGS, normalizeSettings } = require("../lib/settings.cjs");
const {
  consumeTransitionPreviewTick,
  requestTransitionPreview,
  settleTransitionPreview,
} = require("../lib/transition-preview.cjs");
const { hideToTray, showFromTray } = require("../lib/window-behavior.cjs");
const { buildLoginItemSettings, shouldStartHidden } = require("../lib/startup.cjs");
const { appIconDataUrl } = require("../lib/app-icon.cjs");
const {
  ALERT_ID_PATTERN,
  alertCurrentValue,
  alertDescription,
  conditionMet,
  evaluateAlerts,
  normalizeAlert,
  normalizeAlerts,
  updateAlertStatus,
} = require("../lib/price-alerts.cjs");
const { checkForUpdates } = require("./update-service.cjs");
const { nextCadenceAt, retryDelayMs } = require("../lib/retry-policy.cjs");
const { editContextMenuTemplate } = require("../lib/edit-context-menu.cjs");
const { failedMarketStatus } = require("../lib/provider-market-status.cjs");

const generatedWindowsIconPath = path.resolve(__dirname, "..", "native", "bin", "WinTicker.ico");
const appBarExecutablePath = path.resolve(__dirname, "..", "native", "bin", "WinTickerAppBar.exe");
const WINDOWS_APP_ID = "net.argim.winticker";
const WINDOWS_TOAST_ACTIVATOR = "7D1A4D58-9176-4E64-AD30-2F0A5A8E8146";

app.setName("WinTicker");
if (process.platform === "win32") app.setAppUserModelId(WINDOWS_APP_ID);
const startHidden = shouldStartHidden(process.argv);

const hasLock = app.requestSingleInstanceLock();
if (!hasLock) app.quit();

let mainWindow = null;
let tray = null;
let settings = { ...DEFAULT_SETTINGS, symbols: [...DEFAULT_SETTINGS.symbols] };
let quotes = new Map();
let quoteErrors = new Map();
let alerts = [];
const activeNotifications = new Map();
let nextQuoteRefreshAt = new Map();
const quoteFailureCounts = new Map();
let currentIndex = 0;
let animationTimer = null;
let refreshTimer = null;
let marketStatusTimer = null;
let nextAutomaticRefreshAt = null;
const automaticRefreshStartedAt = Date.now();
const automaticRefreshJitterMs = randomInt(0, 60_000);
let refreshing = false;
let quitting = false;
let lastUpdated = null;
let alpacaSocket = null;
let alpacaReconnectTimer = null;
let alpacaPublishTimer = null;
let alpacaStreamState = "disconnected";
let cachedAlpacaCredentials = null;
let finnhubSocket = null;
let finnhubReconnectTimer = null;
let finnhubPublishTimer = null;
let finnhubStreamState = "disconnected";
let cachedFinnhubApiKey = null;
let appBarProcess = null;
const providerMarketStatusCache = new Map();
const providerMarketStatusPromises = new Map();
let pendingFrame = null;
let frameWorkerRunning = false;
let tapeRenderSignature = null;
let animation = {
  itemIndex: 0,
  nextItemIndex: 1,
  holdRemainingMs: 0,
  transitionStep: 0,
  transitionSteps: 1,
  inTransition: false,
  tapeOffsetCells: 0,
  pulseUntil: 0,
  activeTransition: "vertical",
  previewPending: false,
  previewTransition: null,
  previewDelayMs: 0,
};

const MOTION_INTERVALS = Object.freeze({ slow: 160, classic: 100, fast: 60 });
const NATIVE_TAPE_SYNC_MS = 200;
const TRANSITION_STEPS = Object.freeze({ instant: 1, vertical: 10, wipe: 12, dissolve: 7 });

function settingsPath() {
  return path.join(app.getPath("userData"), "settings.json");
}

function legacySettingsPath() {
  return path.join(path.dirname(app.getPath("userData")), "ticker-pin", "settings.json");
}

function alertsPath() {
  return path.join(app.getPath("userData"), "alerts.json");
}

function credentialsPath() {
  return path.join(app.getPath("userData"), "credentials.json");
}

async function encryptCredential(value) {
  if (!await safeStorage.isAsyncEncryptionAvailable()) throw new Error("Windows credential encryption is not available.");
  return (await safeStorage.encryptStringAsync(String(value))).toString("base64");
}

async function decryptCredential(value) {
  if (!value || !await safeStorage.isAsyncEncryptionAvailable()) return null;
  try {
    return (await safeStorage.decryptStringAsync(Buffer.from(String(value), "base64"))).result;
  } catch {
    return null;
  }
}

function loadProviderCredentials(provider = settings.dataProvider) {
  if (provider === "alpaca") return cachedAlpacaCredentials;
  if (provider === "finnhub") return cachedFinnhubApiKey ? { apiKey: cachedFinnhubApiKey } : null;
  return null;
}

function readCredentialStore() {
  try {
    return JSON.parse(fs.readFileSync(credentialsPath(), "utf8"));
  } catch {
    return { version: 1 };
  }
}

function writeCredentialStore(payload) {
  const hasCredentials = Boolean(payload?.alpaca || payload?.finnhub);
  if (!hasCredentials) {
    try { fs.unlinkSync(credentialsPath()); } catch (error) { if (error?.code !== "ENOENT") throw error; }
    return;
  }
  fs.mkdirSync(path.dirname(credentialsPath()), { recursive: true });
  writeFrameFile(credentialsPath(), Buffer.from(`${JSON.stringify({ ...payload, version: 1 }, null, 2)}\n`, "utf8"));
}

async function restoreProviderCredentials() {
  try {
    const stored = readCredentialStore();
    const [keyId, secretKey, finnhubApiKey] = await Promise.all([
      decryptCredential(stored?.alpaca?.keyId),
      decryptCredential(stored?.alpaca?.secretKey),
      decryptCredential(stored?.finnhub?.apiKey),
    ]);
    cachedAlpacaCredentials = keyId && secretKey ? { keyId, secretKey } : null;
    cachedFinnhubApiKey = finnhubApiKey || null;
  } catch {
    cachedAlpacaCredentials = null;
    cachedFinnhubApiKey = null;
  }
}

function providerCredentialSummary() {
  const alpaca = loadProviderCredentials("alpaca");
  return {
    alpaca: {
      configured: Boolean(alpaca),
      keyHint: alpaca ? `${alpaca.keyId.slice(0, 4)}…${alpaca.keyId.slice(-4)}` : null,
      streamState: alpacaStreamState,
    },
    finnhub: {
      configured: Boolean(cachedFinnhubApiKey),
      keyHint: cachedFinnhubApiKey ? `${cachedFinnhubApiKey.slice(0, 4)}…${cachedFinnhubApiKey.slice(-4)}` : null,
      streamState: finnhubStreamState,
    },
  };
}

async function persistAlpacaCredentials(credentials) {
  const [keyId, secretKey] = await Promise.all([
    encryptCredential(credentials.keyId),
    encryptCredential(credentials.secretKey),
  ]);
  const payload = readCredentialStore();
  payload.alpaca = { keyId, secretKey };
  writeCredentialStore(payload);
  cachedAlpacaCredentials = { ...credentials };
}

function clearAlpacaCredentials() {
  cachedAlpacaCredentials = null;
  const payload = readCredentialStore();
  delete payload.alpaca;
  writeCredentialStore(payload);
}

async function persistFinnhubApiKey(apiKey) {
  const payload = readCredentialStore();
  payload.finnhub = { apiKey: await encryptCredential(apiKey) };
  writeCredentialStore(payload);
  cachedFinnhubApiKey = apiKey;
}

function clearFinnhubApiKey() {
  cachedFinnhubApiKey = null;
  const payload = readCredentialStore();
  delete payload.finnhub;
  writeCredentialStore(payload);
}

function loadSettings() {
  try {
    const storedSettings = JSON.parse(fs.readFileSync(settingsPath(), "utf8"));
    settings = normalizeSettings(storedSettings);
    if (["separator", "brightness", "companionDisplay", "previewMarketStates", "graphMode"].some((key) => Object.hasOwn(storedSettings, key))) persistSettings();
  } catch {
    try {
      settings = normalizeSettings(JSON.parse(fs.readFileSync(legacySettingsPath(), "utf8")));
      persistSettings();
    } catch {
      settings = normalizeSettings(DEFAULT_SETTINGS);
    }
  }
  if (requiresAppBar() && !settings.useAppBar) {
    settings = normalizeSettings({ ...settings, useAppBar: true });
    persistSettings();
  }
}

function windowsBuildNumber() {
  if (process.platform !== "win32") return 0;
  const build = Number(String(os.release()).split(".")[2]);
  return Number.isFinite(build) ? build : 0;
}

function requiresAppBar() {
  return process.platform === "win32" && windowsBuildNumber() >= 22000;
}

function appBarPlatform() {
  return {
    supported: process.platform === "win32",
    required: requiresAppBar(),
    windowsBuild: windowsBuildNumber(),
  };
}

function stopAppBar() {
  if (process.platform !== "win32" || !fs.existsSync(appBarExecutablePath)) return;
  try {
    spawnSync(appBarExecutablePath, ["--stop"], { windowsHide: true, timeout: 4000, stdio: "ignore" });
  } catch (error) {
    console.error("Could not stop the WinTicker AppBar:", error);
  }
  appBarProcess = null;
}

function syncAppBarMode() {
  if (process.platform !== "win32") return;
  if (!settings.useAppBar) {
    stopAppBar();
    return;
  }
  if (!fs.existsSync(appBarExecutablePath)) {
    console.error(`WinTicker AppBar host is missing: ${appBarExecutablePath}`);
    return;
  }
  if (appBarProcess && appBarProcess.exitCode === null && !appBarProcess.killed) return;
  try {
    appBarProcess = spawn(appBarExecutablePath, [`--parent-pid=${process.pid}`], {
      detached: true,
      windowsHide: true,
      stdio: "ignore",
    });
    appBarProcess.once("exit", () => { appBarProcess = null; });
    appBarProcess.unref();
  } catch (error) {
    appBarProcess = null;
    console.error("Could not start the WinTicker AppBar:", error);
  }
}

function persistSettings() {
  fs.mkdirSync(path.dirname(settingsPath()), { recursive: true });
  fs.writeFileSync(settingsPath(), `${JSON.stringify(settings, null, 2)}\n`, "utf8");
}

function ensureInstrumentMetadata() {
  const existing = new Map((settings.instruments || []).map((item) => [item.symbol, item]));
  const instruments = settings.symbols.map((symbol) => existing.get(symbol) || inferInstrumentMetadata(symbol));
  if (instruments.length !== existing.size) {
    settings = normalizeSettings({ ...settings, instruments });
    persistSettings();
  }
}

async function hydrateInstrumentMetadata() {
  if (settings.updatesPaused) return;
  const current = new Map((settings.instruments || []).map((item) => [item.symbol, item]));
  const visible = new Set(visibleSymbols());
  const unresolved = settings.symbols.filter((symbol) => {
    if (!visible.has(symbol)) return false;
    const item = current.get(symbol);
    return !item || !item.name || item.name === symbol;
  });
  if (!unresolved.length) return;

  let changed = false;
  for (const symbol of unresolved) {
    if (settings.updatesPaused) return;
    try {
      const item = await fetchInstrumentDetails(symbol);
      if (settings.updatesPaused) return;
      if (item) { current.set(symbol, item); changed = true; }
    } catch {
      // Keep the suffix-based fallback when the metadata service is unavailable.
    }
  }
  if (!changed) return;
  settings = normalizeSettings({
    ...settings,
    instruments: settings.symbols.map((symbol) => current.get(symbol) || inferInstrumentMetadata(symbol)),
  });
  persistSettings();
  send("quotes:updated", snapshot());
}

function loadAlerts() {
  try {
    alerts = normalizeAlerts(JSON.parse(fs.readFileSync(alertsPath(), "utf8")));
  } catch {
    alerts = [];
  }
}

function persistAlerts() {
  fs.mkdirSync(path.dirname(alertsPath()), { recursive: true });
  writeFrameFile(alertsPath(), Buffer.from(`${JSON.stringify({ version: 1, alerts }, null, 2)}\n`, "utf8"));
}

function trayImage(symbol, direction = "neutral") {
  const label = String(symbol || "WT").replace(/[^A-Z0-9]/g, "").slice(0, 3) || "WT";
  const fill = direction === "up" ? "#12946f" : direction === "down" ? "#d94762" : "#526fdf";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <rect x="1" y="1" width="30" height="30" rx="7" fill="${fill}"/>
    <path d="M5 20V7M5 20h22" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.4" stroke-linecap="round"/>
    <path d="m7 17 5-5 4 3 8-9" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="m20 6 5-1-1 5" fill="none" stroke="#b9ffe8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="16" y="28" text-anchor="middle" font-family="Segoe UI,Arial" font-size="6.5" font-weight="700" fill="white">${label}</text>
  </svg>`;
  const image = nativeImage.createFromDataURL(`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`);
  image.setTemplateImage(false);
  return image;
}

function windowIcon() {
  if (process.platform === "win32" && fs.existsSync(generatedWindowsIconPath)) return generatedWindowsIconPath;
  return nativeImage.createFromDataURL(appIconDataUrl());
}

function ensureNotificationShortcut() {
  if (process.platform !== "win32") return;
  try {
    const shortcutPath = path.join(app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs", "WinTicker.lnk");
    const projectPath = path.resolve(__dirname, "..");
    shell.writeShortcutLink(shortcutPath, "replace", {
      target: process.execPath,
      args: app.isPackaged ? "" : `"${projectPath}"`,
      cwd: app.isPackaged ? path.dirname(process.execPath) : projectPath,
      description: "WinTicker live market quotes and price alerts",
      icon: fs.existsSync(generatedWindowsIconPath) ? generatedWindowsIconPath : process.execPath,
      iconIndex: 0,
      appUserModelId: WINDOWS_APP_ID,
      toastActivatorClsid: WINDOWS_TOAST_ACTIVATOR,
    });
  } catch (error) {
    console.error("Could not install the WinTicker notification shortcut:", error);
  }
}

function formatPrice(quote) {
  if (!quote || !Number.isFinite(Number(quote.price))) return "Waiting for quote";
  const currency = quote.currency === "USD" ? "$" : `${quote.currency} `;
  const decimals = quote.price >= 100 ? 2 : quote.price >= 1 ? 2 : 4;
  return `${currency}${quote.price.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}

function formatPercent(quote) {
  if (!quote || !Number.isFinite(quote.changePercent)) return "";
  const sign = quote.changePercent >= 0 ? "+" : "";
  return `${sign}${quote.changePercent.toFixed(2)}%`;
}

function failureMessage(failure) {
  return failure?.message || null;
}

function failureMetric(failure) {
  return failure?.status ? `ERR ${failure.status}` : "DATA ERR";
}

function currentSymbol() {
  const symbols = visibleSymbols();
  if (!symbols.length) return "WT";
  currentIndex = ((currentIndex % symbols.length) + symbols.length) % symbols.length;
  return symbols[currentIndex];
}

function visibleSymbols(source = settings) {
  const hidden = new Set(source.hiddenSymbols || []);
  return source.symbols.filter((symbol) => !hidden.has(symbol));
}

function writeFrameFile(filePath, buffer) {
  const temporaryPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(temporaryPath, buffer);
  try {
    fs.renameSync(temporaryPath, filePath);
  } catch {
    fs.copyFileSync(temporaryPath, filePath);
    fs.unlinkSync(temporaryPath);
  }
}

function frameTargets() {
  const localData = process.env.LOCALAPPDATA || path.dirname(app.getPath("userData"));
  return [
    {
      directory: path.join(localData, "WinTicker"),
      metricsName: "winticker-metrics.txt",
      stateName: "winticker-state.txt",
      menuStateName: "winticker-menu.txt",
      frameName: (theme) => `winticker-frame-${theme}.png`,
      tapeName: (theme) => `winticker-tape-${theme}.png`,
      gridImageName: (theme) => `winticker-grid-${theme}.png`,
      gridManifestName: (theme) => `winticker-grid-${theme}.txt`,
    },
    {
      directory: path.join(localData, "TickerPin"),
      metricsName: "deskband-metrics.txt",
      stateName: "deskband-state.txt",
      menuStateName: "deskband-menu.txt",
      frameName: (theme) => `deskband-frame-${theme}.png`,
      tapeName: (theme) => `deskband-tape-${theme}.png`,
      gridImageName: (theme) => `deskband-grid-${theme}.png`,
      gridManifestName: (theme) => `deskband-grid-${theme}.txt`,
    },
  ];
}

function readDeskBandMetrics(target) {
  try {
    const [widthValue, heightValue, dpiValue, themeValue] = fs.readFileSync(path.join(target.directory, target.metricsName), "utf8").trim().split("\t");
    const width = Number(widthValue);
    const height = Number(heightValue);
    const dpi = Number(dpiValue);
    if (width >= 120 && width <= 16384 && height >= 20 && height <= 256) {
      return { width, height, dpi: Number.isFinite(dpi) ? dpi : 96, theme: themeValue === "light" ? "light" : "dark" };
    }
  } catch {
    // The native host publishes its exact client size after it is loaded.
  }
  return { width: 335, height: 40, dpi: 96, theme: "dark" };
}

function compactNumber(value, maximumFractionDigits = 2) {
  if (!Number.isFinite(Number(value))) return "—";
  const number = Number(value);
  const absolute = Math.abs(number);
  if (absolute >= 1_000_000_000) return `${(number / 1_000_000_000).toFixed(1)}B`;
  if (absolute >= 1_000_000) return `${(number / 1_000_000).toFixed(1)}M`;
  if (absolute >= 1_000) return `${(number / 1_000).toFixed(1)}K`;
  return number.toLocaleString("en-US", { maximumFractionDigits });
}

function metricText(kind, quote) {
  if (!quote) return "—";
  if (kind === "price") return formatPrice(quote);
  if (kind === "change") {
    const currency = quote.currency === "USD" ? "$" : `${quote.currency || ""} `;
    return `CHG ${currency}${compactNumber(Math.abs(quote.change), 2)}`;
  }
  if (kind === "volume") return `VOL ${compactNumber(quote.volume, 1)}`;
  return formatPercent(quote);
}

function triggeredAlerts() {
  const visible = new Set(visibleSymbols());
  return alerts.filter((alert) => alert.status === "triggered" && visible.has(alert.symbol));
}

function alertMetric(alert, quote) {
  if (!quote) return "—";
  if (alert.type.startsWith("percent")) return formatPercent(quote).replace(/^\+/, "");
  return formatPrice(quote);
}

function currentDisplayItem() {
  const items = displayItems();
  return items[animation.itemIndex % Math.max(1, items.length)] || null;
}

function displayItems() {
  const symbols = visibleSymbols();
  const active = triggeredAlerts();
  if (active.length) {
    return active.map((alert) => {
      const symbolIndex = Math.max(0, symbols.indexOf(alert.symbol));
      const quote = quotes.get(alert.symbol) || null;
      return {
        symbol: alert.symbol,
        symbolIndex,
        quote,
        kind: "alert",
        metric: alertMetric(alert, quote),
        alertActive: true,
        alertId: alert.id,
      };
    });
  }
  const groups = metricGroups(settings.metricSequence, settings.displayMode);
  return symbols.flatMap((symbol, symbolIndex) => {
    const failure = quoteErrors.get(symbol) || null;
    const quote = quotes.get(symbol) || null;
    if (failure) {
      return [{
        symbol,
        symbolIndex,
        quote,
        kind: "error",
        metric: failureMetric(failure),
        errorActive: true,
        errorStatus: failure.status,
        alertActive: false,
        alertId: null,
      }];
    }
    return groups.map((kinds) => ({
      symbol,
      symbolIndex,
      quote,
      kind: kinds.join("-"),
      metric: kinds.map((kind) => metricText(kind, quote)).join(" "),
      alertActive: false,
      alertId: null,
      errorActive: false,
    }));
  });
}

function resetAnimation() {
  const items = displayItems();
  animation = {
    itemIndex: 0,
    nextItemIndex: items.length > 1 ? 1 : 0,
    holdRemainingMs: settings.holdSeconds * 1000,
    transitionStep: 0,
    transitionSteps: TRANSITION_STEPS[settings.transition] || 1,
    inTransition: false,
    tapeOffsetCells: 0,
    pulseUntil: animation.pulseUntil || 0,
    activeTransition: settings.transition,
    previewPending: false,
    previewTransition: null,
    previewDelayMs: 0,
  };
  currentIndex = items[0]?.symbolIndex || 0;
}

function frameOptions() {
  const targets = frameTargets();
  const metricsTarget = targets.find((target) => fs.existsSync(path.join(target.directory, target.metricsName))) || targets[0];
  const metrics = readDeskBandMetrics(metricsTarget);
  const items = displayItems();
  const current = items[animation.itemIndex % Math.max(1, items.length)] || { symbol: currentSymbol(), quote: null, metric: "—" };
  const next = items[animation.nextItemIndex % Math.max(1, items.length)] || current;
  const progress = animation.inTransition
    ? Math.min(1, animation.transitionStep / Math.max(1, animation.transitionSteps)) : 0;
  const tickMs = MOTION_INTERVALS[settings.motionSpeed] || MOTION_INTERVALS.classic;
  const pulse = settings.pulseOnUpdate && Date.now() < animation.pulseUntil
    && Math.floor(Date.now() / Math.max(100, tickMs * 2)) % 2 === 0;
  const alertActive = Boolean(current.alertActive || next.alertActive);
  return {
    targets,
    theme: metrics.theme,
    width: metrics.width,
    height: metrics.height,
    dpiScale: metrics.dpi / 96,
    items,
    current,
    next,
    progress,
    pulse,
    alertPhase: alertActive ? Math.floor(Date.now() / 650) % 2 : 0,
    mode: alertActive ? "rotate" : settings.displayMode,
    transition: animation.activeTransition,
    tapeOffsetCells: animation.tapeOffsetCells,
    scrollDirection: settings.scrollDirection,
    showTitle: settings.showTitle,
    showExtendedHours: settings.showExtendedHours,
    brightness: "standard",
  };
}

async function renderFrame(job) {
  if (job.mode === "tape") {
    const { targets, tapeOffsetCells: _ignoredOffset, alertPhase: _ignoredAlertPhase, ...visualState } = job;
    const signature = JSON.stringify(visualState);
    if (signature === tapeRenderSignature) return;
    const strip = buildTapeStrip(job);
    const background = buildGridBackground(job);
    const [stripImage, backgroundImage, fallbackImage] = await Promise.all([
      sharp(Buffer.from(strip.svg)).png().toBuffer(),
      sharp(Buffer.from(background.svg)).png().toBuffer(),
      sharp(Buffer.from(renderAnimatedDeskBandSvg({ ...job, tapeOffsetCells: 0 }))).png().toBuffer(),
    ]);
    for (const target of targets) {
      fs.mkdirSync(target.directory, { recursive: true });
      writeFrameFile(path.join(target.directory, target.tapeName(job.theme)), stripImage);
      writeFrameFile(path.join(target.directory, target.gridImageName(job.theme)), backgroundImage);
      writeFrameFile(path.join(target.directory, target.frameName(job.theme)), fallbackImage);
      // Written last: the manifest is the commit marker for the matching grid
      // image and transparent strip.
      writeFrameFile(path.join(target.directory, target.gridManifestName(job.theme)), Buffer.from(background.manifest, "utf8"));
    }
    tapeRenderSignature = signature;
    return;
  }
  tapeRenderSignature = null;
  const svg = renderAnimatedDeskBandSvg(job);
  const background = buildGridBackground(job);
  const [image, backgroundImage] = await Promise.all([
    sharp(Buffer.from(svg)).png().toBuffer(),
    sharp(Buffer.from(background.svg)).png().toBuffer(),
  ]);
  for (const target of job.targets) {
    fs.mkdirSync(target.directory, { recursive: true });
    writeFrameFile(path.join(target.directory, target.frameName(job.theme)), image);
    writeFrameFile(path.join(target.directory, target.gridImageName(job.theme)), backgroundImage);
    writeFrameFile(path.join(target.directory, target.gridManifestName(job.theme)), Buffer.from(background.manifest, "utf8"));
  }
}

async function pumpFrames() {
  if (frameWorkerRunning) return;
  frameWorkerRunning = true;
  try {
    while (pendingFrame) {
      const job = pendingFrame;
      pendingFrame = null;
      await renderFrame(job);
    }
  } catch (error) {
    console.error("Could not render the DeskBand frame:", error);
  } finally {
    frameWorkerRunning = false;
    if (pendingFrame) void pumpFrames();
  }
}

function queueDeskBandFrame() {
  pendingFrame = frameOptions();
  void pumpFrames();
}

function writeDeskBandState(symbol, quote, error = null, alertId = null) {
  const direction = quote?.changePercent > 0 ? "up" : quote?.changePercent < 0 ? "down" : "neutral";
  const fields = [
    symbol,
    quote ? formatPrice(quote) : "—",
    quote ? formatPercent(quote) : "",
    direction,
    quote?.marketState || "",
    String(Date.now()),
    error || "",
    settings.showTitle ? "1" : "0",
    quote?.session || quote?.marketState || "",
    quote?.regularStart || "",
    quote?.regularEnd || "",
    settings.showExtendedHours ? "1" : "0",
    "",
    settings.pauseOnHover ? "1" : "0",
    alertId ? "rotate" : settings.displayMode,
    settings.scrollDirection,
    settings.motionSpeed,
    "standard",
    alertId || "",
    alertId ? "1" : "0",
    settings.updatesPaused ? "1" : "0",
  ].map((value) => String(value).replace(/[\t\r\n]/g, " "));
  try {
    for (const target of frameTargets()) {
      fs.mkdirSync(target.directory, { recursive: true });
      fs.writeFileSync(path.join(target.directory, target.stateName), fields.join("\t"), "utf8");
    }
  } catch (error) {
    console.error("Could not update the DeskBand state:", error);
    // A stale band value is preferable to interrupting quote updates.
  }
}

function writeNativeMenuState() {
  const hidden = new Set(settings.hiddenSymbols || []);
  const lines = [
    ["1", settings.updatesPaused ? "1" : "0", settings.useAppBar ? "1" : "0", settings.displayMode].join("\t"),
    ...settings.symbols.map((symbol) => [symbol, hidden.has(symbol) ? "0" : "1"].join("\t")),
  ];
  try {
    for (const target of frameTargets()) {
      fs.mkdirSync(target.directory, { recursive: true });
      writeFrameFile(path.join(target.directory, target.menuStateName), Buffer.from(`${lines.join("\n")}\n`, "utf8"));
    }
  } catch (error) {
    console.error("Could not update the native ticker menu state:", error);
  }
}

function updateTray() {
  writeNativeMenuState();
  const item = currentDisplayItem();
  const symbol = item?.symbol || currentSymbol();
  const quote = quotes.get(symbol);
  writeDeskBandState(symbol, quote, failureMessage(quoteErrors.get(symbol)), item?.alertActive ? item.alertId : null);
  queueDeskBandFrame();
  updateTrayMetadata();
}

function updateTrayMetadata() {
  const item = currentDisplayItem();
  const symbol = item?.symbol || currentSymbol();
  const quote = quotes.get(symbol);
  const failure = quoteErrors.get(symbol);
  if (!tray) return;
  const direction = quote?.changePercent > 0 ? "up" : quote?.changePercent < 0 ? "down" : "neutral";
  tray.setImage(trayImage(symbol, direction));
  tray.setToolTip(failure
    ? `${symbol} · ${failureMetric(failure)}\n${failureMessage(failure)}\n${failure.permanent ? "Use Refresh now to test again" : "WinTicker will retry automatically"}`
    : quote
      ? `${symbol}  ${formatPrice(quote)}  ${formatPercent(quote)}\nWinTicker · ${quote.marketState || "Market data"}`
      : `${symbol} · Loading quote…\nWinTicker`);
  rebuildTrayMenu();
}

function rebuildTrayMenu() {
  if (!tray) return;
  const quoteItems = visibleSymbols().map((symbol) => {
    const quote = quotes.get(symbol);
    const failure = quoteErrors.get(symbol);
    const label = failure
      ? `${symbol.padEnd(7)} ${failureMetric(failure)}`
      : quote
      ? `${symbol.padEnd(7)} ${formatPrice(quote)}  ${formatPercent(quote)}`
      : `${symbol.padEnd(7)} Loading…`;
    return {
      label,
      click: () => shell.openExternal(`https://finance.yahoo.com/quote/${encodeURIComponent(symbol)}`),
    };
  });
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "WinTicker", enabled: false },
    { type: "separator" },
    ...quoteItems,
    { type: "separator" },
    { label: settings.updatesPaused ? "Updates paused" : refreshing ? "Refreshing quotes…" : "Refresh now", enabled: !settings.updatesPaused && !refreshing, click: () => void refreshQuotes({ force: true }) },
    { label: settings.updatesPaused ? "Resume updates" : "Pause updates", click: () => void setUpdatesPaused(!settings.updatesPaused) },
    { label: "Settings", click: showWindow },
    { type: "separator" },
    { label: "Quit WinTicker", click: () => { quitting = true; app.quit(); } },
  ]));
}

function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload);
}

function snapshot() {
  return {
    settings,
    appBarPlatform: appBarPlatform(),
    providerCredentials: providerCredentialSummary(),
    quotes: settings.symbols.map((symbol) => {
      const quote = quotes.get(symbol) || { symbol };
      const failure = quoteErrors.get(symbol) || null;
      return {
        ...quote,
        error: failureMessage(failure),
        errorDetail: failure?.detail || null,
        errorStatus: failure?.status || null,
        retryAt: failure?.retryAt || null,
        failureCount: failure?.failureCount || 0,
        permanentError: failure?.permanent === true,
      };
    }),
    alerts,
    refreshing,
    lastUpdated,
    nextRefreshAt: nextAutomaticRefreshAt,
  };
}

function xmlEscape(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
  })[character]);
}

function notificationBody(alert) {
  const quote = quotes.get(alert.symbol);
  const current = alertCurrentValue(alert, quote);
  const currentText = alert.type.startsWith("percent")
    ? `${current >= 0 ? "+" : ""}${Number(current).toFixed(2)}%`
    : formatPrice(quote);
  return `${alertDescription(alert)} · Current ${currentText}`;
}

function closeAlertNotification(id) {
  const notification = activeNotifications.get(id);
  if (notification) notification.close();
  activeNotifications.delete(id);
}

function acknowledgeAlert(id, { show = false } = {}) {
  if (!ALERT_ID_PATTERN.test(String(id || ""))) return snapshot();
  const result = updateAlertStatus(alerts, id, "acknowledged");
  if (!result.alert) return snapshot();
  alerts = result.alerts;
  persistAlerts();
  closeAlertNotification(id);
  resetAnimation();
  updateTray();
  const data = snapshot();
  send("alerts:updated", data);
  if (show) showWindow();
  return data;
}

function showAlertNotification(alert) {
  if (!Notification.isSupported()) return;
  closeAlertNotification(alert.id);
  const title = `${alert.symbol} price alert`;
  const body = notificationBody(alert);
  const argumentsValue = `alertId=${encodeURIComponent(alert.id)}&action=ack`;
  const toastXml = `<toast launch="${xmlEscape(argumentsValue)}"><visual><binding template="ToastGeneric"><text>${xmlEscape(title)}</text><text>${xmlEscape(body)}</text></binding></visual><actions><action content="Dismiss" arguments="${xmlEscape(argumentsValue)}"/></actions></toast>`;
  const notification = new Notification({
    id: alert.id,
    groupId: "winticker-price-alerts",
    groupTitle: "WinTicker price alerts",
    toastXml,
  });
  notification.on("failed", (_event, error) => console.error("Could not show price alert notification:", error));
  activeNotifications.set(alert.id, notification);
  notification.show();
}

function applyAlertEvents(events) {
  if (!events.length) return;
  persistAlerts();
  for (const event of events) {
    if (event.type === "triggered") showAlertNotification(event.alert);
    else if (event.type === "resolved") closeAlertNotification(event.alert.id);
  }
  resetAnimation();
  send("alerts:updated", snapshot());
}

function parseAlertActivation(details = {}) {
  const parameters = new URLSearchParams(String(details.arguments || ""));
  const id = parameters.get("alertId");
  if (id && ALERT_ID_PATTERN.test(id)) acknowledgeAlert(id, { show: details.type === "click" });
}

function commandLineAlertId(commandLine) {
  const argument = commandLine.find((value) => String(value).startsWith("--ack-alert="));
  if (!argument) return null;
  const id = String(argument).slice("--ack-alert=".length).replace(/^"|"$/g, "");
  return ALERT_ID_PATTERN.test(id) ? id : null;
}

function commandLineValue(commandLine, prefix) {
  const argument = commandLine.find((value) => String(value).startsWith(prefix));
  return argument ? String(argument).slice(prefix.length).replace(/^"|"$/g, "") : null;
}

async function handleNativeCommand(commandLine) {
  if (commandLine.some((value) => String(value) === "--quit")) {
    quitting = true;
    app.quit();
    return true;
  }
  const pauseValue = commandLineValue(commandLine, "--set-updates-paused=");
  if (pauseValue === "0" || pauseValue === "1") {
    await setUpdatesPaused(pauseValue === "1");
    return true;
  }
  const displayMode = commandLineValue(commandLine, "--set-display-mode=");
  if (["rotate", "tape"].includes(displayMode)) {
    setDisplayMode(displayMode);
    return true;
  }
  const visibility = commandLineValue(commandLine, "--set-symbol-visibility=");
  const separator = visibility?.lastIndexOf(":") ?? -1;
  if (separator > 0 && ["0", "1"].includes(visibility.slice(separator + 1))) {
    await setSymbolVisibility(visibility.slice(0, separator), visibility.slice(separator + 1) === "1");
    return true;
  }
  return false;
}

function stopAlpacaStream() {
  if (alpacaReconnectTimer) clearTimeout(alpacaReconnectTimer);
  if (alpacaPublishTimer) clearTimeout(alpacaPublishTimer);
  alpacaReconnectTimer = null;
  alpacaPublishTimer = null;
  const socket = alpacaSocket;
  alpacaSocket = null;
  alpacaStreamState = "disconnected";
  try { socket?.close(); } catch { /* Already closed. */ }
}

function publishAlpacaStreamUpdate() {
  alpacaPublishTimer = null;
  lastUpdated = new Date().toISOString();
  animation.pulseUntil = Date.now() + 900;
  updateTray();
  const data = snapshot();
  send("quotes:updated", data);
  send("status:updated", { refreshing: false, lastUpdated, nextRefreshAt: nextAutomaticRefreshAt, errors: quoteErrors.size });
}

function scheduleAlpacaStreamPublish() {
  if (!alpacaPublishTimer) alpacaPublishTimer = setTimeout(publishAlpacaStreamUpdate, 500);
}

function scheduleAlpacaReconnect() {
  if (settings.updatesPaused || settings.dataProvider !== "alpaca" || !visibleSymbols().length || alpacaReconnectTimer || quitting) return;
  alpacaReconnectTimer = setTimeout(() => {
    alpacaReconnectTimer = null;
    startAlpacaStream();
  }, 5_000);
}

function startAlpacaStream() {
  if (settings.updatesPaused || settings.dataProvider !== "alpaca" || alpacaSocket) return;
  const credentials = loadProviderCredentials("alpaca");
  const symbols = visibleSymbols().filter((symbol) => quotes.has(symbol));
  if (!credentials || !symbols.length || typeof WebSocket !== "function") return;

  alpacaStreamState = "connecting";
  const socket = new WebSocket(ALPACA_STREAM_ENDPOINT);
  alpacaSocket = socket;
  socket.addEventListener("open", () => {
    if (socket !== alpacaSocket) return;
    socket.send(JSON.stringify({ action: "auth", key: credentials.keyId, secret: credentials.secretKey }));
  });
  socket.addEventListener("message", (message) => {
    if (socket !== alpacaSocket) return;
    let events;
    try { events = JSON.parse(String(message.data || "[]")); } catch { return; }
    for (const event of Array.isArray(events) ? events : [events]) {
      if (event?.T === "error") {
        alpacaStreamState = "error";
        send("quotes:updated", snapshot());
        continue;
      }
      if (event?.T === "success" && event?.msg === "authenticated") {
        alpacaStreamState = "live";
        socket.send(JSON.stringify({ action: "subscribe", trades: symbols, bars: symbols }));
        send("quotes:updated", snapshot());
        continue;
      }
      const symbol = String(event?.S || "").toUpperCase();
      if (settings.updatesPaused || !symbol || !visibleSymbols().includes(symbol) || !quotes.has(symbol)) continue;
      const updated = applyAlpacaStreamEvent(quotes.get(symbol), event);
      if (!updated) continue;
      quotes.set(symbol, updated);
      quoteErrors.delete(symbol);
      const evaluated = evaluateAlerts(alerts, updated, new Date());
      alerts = evaluated.alerts;
      applyAlertEvents(evaluated.events);
      scheduleAlpacaStreamPublish();
    }
  });
  socket.addEventListener("error", () => {
    if (socket === alpacaSocket) alpacaStreamState = "error";
  });
  socket.addEventListener("close", () => {
    if (socket !== alpacaSocket) return;
    alpacaSocket = null;
    alpacaStreamState = "disconnected";
    send("quotes:updated", snapshot());
    scheduleAlpacaReconnect();
  });
}

function stopFinnhubStream() {
  if (finnhubReconnectTimer) clearTimeout(finnhubReconnectTimer);
  if (finnhubPublishTimer) clearTimeout(finnhubPublishTimer);
  finnhubReconnectTimer = null;
  finnhubPublishTimer = null;
  const socket = finnhubSocket;
  finnhubSocket = null;
  finnhubStreamState = "disconnected";
  try { socket?.close(); } catch { /* Already closed. */ }
}

function publishFinnhubStreamUpdate() {
  finnhubPublishTimer = null;
  lastUpdated = new Date().toISOString();
  animation.pulseUntil = Date.now() + 900;
  updateTray();
  const data = snapshot();
  send("quotes:updated", data);
  send("status:updated", { refreshing: false, lastUpdated, nextRefreshAt: nextAutomaticRefreshAt, errors: quoteErrors.size });
}

function scheduleFinnhubStreamPublish() {
  if (!finnhubPublishTimer) finnhubPublishTimer = setTimeout(publishFinnhubStreamUpdate, 500);
}

function scheduleFinnhubReconnect() {
  if (settings.updatesPaused || settings.dataProvider !== "finnhub" || !visibleSymbols().length || finnhubReconnectTimer || quitting) return;
  finnhubReconnectTimer = setTimeout(() => {
    finnhubReconnectTimer = null;
    startFinnhubStream();
  }, 5_000);
}

function startFinnhubStream() {
  if (settings.updatesPaused || settings.dataProvider !== "finnhub" || finnhubSocket) return;
  const credentials = loadProviderCredentials("finnhub");
  const symbols = visibleSymbols().filter((symbol) => quotes.has(symbol));
  if (!credentials?.apiKey || !symbols.length || typeof WebSocket !== "function") return;

  finnhubStreamState = "connecting";
  const url = new URL(FINNHUB_STREAM_ENDPOINT);
  url.searchParams.set("token", credentials.apiKey);
  const socket = new WebSocket(url.toString());
  finnhubSocket = socket;
  socket.addEventListener("open", () => {
    if (socket !== finnhubSocket) return;
    for (const symbol of symbols) socket.send(JSON.stringify({ type: "subscribe", symbol }));
    finnhubStreamState = "live";
    send("quotes:updated", snapshot());
  });
  socket.addEventListener("message", (message) => {
    if (socket !== finnhubSocket) return;
    let event;
    try { event = JSON.parse(String(message.data || "{}")); } catch { return; }
    if (event?.type === "error") {
      finnhubStreamState = "error";
      send("quotes:updated", snapshot());
      return;
    }
    if (event?.type !== "trade" || !Array.isArray(event.data)) return;
    for (const trade of event.data) {
      const symbol = String(trade?.s || "").toUpperCase();
      if (settings.updatesPaused || !symbol || !visibleSymbols().includes(symbol) || !quotes.has(symbol)) continue;
      const updated = applyFinnhubTrade(quotes.get(symbol), trade);
      if (!updated) continue;
      quotes.set(symbol, updated);
      quoteErrors.delete(symbol);
      const evaluated = evaluateAlerts(alerts, updated, new Date());
      alerts = evaluated.alerts;
      applyAlertEvents(evaluated.events);
      scheduleFinnhubStreamPublish();
    }
  });
  socket.addEventListener("error", () => {
    if (socket === finnhubSocket) finnhubStreamState = "error";
  });
  socket.addEventListener("close", () => {
    if (socket !== finnhubSocket) return;
    finnhubSocket = null;
    finnhubStreamState = "disconnected";
    send("quotes:updated", snapshot());
    scheduleFinnhubReconnect();
  });
}

function stopProviderStreams() {
  stopAlpacaStream();
  stopFinnhubStream();
}

function startProviderStream() {
  if (settings.updatesPaused) return;
  if (settings.dataProvider === "alpaca") startAlpacaStream();
  else if (settings.dataProvider === "finnhub") startFinnhubStream();
}

async function cachedProviderMarketStatus(key, loader) {
  const now = Date.now();
  const cached = providerMarketStatusCache.get(key);
  if (cached && Number(cached.nextCheckAt) > now) return cached;
  if (providerMarketStatusPromises.has(key)) return providerMarketStatusPromises.get(key);
  const pending = (async () => {
    try {
      const status = await loader(now);
      providerMarketStatusCache.set(key, status);
      return status;
    } catch {
      const unavailable = failedMarketStatus({ now });
      providerMarketStatusCache.set(key, unavailable);
      return unavailable;
    } finally {
      providerMarketStatusPromises.delete(key);
    }
  })();
  providerMarketStatusPromises.set(key, pending);
  return pending;
}

function clearProviderMarketStatus(provider = null) {
  if (marketStatusTimer) clearTimeout(marketStatusTimer);
  marketStatusTimer = null;
  for (const key of [...providerMarketStatusCache.keys()]) {
    if (!provider || key.startsWith(`${provider}:`)) providerMarketStatusCache.delete(key);
  }
}

function finnhubExchangeCode(instrument = {}) {
  const exchange = String(instrument.exchange || "").trim().toUpperCase();
  if (["NASDAQ", "NMS", "NGM", "NCM", "NYSE", "NYQ", "NYSEARCA", "ASE", "AMEX", "IEX"].includes(exchange)) return "US";
  if (["ASX", "AU"].includes(exchange)) return "AU";
  if (["TOKYO", "JPX", "TSE", "JP"].includes(exchange)) return "JP";
  if (["HKSE", "HKEX", "HKG", "HK"].includes(exchange)) return "HK";
  if (["NSE", "NSI", "IN"].includes(exchange)) return "IN";
  return null;
}

function applyProviderMarketState(results, statusForSymbol) {
  return results.map((result) => {
    if (!result.ok) return result;
    const status = statusForSymbol(result.quote.symbol);
    return { ...result, quote: { ...result.quote, marketState: status?.marketState || null, session: status?.session || null } };
  });
}

async function providerMarketStatusResolver(symbols) {
  if (settings.dataProvider === "alpaca") {
    const credentials = loadProviderCredentials("alpaca");
    if (!credentials) return () => null;
    const status = await cachedProviderMarketStatus("alpaca:IEX", (now) => fetchAlpacaMarketClock(credentials, { now }));
    return () => status;
  }
  if (settings.dataProvider === "finnhub") {
    const apiKey = loadProviderCredentials("finnhub")?.apiKey;
    if (!apiKey) return () => null;
    const metadata = Object.fromEntries((settings.instruments || []).map((item) => [item.symbol, item]));
    const exchangeBySymbol = Object.fromEntries(symbols.map((symbol) => [symbol, finnhubExchangeCode(metadata[symbol])]));
    const exchanges = [...new Set(Object.values(exchangeBySymbol).filter(Boolean))];
    const statuses = await Promise.all(exchanges.map(async (exchange) => [exchange, await cachedProviderMarketStatus(`finnhub:${exchange}`, (now) => fetchFinnhubMarketStatus(exchange, apiKey, { now }))]));
    const statusByExchange = new Map(statuses);
    return (symbol) => statusByExchange.get(exchangeBySymbol[symbol]) || null;
  }
  return () => null;
}

function scheduleProviderMarketStatusRefresh() {
  if (marketStatusTimer) clearTimeout(marketStatusTimer);
  marketStatusTimer = null;
  if (settings.updatesPaused) return;
  if (!["alpaca", "finnhub"].includes(settings.dataProvider)) return;
  const prefix = `${settings.dataProvider}:`;
  const deadlines = [...providerMarketStatusCache.entries()]
    .filter(([key]) => key.startsWith(prefix))
    .map(([, status]) => Number(status.nextCheckAt))
    .filter(Number.isFinite);
  if (!deadlines.length) return;
  const nextCheckAt = Math.min(...deadlines);
  marketStatusTimer = setTimeout(() => {
    marketStatusTimer = null;
    void refreshProviderMarketStates();
  }, Math.max(0, nextCheckAt - Date.now()));
}

async function refreshProviderMarketStates() {
  if (settings.updatesPaused) return;
  try {
    const symbols = visibleSymbols().filter((symbol) => quotes.has(symbol));
    const statusForSymbol = await providerMarketStatusResolver(symbols);
    if (settings.updatesPaused) return;
    let changed = false;
    for (const symbol of symbols) {
      const quote = quotes.get(symbol);
      const status = statusForSymbol(symbol);
      const marketState = status?.marketState || null;
      const session = status?.session || null;
      if (quote.marketState === marketState && quote.session === session) continue;
      quotes.set(symbol, { ...quote, marketState, session });
      changed = true;
    }
    if (changed) {
      updateTray();
      const data = snapshot();
      send("quotes:updated", data);
    }
  } finally {
    scheduleProviderMarketStatusRefresh();
  }
}

async function fetchProviderQuotes(symbols, options = {}) {
  if (settings.dataProvider === "alpaca") {
    const credentials = loadProviderCredentials("alpaca");
    const [results, statusForSymbol] = await Promise.all([
      fetchAlpacaSnapshots(symbols, credentials, options),
      providerMarketStatusResolver(symbols),
    ]);
    scheduleProviderMarketStatusRefresh();
    return applyProviderMarketState(results, statusForSymbol);
  }
  if (settings.dataProvider === "finnhub") {
    const metadata = Object.fromEntries((settings.instruments || []).map((item) => [item.symbol, item]));
    const apiKey = loadProviderCredentials("finnhub")?.apiKey;
    const results = await fetchFinnhubQuotes(symbols, apiKey, { ...options, metadata });
    const quotedSymbols = results.filter((result) => result.ok).map((result) => result.quote.symbol);
    const statusForSymbol = await providerMarketStatusResolver(quotedSymbols);
    scheduleProviderMarketStatusRefresh();
    return applyProviderMarketState(results, statusForSymbol);
  }
  return fetchQuotes(symbols, options);
}

function nextProviderRefreshAt(quote, options = {}) {
  if (settings.dataProvider === "alpaca" || settings.dataProvider === "finnhub") {
    return Number(options.now ?? Date.now()) + Math.max(1, Number(options.refreshMinutes || settings.refreshMinutes)) * 60_000;
  }
  return nextMarketRefreshAt(quote, options);
}

async function refreshQuotes(options = {}) {
  if (settings.updatesPaused) return snapshot();
  if (refreshing) return snapshot();
  const force = options.force === true;
  const now = Date.now();
  const dueSymbols = visibleSymbols().filter((symbol) => {
    const failure = quoteErrors.get(symbol);
    if (failure?.permanent && !force) return false;
    const dueAt = nextQuoteRefreshAt.get(symbol) || 0;
    if (quoteFailureCounts.has(symbol) && now < dueAt) return false;
    return force || !quotes.has(symbol) || now >= dueAt;
  });
  if (!dueSymbols.length) return snapshot();
  refreshing = true;
  rebuildTrayMenu();
  send("status:updated", { refreshing: true, lastUpdated, nextRefreshAt: nextAutomaticRefreshAt });
  try {
    const results = await fetchProviderQuotes(dueSymbols, { showExtendedHours: settings.showExtendedHours });
    let successful = 0;
    let priceChanged = false;
    const alertEvents = [];
    const currentlyVisible = new Set(visibleSymbols());
    for (const result of results) {
      const resultSymbol = result.ok ? result.quote.symbol : result.symbol;
      if (settings.updatesPaused || !currentlyVisible.has(resultSymbol)) continue;
      if (result.ok) {
        const previous = quotes.get(result.quote.symbol);
        if (previous && previous.price !== result.quote.price) priceChanged = true;
        quotes.set(result.quote.symbol, result.quote);
        quoteErrors.delete(result.quote.symbol);
        quoteFailureCounts.delete(result.quote.symbol);
        nextQuoteRefreshAt.set(result.quote.symbol, nextProviderRefreshAt(result.quote, {
          now,
          refreshMinutes: settings.refreshMinutes,
          showExtendedHours: settings.showExtendedHours,
        }));
        const evaluated = evaluateAlerts(alerts, result.quote, new Date());
        alerts = evaluated.alerts;
        alertEvents.push(...evaluated.events);
        successful += 1;
      } else {
        const failureCount = (quoteFailureCounts.get(result.symbol) || 0) + 1;
        quoteFailureCounts.set(result.symbol, failureCount);
        const classified = classifyProviderFailure(settings.dataProvider, result);
        const retryAt = classified.permanent ? null : Date.now() + retryDelayMs({
          failureCount,
          refreshMinutes: settings.refreshMinutes,
          retryAfterMs: result.retryAfterMs,
        });
        if (classified.permanent) nextQuoteRefreshAt.delete(result.symbol);
        else nextQuoteRefreshAt.set(result.symbol, retryAt);
        quoteErrors.set(result.symbol, {
          message: classified.message,
          detail: classified.detail,
          status: result.status,
          retryAt,
          failureCount,
          permanent: classified.permanent,
        });
      }
    }
    if (successful) lastUpdated = new Date().toISOString();
    if (priceChanged) animation.pulseUntil = Date.now() + 900;
    applyAlertEvents(alertEvents);
    startProviderStream();
  } catch (error) {
    const currentlyVisible = new Set(visibleSymbols());
    for (const symbol of dueSymbols) {
      if (settings.updatesPaused || !currentlyVisible.has(symbol)) continue;
      const failureCount = (quoteFailureCounts.get(symbol) || 0) + 1;
      quoteFailureCounts.set(symbol, failureCount);
      const retryAt = Date.now() + retryDelayMs({
        failureCount,
        refreshMinutes: settings.refreshMinutes,
        retryAfterMs: error.retryAfterMs,
      });
      nextQuoteRefreshAt.set(symbol, retryAt);
      quoteErrors.set(symbol, {
        message: error.message || String(error),
        status: error.status || null,
        retryAt,
        failureCount,
      });
    }
  } finally {
    refreshing = false;
    updateTray();
    const data = snapshot();
    send("quotes:updated", data);
    send("status:updated", { refreshing: false, lastUpdated, nextRefreshAt: nextAutomaticRefreshAt, errors: quoteErrors.size });
  }
  return snapshot();
}

function advanceAnimation() {
  const tickMs = MOTION_INTERVALS[settings.motionSpeed] || MOTION_INTERVALS.classic;
  const items = displayItems();
  if (!items.length) return;
  const alertTakeover = triggeredAlerts().length > 0;
  let render = alertTakeover;
  if (!alertTakeover && settings.displayMode === "tape") {
    // The DeskBand owns the high-frequency tape clock. Electron only republishes
    // the strip when its content, theme, or exact native dimensions change.
    render = true;
  } else if (animation.inTransition) {
    animation.transitionStep += 1;
    render = true;
    if (animation.transitionStep >= animation.transitionSteps) {
      animation.itemIndex = animation.nextItemIndex;
      animation.nextItemIndex = (animation.itemIndex + 1) % items.length;
      animation.inTransition = false;
      animation.transitionStep = 0;
      animation.holdRemainingMs = settings.holdSeconds * 1000;
      settleTransitionPreview(animation);
      currentIndex = items[animation.itemIndex]?.symbolIndex || 0;
      const item = items[animation.itemIndex];
      const symbol = item?.symbol || currentSymbol();
      writeDeskBandState(symbol, quotes.get(symbol), failureMessage(quoteErrors.get(symbol)), item?.alertActive ? item.alertId : null);
      if (tray) updateTrayMetadata();
    }
  } else if (animation.previewPending) {
    const requestedTransition = consumeTransitionPreviewTick(animation, tickMs);
    if (requestedTransition) {
      beginTransition(requestedTransition);
      render = true;
    }
  } else {
    animation.holdRemainingMs -= tickMs;
    if (animation.holdRemainingMs <= 0) {
      beginTransition(settings.transition);
      render = true;
    }
  }
  if (settings.pulseOnUpdate && Date.now() < animation.pulseUntil) render = true;
  if (render) queueDeskBandFrame();
}

function beginTransition(transition) {
  animation.activeTransition = transition;
  animation.transitionSteps = TRANSITION_STEPS[transition] || 1;
  animation.inTransition = true;
  animation.transitionStep = transition === "instant" ? animation.transitionSteps : 1;
}

function scheduleAnimation() {
  const tickMs = settings.displayMode === "tape"
    ? NATIVE_TAPE_SYNC_MS
    : MOTION_INTERVALS[settings.motionSpeed] || MOTION_INTERVALS.classic;
  animationTimer = setTimeout(() => {
    advanceAnimation();
    scheduleAnimation();
  }, tickMs);
}

function startTimers() {
  if (animationTimer) clearTimeout(animationTimer);
  resetAnimation();
  scheduleAnimation();
  restartRefreshTimer();
}

function restartRefreshTimer() {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = null;
  if (settings.updatesPaused) {
    nextAutomaticRefreshAt = null;
    return;
  }
  const intervalMs = settings.refreshMinutes * 60_000;
  nextAutomaticRefreshAt = nextCadenceAt({
    now: Date.now(),
    anchor: automaticRefreshStartedAt + automaticRefreshJitterMs,
    intervalMs,
  });
  refreshTimer = setTimeout(() => {
    refreshTimer = null;
    restartRefreshTimer();
    send("status:updated", { refreshing, lastUpdated, nextRefreshAt: nextAutomaticRefreshAt, errors: quoteErrors.size });
    void refreshQuotes();
  }, Math.max(0, nextAutomaticRefreshAt - Date.now()));
}

function showWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) createWindow();
  showFromTray(mainWindow);
}

function createWindow(showOnReady = true) {
  const dark = settings.theme === "dark" || (settings.theme === "system" && nativeTheme.shouldUseDarkColors);
  mainWindow = new BrowserWindow({
    width: 900,
    height: 660,
    minWidth: 900,
    minHeight: 660,
    show: false,
    skipTaskbar: !showOnReady,
    title: "WinTicker",
    backgroundColor: dark ? "#080d19" : "#f4f7fb",
    icon: windowIcon(),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  mainWindow.removeMenu();
  mainWindow.loadFile(path.join(__dirname, "..", "src", "index.html"));
  mainWindow.webContents.on("context-menu", (_event, parameters) => {
    const template = editContextMenuTemplate(parameters);
    if (template.length) Menu.buildFromTemplate(template).popup({ window: mainWindow });
  });
  mainWindow.once("ready-to-show", () => {
    if (showOnReady) mainWindow.show();
  });
  mainWindow.on("close", (event) => {
    if (!quitting) {
      event.preventDefault();
      hideToTray(mainWindow);
    }
  });
  mainWindow.on("minimize", (event) => {
    event.preventDefault();
    hideToTray(mainWindow);
  });
  mainWindow.on("closed", () => { mainWindow = null; });
}

function applyLoginSetting() {
  if (process.platform !== "win32") return;
  app.setLoginItemSettings(buildLoginItemSettings({
    launchAtLogin: settings.launchAtLogin,
    executablePath: process.execPath,
    projectPath: path.resolve(__dirname, ".."),
    isPackaged: app.isPackaged,
  }));
}

async function setSymbolVisibility(rawSymbol, visible) {
  const symbol = String(rawSymbol || "").trim().toUpperCase();
  if (!settings.symbols.includes(symbol)) throw new Error("Save this instrument before changing its visibility.");
  const hidden = new Set(settings.hiddenSymbols || []);
  const wasVisible = !hidden.has(symbol);
  const shouldBeVisible = visible === true;
  if (wasVisible === shouldBeVisible) return snapshot();
  if (shouldBeVisible) hidden.delete(symbol);
  else hidden.add(symbol);

  settings = normalizeSettings({ ...settings, hiddenSymbols: [...hidden] });
  stopProviderStreams();
  currentIndex = 0;
  nextQuoteRefreshAt.delete(symbol);
  quoteFailureCounts.delete(symbol);
  if (!shouldBeVisible) {
    quoteErrors.delete(symbol);
    alerts.filter((alert) => alert.symbol === symbol).forEach((alert) => closeAlertNotification(alert.id));
  }
  persistSettings();
  startTimers();
  updateTray();
  if (shouldBeVisible) await refreshQuotes();
  startProviderStream();
  const data = snapshot();
  send("quotes:updated", data);
  return data;
}

function setDisplayMode(mode) {
  if (!["rotate", "tape"].includes(mode)) return snapshot();
  const next = normalizeSettings({ ...settings, displayMode: mode });
  if (next.displayMode === settings.displayMode) return snapshot();
  settings = next;
  persistSettings();
  startTimers();
  updateTray();
  const data = snapshot();
  send("quotes:updated", data);
  return data;
}

async function setUpdatesPaused(paused) {
  const nextPaused = paused === true;
  if (settings.updatesPaused === nextPaused) return snapshot();
  settings = normalizeSettings({ ...settings, updatesPaused: nextPaused });
  persistSettings();
  if (nextPaused) {
    stopProviderStreams();
    if (marketStatusTimer) clearTimeout(marketStatusTimer);
    marketStatusTimer = null;
  }
  startTimers();
  updateTray();
  if (!nextPaused) {
    await refreshQuotes({ force: true });
    startProviderStream();
  }
  const data = snapshot();
  send("quotes:updated", data);
  send("status:updated", { refreshing: false, lastUpdated, nextRefreshAt: nextAutomaticRefreshAt, errors: quoteErrors.size });
  return data;
}

function registerIpc() {
  ipcMain.handle("app:get-version", () => app.getVersion());
  ipcMain.handle("app:check-for-updates", () => checkForUpdates(app.getVersion()));
  ipcMain.handle("app:open-external", async (_event, rawUrl) => {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:" || url.hostname !== "github.com") throw new Error("This link is not allowed.");
    await shell.openExternal(url.toString());
  });
  ipcMain.handle("app:bootstrap", () => snapshot());
  ipcMain.handle("quotes:refresh", () => refreshQuotes({ force: true }));
  ipcMain.handle("instruments:search", (_event, query) => searchYahooInstruments(query));
  ipcMain.handle("credentials:save-alpaca", async (_event, input = {}) => {
    const credentials = {
      keyId: String(input.keyId || "").trim(),
      secretKey: String(input.secretKey || "").trim(),
    };
    if (credentials.keyId.length < 8 || credentials.secretKey.length < 16) {
      throw new Error("Enter the complete Alpaca API Key ID and Secret Key.");
    }
    await verifyAlpacaCredentials(credentials);
    await persistAlpacaCredentials(credentials);
    clearProviderMarketStatus("alpaca");
    if (settings.dataProvider === "alpaca") {
      stopAlpacaStream();
      quotes.clear();
      quoteErrors.clear();
      nextQuoteRefreshAt.clear();
      quoteFailureCounts.clear();
      await refreshQuotes({ force: true });
    }
    return snapshot();
  });
  ipcMain.handle("credentials:clear-alpaca", () => {
    stopAlpacaStream();
    clearAlpacaCredentials();
    clearProviderMarketStatus("alpaca");
    if (settings.dataProvider === "alpaca") {
      quotes.clear();
      nextQuoteRefreshAt.clear();
      for (const symbol of visibleSymbols()) {
        quoteErrors.set(symbol, { message: "Alpaca credentials are not configured.", status: null, retryAt: null, failureCount: 0 });
      }
      updateTray();
    }
    const data = snapshot();
    send("quotes:updated", data);
    return data;
  });
  ipcMain.handle("credentials:save-finnhub", async (_event, input = {}) => {
    const apiKey = String(input.apiKey || "").trim();
    if (apiKey.length < 12) throw new Error("Enter the complete Finnhub API key.");
    await verifyFinnhubApiKey(apiKey);
    await persistFinnhubApiKey(apiKey);
    clearProviderMarketStatus("finnhub");
    if (settings.dataProvider === "finnhub") {
      stopFinnhubStream();
      quotes.clear();
      quoteErrors.clear();
      nextQuoteRefreshAt.clear();
      quoteFailureCounts.clear();
      await refreshQuotes({ force: true });
    }
    return snapshot();
  });
  ipcMain.handle("credentials:clear-finnhub", () => {
    stopFinnhubStream();
    clearFinnhubApiKey();
    clearProviderMarketStatus("finnhub");
    if (settings.dataProvider === "finnhub") {
      quotes.clear();
      nextQuoteRefreshAt.clear();
      quoteFailureCounts.clear();
      for (const symbol of visibleSymbols()) {
        quoteErrors.set(symbol, { message: "Finnhub API key is not configured.", status: null, retryAt: null, failureCount: 0 });
      }
      updateTray();
    }
    const data = snapshot();
    send("quotes:updated", data);
    return data;
  });
  ipcMain.handle("alerts:save", (_event, input = {}) => {
    const symbol = String(input.symbol || "").trim().toUpperCase();
    if (!settings.symbols.includes(symbol)) throw new Error("Save this instrument in the watchlist before creating an alert.");
    const existing = alerts.find((alert) => alert.id === input.id) || null;
    const now = new Date().toISOString();
    const candidate = normalizeAlert({
      id: existing?.id || `alert-${randomUUID()}`,
      symbol,
      type: input.type,
      threshold: input.threshold,
      status: "armed",
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    });
    if (!candidate) throw new Error("Enter a valid positive alert target.");
    const quote = quotes.get(symbol);
    if (!quote) throw new Error("Wait for a valid quote before creating an alert.");
    if (conditionMet(candidate, quote)) throw new Error("That target is already met. Choose a future crossing target.");
    alerts = existing
      ? alerts.map((alert) => alert.id === existing.id ? candidate : alert)
      : [...alerts, candidate];
    closeAlertNotification(candidate.id);
    persistAlerts();
    resetAnimation();
    updateTray();
    const data = snapshot();
    send("alerts:updated", data);
    return data;
  });
  ipcMain.handle("alerts:set-status", (_event, id, status) => {
    if (!ALERT_ID_PATTERN.test(String(id || "")) || !["armed", "disabled", "acknowledged"].includes(status)) {
      throw new Error("Invalid alert update.");
    }
    const existing = alerts.find((alert) => alert.id === id);
    if (!existing) return snapshot();
    if (status === "armed" && conditionMet(existing, quotes.get(existing.symbol))) {
      throw new Error("This condition is currently met. Wait for it to clear or edit the target before rearming.");
    }
    const result = updateAlertStatus(alerts, id, status);
    alerts = result.alerts;
    if (status !== "triggered") closeAlertNotification(id);
    persistAlerts();
    resetAnimation();
    updateTray();
    const data = snapshot();
    send("alerts:updated", data);
    return data;
  });
  ipcMain.handle("alerts:delete", (_event, id) => {
    if (!ALERT_ID_PATTERN.test(String(id || ""))) throw new Error("Invalid alert identifier.");
    alerts = alerts.filter((alert) => alert.id !== id);
    closeAlertNotification(id);
    persistAlerts();
    resetAnimation();
    updateTray();
    const data = snapshot();
    send("alerts:updated", data);
    return data;
  });
  ipcMain.handle("alerts:acknowledge", (_event, id) => acknowledgeAlert(id));
  ipcMain.handle("symbols:set-visibility", (_event, rawSymbol, visible) => setSymbolVisibility(rawSymbol, visible));
  ipcMain.handle("window:hide", () => {
    hideToTray(mainWindow);
  });
  ipcMain.handle("settings:save", async (_event, input) => {
    const previous = settings;
    const next = normalizeSettings({ ...input, useAppBar: requiresAppBar() ? true : input?.useAppBar });
    const symbolsChanged = previous.symbols.join("\0") !== next.symbols.join("\0");
    const visibilityChanged = previous.hiddenSymbols.join("\0") !== next.hiddenSymbols.join("\0");
    const providerChanged = previous.dataProvider !== next.dataProvider;
    const refreshRequired = previous.showExtendedHours !== next.showExtendedHours
      || symbolsChanged
      || providerChanged;
    const resetRequired = symbolsChanged
      || visibilityChanged
      || providerChanged
      || previous.displayMode !== next.displayMode
      || previous.metricSequence !== next.metricSequence;
    const transitionChanged = previous.transition !== next.transition;
    const refreshIntervalChanged = previous.refreshMinutes !== next.refreshMinutes;
    const holdChanged = previous.holdSeconds !== next.holdSeconds;
    settings = next;
    if (providerChanged || ((symbolsChanged || visibilityChanged) && ["alpaca", "finnhub"].includes(settings.dataProvider))) stopProviderStreams();
    if (providerChanged) {
      clearProviderMarketStatus();
      quotes.clear();
      quoteErrors.clear();
      nextQuoteRefreshAt.clear();
      quoteFailureCounts.clear();
      lastUpdated = null;
    }
    if (symbolsChanged) {
      const removedAlerts = alerts.filter((alert) => !settings.symbols.includes(alert.symbol));
      removedAlerts.forEach((alert) => closeAlertNotification(alert.id));
      alerts = alerts.filter((alert) => settings.symbols.includes(alert.symbol));
      if (removedAlerts.length) persistAlerts();
    }
    const visible = new Set(visibleSymbols());
    for (const symbol of [...nextQuoteRefreshAt.keys()]) {
      if (!visible.has(symbol)) nextQuoteRefreshAt.delete(symbol);
    }
    for (const symbol of [...quoteFailureCounts.keys()]) {
      if (!visible.has(symbol)) quoteFailureCounts.delete(symbol);
    }
    for (const symbol of [...quoteErrors.keys()]) {
      if (!visible.has(symbol)) quoteErrors.delete(symbol);
    }
    if (visibilityChanged) {
      alerts.filter((alert) => !visible.has(alert.symbol)).forEach((alert) => closeAlertNotification(alert.id));
    }
    if (refreshIntervalChanged) {
      const now = Date.now();
      for (const [symbol, quote] of quotes) {
        if (!visible.has(symbol)) continue;
        nextQuoteRefreshAt.set(symbol, nextProviderRefreshAt(quote, {
          now,
          refreshMinutes: settings.refreshMinutes,
          showExtendedHours: settings.showExtendedHours,
        }));
      }
    }
    currentIndex = Math.min(currentIndex, visible.size - 1);
    persistSettings();
    applyLoginSetting();
    syncAppBarMode();
    if (resetRequired) {
      startTimers();
    } else {
      if (refreshIntervalChanged) restartRefreshTimer();
      if (holdChanged && !animation.inTransition && !animation.previewPending) {
        animation.holdRemainingMs = settings.holdSeconds * 1000;
      }
      if (transitionChanged && settings.displayMode === "rotate") {
        requestTransitionPreview(animation, settings.transition);
      }
    }
    updateTray();
    if (refreshRequired) await refreshQuotes({ force: true });
    else if (visibilityChanged) await refreshQuotes();
    if (visibilityChanged) startProviderStream();
    return snapshot();
  });
}

app.on("second-instance", async (_event, commandLine) => {
  const alertId = commandLineAlertId(commandLine);
  if (alertId) acknowledgeAlert(alertId);
  else if (!await handleNativeCommand(commandLine) && !shouldStartHidden(commandLine)) showWindow();
});
app.on("before-quit", () => { quitting = true; stopProviderStreams(); stopAppBar(); });
app.on("window-all-closed", () => {
  // WinTicker keeps running in the Windows taskbar and notification area.
});

app.whenReady().then(async () => {
  loadSettings();
  ensureInstrumentMetadata();
  await restoreProviderCredentials();
  loadAlerts();
  registerIpc();
  ensureNotificationShortcut();
  if (process.platform === "win32") Notification.handleActivation(parseAlertActivation);
  applyLoginSetting();
  syncAppBarMode();
  writeDeskBandState(currentSymbol(), null, "Loading quote…");
  writeNativeMenuState();
  createWindow(!startHidden);
  startTimers();
  const startupAlertId = commandLineAlertId(process.argv);
  if (startupAlertId) acknowledgeAlert(startupAlertId);
  void refreshQuotes({ force: true });
  void hydrateInstrumentMetadata();
});
