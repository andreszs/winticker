# WinTicker

WinTicker is a Windows 10 DeskBand that presents live market quotes. It starts with a mixed watchlist—the S&P 500 (`^GSPC`), Nasdaq Composite (`^IXIC`) and Dow Jones (`^DJI`) indices, AAPL, NVDA, MSFT and AMZN, Bitcoin and Ether (`BTC-USD`, `ETH-USD`), EUR/USD (`EURUSD=X`) and gold futures (`GC=F`)—so the ticker keeps moving when US exchanges are closed, and can route traditional instruments and cryptocurrencies through different providers. Yahoo Finance, Alpaca and Finnhub are available for traditional instruments; Binance, Alpaca and Yahoo Finance are available for crypto. Electron provides the settings window, quote producer and reloadable visual renderer. A minimal native x64 DeskBand only hosts the generated frame inside the taskbar.

## Screenshots

The watchlist shows each instrument with its live price and daily change:

![WinTicker watchlist with live prices and daily change](docs/screenshots/watchlist.png)

Settings are grouped into five sections.

**Data & providers** — independent sources for traditional instruments and cryptocurrencies:

![Data & providers settings](docs/screenshots/settings-data-providers.png)

**Ticker & placement** — where the ticker lives and how quotes move:

![Ticker & placement settings](docs/screenshots/settings-ticker-placement.png)

**Content** — the values each quote shows on the ticker:

![Content settings](docs/screenshots/settings-content.png)

**Appearance** — theme, transition, speed and scroll direction:

![Appearance settings](docs/screenshots/settings-appearance.png)

**Behavior & startup** — launch with Windows, pause on hover and update pulse:

![Behavior & startup settings](docs/screenshots/settings-behavior-startup.png)

## Run locally

```powershell
npm install
npm run deskband:install
npm start
```

The first installation displays a Windows confirmation asking whether to add the WinTicker toolbar. Accept it once. Restarting WinTicker does not register the toolbar again or request another confirmation. Re-running the installer while the band is visible preserves its current visibility and stages the updated native DLL for the next Explorer session.

When the installer runs elevated, which is always the case for an administrator with User Account Control turned off, it registers the band for all users under `HKLM` instead of `HKCU`. Without UAC, Explorer itself runs elevated, and Windows ignores per-user COM registrations in elevated processes: a per-user band would still be listed under **Toolbars** but would never load.

Closing or minimizing the application window removes it from the taskbar while the native DeskBand keeps showing the market display. Click the band to reopen the application. WinTicker starts silently with Windows by default; this can be disabled under Settings without affecting manual launches. Its gear button opens a wide, two-pane Settings modal with a fixed section navigator; changes there are saved immediately. The matching 32-pixel status bar shows live refresh timing, the installed version and a repository link; clicking the version checks the latest GitHub release and exposes its download page when an update is available. Instruments are added through a Yahoo Finance search picker with live popular results and separate stock, ETF, index, currency and cryptocurrency filters; clicking a tracked symbol opens the same picker to replace it. Adding, replacing, removing, sorting, or dragging an instrument saves the watchlist automatically. A subtle borderless drag handle appears at the left edge of each row on hover or keyboard focus, supports `Alt+Up` and `Alt+Down`, and the header can sort the current list A–Z. The ticker uses Matrix Sans Screen by default and Matrix Sans Print can be selected in settings. Colored dot-matrix triangles mark upward, downward and unchanged sessions.

The bell on each saved watchlist row manages one-shot price and daily-percentage alerts. An alert disarms after its first trigger while its configuration remains available for manual rearming. While the condition remains true, WinTicker temporarily pins the affected quote, replaces its companion with a dot-matrix bell, and alternates amber and cyan; clicking the DeskBand acknowledges the displayed alert. Windows notifications provide a second signal and are automatically removed when an alert is acknowledged or its condition clears. Alerts are evaluated on every live WebSocket update when the selected provider supports streaming, and on each successful polling refresh otherwise.

The display can rotate cards or run every quote as a continuous tape. The watchlist can be sorted alphabetically or by instrument type (stocks, ETFs, indices, currencies, crypto and futures), with alphabetical order inside every type. **Reset to defaults** replaces the list with the first-run watchlist after a confirmation. A permanent dot-matrix pictogram beside every quote represents the provider's trading-session state when available: regular, pre-pre-market, pre-market, after-hours, post-post-market or closed. Unknown provider states use an explicit unknown-state pictogram instead of leaving an empty gap. Alerts and quote errors temporarily replace the market-state pictogram with their higher-priority indicators. Tape always separates quotes with blank matrix space and groups multi-value sequences after one symbol and one direction indicator instead of repeating the quote. Price direction remains independently encoded by the green, red or neutral triangle and metric. Rotation supports instant changes, vertical push, column wipe and deterministic dot dissolve; every movement advances by complete matrix rows or columns. Selecting a different transition queues an immediate demonstration after a short settling pause; an animation already in progress is always allowed to finish first. Motion speed, hold time, direction, transition scope, metric sequence, hover pause and update pulse are configurable. Matrix brightness remains at its standard intensity. Market essentials includes percentage, price, absolute change and volume. Extended-hours prices are enabled by default and can be disabled; the optional `WT` label is disabled by default.

