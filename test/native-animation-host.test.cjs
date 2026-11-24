const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const source = fs.readFileSync(path.join(__dirname, "..", "native", "WinTickerDeskBand.cs"), "utf8");
const installer = fs.readFileSync(path.join(__dirname, "..", "native", "DeskBandInstaller.cs"), "utf8");

test("native host and installer register the same assembly version", () => {
  const hostVersion = source.match(/AssemblyVersion\("([\d.]+)"\)/)?.[1];
  const installerVersion = installer.match(/AssemblyVersion = "([\d.]+)"/)?.[1];
  assert.equal(installerVersion, hostVersion);
  assert.match(installer, new RegExp(`AssemblyName = "WinTickerDeskBand, Version=${hostVersion.replaceAll(".", "\\.")}`));
});

test("native host polls animated frames without scaling their dot matrix", () => {
  assert.match(source, /refreshTimer\.Interval = 50/);
  assert.match(source, /DrawImageUnscaled\(renderedFrame, 0, 0\)/);
});

test("native host loads and decodes frames away from the Explorer UI thread", () => {
  assert.match(source, /ThreadPool\.QueueUserWorkItem/);
  // Results are handed back through the UI-thread refresh timer, not BeginInvoke,
  // which Explorer's taskbar thread does not reliably dispatch for the band.
  assert.doesNotMatch(source, /BeginInvoke\(\(MethodInvoker\)delegate/);
  assert.match(source, /Interlocked\.Exchange\(ref completedRefresh, result\)/);
  assert.match(source, /Interlocked\.CompareExchange\(ref refreshWorkerRunning, 1, 0\)/);
  assert.match(source, /refreshTimer\.Tick \+= delegate \{ DrainRefreshResult\(\); QueueRefreshState\(\); \}/);
  assert.doesNotMatch(source, /refreshTimer\.Tick \+= delegate \{ RefreshState\(\); \}/);
});

test("native host advances continuous tape one physical matrix column at a time", () => {
  assert.match(source, /animationTimer\.Interval = 16/);
  assert.match(source, /tapeOffsetCells = \(tapeOffsetCells \+ 1\) % cells/);
  assert.match(source, /int offset = \(tapeOffsetCells \* gridMetrics\.Pitch\) % tapeStrip\.Width/);
  assert.match(source, /InterpolationMode\.NearestNeighbor/);
  assert.match(source, /DrawImageUnscaled\(matrixBackground, 0, 0\);\s*DrawTape\(g\);/s);
  assert.doesNotMatch(source, /ClientSize\.Height >= 36 \? 4 : 3/);
  assert.doesNotMatch(source, /DrawMatrixBackground/);
});

test("native host consumes the renderer grid manifest without recalculating geometry", () => {
  assert.match(source, /winticker-grid-/);
  assert.match(source, /GridMetrics\.Load\(gridManifestPath, request\.Width, request\.Height\)/);
  assert.match(source, /stripWidth % Pitch == 0/);
  assert.match(source, /matrixBackground\.Width == ClientSize\.Width/);
});

test("native host preserves tape progress when a strip is refreshed", () => {
  assert.match(source, /bool preserveOffset = tapeStrip != null && nextPath == tapeStripPath/);
  assert.match(source, /tapeOffsetCells = preserveOffset \? tapeOffsetCells % nextCells : 0/);
});

test("native host freezes frame presentation while hover pause is enabled", () => {
  assert.match(source, /hovered && quote\.PauseOnHover/);
  assert.match(source, /PauseOnHover = parts\.Length > 13 && parts\[13\] == "1"/);
});