The stable native host publishes its exact client width, height, DPI and taskbar theme in `%LOCALAPPDATA%\WinTicker\winticker-metrics.txt`, then reads a matching `winticker-frame-light.png` or `winticker-frame-dark.png`. The reloadable Electron renderer coalesces animation work and atomically replaces only the latest native-size frame; intermediate work is discarded when rendering falls behind. The host composites frames over Explorer at 1:1 with no interpolation. The inactive dot lattice never moves: animation changes only the state and discrete intensity of fixed cells.

The bundled Matrix Sans Screen and Matrix Sans Print font files are distributed under the SIL Open Font License 1.1; its text is included at `assets/fonts/OFL-MatrixSans.txt`.

## Install

Download `WinTicker-Setup-<version>.exe` from the [latest release](https://github.com/andreszs/winticker/releases/latest) and run it. It installs for the current user, without administrator rights. On Windows 10 it adds the WinTicker toolbar to the taskbar, and Windows asks once to confirm it (with User Account Control turned off, the toolbar is registered for all users, because an elevated Explorer ignores per-user registrations); on Windows 11, which no longer supports taskbar toolbars, WinTicker uses the top AppBar instead. The installer is not code-signed, so SmartScreen may ask for confirmation (**More info › Run anyway**). Uninstall it from Settings › Apps. WinTicker is also available from the Microsoft Store, which always uses the AppBar.

## Desktop installer build

```powershell
npm run installer:build
```

Requires [Inno Setup 6](https://jrsoftware.org/isinfo.php) (`winget install JRSoftware.InnoSetup`). It compiles the native helpers, packages the app with `electron-builder.desktop.config.cjs` into `dist\desktop\win-unpacked`, and compiles `installer\WinTicker.iss` into `dist\installer\WinTicker-Setup-<version>.exe`. Each version installs its own DeskBand assembly, because Explorer keeps a loaded one locked until it restarts.

## Microsoft Store build

```powershell
npm run store:build
```

`dist\WinTicker-<version>-x64.appx` is the unsigned package to upload to Partner Center; the Store signs it. The package identity in `electron-builder.config.cjs` comes from Partner Center → Product management → Product identity. For a local test, unpack the package and install it with `Add-AppxPackage -Register` on its manifest (Developer Mode).

MSIX virtualizes the registry and AppData, so Explorer could never load a DeskBand registered from the package. The Store edition therefore always uses the top AppBar with continuous tape, starts through the package startup task (Settings › Apps › Startup), and leaves updates to the Store instead of checking GitHub releases.

## Development

```powershell
npm test
npm run check
```

Quotes may be delayed or unavailable and are provided for informational purposes only. WinTicker is not affiliated with or endorsed by Yahoo, Binance, Alpaca or Finnhub.

Provider selection is independent for traditional instruments and cryptocurrencies, so a failure or restriction affecting one route does not stop the other. Alpaca uses its dedicated stock and crypto REST and WebSocket endpoints. Binance uses its public, keyless market-data REST API for snapshots and its public WebSocket feed for live crypto trades and 24-hour ticker updates. Alpaca, Binance and Finnhub streaming connections are preferred when available; they reconnect with capped exponential backoff and use REST snapshots to fill gaps. Yahoo Finance remains a polling-only integration.

Automatic REST refreshes follow each instrument's reported trading session and also act as periodic safety snapshots for live providers. Open markets and cryptocurrencies use a selectable 1, 2, 3, 5 or 10 minute interval, while closed securities and currencies back off until a known session boundary or an infrequent safety check. The watchlist has no artificial size cap. Yahoo polling uses at most six concurrent requests, while live providers stream continuously. Manual refreshes query every tracked instrument that is not inside an active failure backoff.

Each launch assigns automatic refreshes a fixed random phase of up to 59 seconds after the configured interval, so installations do not synchronize on the same wall-clock second; the initial startup refresh remains immediate. Network failures back off independently per symbol at 1×, 2×, 4× and so on, with the exponential component capped at one hour. A server-provided `Retry-After` value is always treated as the minimum wait, even when it exceeds that cap, and manual refreshes do not bypass an active failure backoff.

Failed symbols retain their last valid quote in the main window while showing the HTTP or network error and a live retry countdown. The DeskBand renders the affected symbol with an amber dot-matrix warning and `ERR <status>` or `DATA ERR`; its tooltip preserves the full provider message. Successful recovery clears the warning and resets that symbol's backoff.
