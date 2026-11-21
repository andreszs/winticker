# WinTicker

WinTicker is a Windows 10 DeskBand that presents live stock quotes without requiring an account. It starts with five symbols—AAPL, MSFT, NVDA, AMZN and GOOGL—and retrieves public market data from Yahoo Finance. Electron provides the settings window, quote producer and reloadable visual renderer. A minimal native x64 DeskBand only hosts the generated frame inside the taskbar.

## Run locally

```powershell
npm install
npm run deskband:install
npm start
```

The first installation displays a Windows confirmation asking whether to add the WinTicker toolbar. Accept it once. Restarting WinTicker does not register the toolbar again or request another confirmation. Re-running the installer while the band is visible preserves its current visibility and stages the updated native DLL for the next Explorer session.

Closing or minimizing the application window removes it from the taskbar while the native DeskBand keeps showing the market display. Click the band to reopen the application. WinTicker starts silently with Windows by default; this can be disabled under Settings without affecting manual launches. Its gear button opens an ADB Device Suite-style Settings modal; changes there are saved immediately. The matching 32-pixel status bar shows live refresh timing, the installed version and a repository link; clicking the version checks the latest GitHub release and exposes its download page when an update is available. Instruments are added through a Yahoo Finance search picker with live popular results and separate stock, ETF, index, currency and cryptocurrency filters; clicking a tracked symbol opens the same picker to replace it. The numbered tile on each watchlist row becomes a drag handle on hover, supports `Alt+Up` and `Alt+Down`, and the header can sort the current list A–Z before saving. The ticker uses Matrix Sans Screen by default and Matrix Sans Print can be selected in settings. Colored dot-matrix triangles mark upward, downward and unchanged sessions.

The bell on each saved watchlist row manages one-shot price and daily-percentage alerts. An alert disarms after its first trigger while its configuration remains available for manual rearming. While the condition remains true, WinTicker temporarily pins the affected quote, replaces its companion with a dot-matrix bell, and alternates amber and cyan; clicking the DeskBand acknowledges the displayed alert. Windows notifications provide a second signal and are automatically removed when an alert is acknowledged or its condition clears. Alerts are evaluated only when a fresh quote is successfully received, so their effective latency is the configured quote-refresh interval.

The display can rotate cards or run every quote as a continuous tape. By default, a large dot-matrix pictogram beside each quote represents Yahoo Finance's `marketState`: regular, pre-pre-market, pre-market, after-hours, post-post-market or closed. Cryptocurrency and other explicitly continuous instruments omit the pictogram. An explicit preview toggle can temporarily assign those six visual states across the watchlist while prices and refresh scheduling remain live. The quote companion can instead show the price chart or nothing at all, and that choice is honored identically by rotating cards and Continuous Tape. Tape always separates quotes with blank matrix space and groups multi-value sequences after one symbol and one direction indicator instead of repeating the quote. Price direction remains independently encoded by the green, red or neutral triangle and metric. Rotation supports instant changes, vertical push, column wipe and deterministic dot dissolve; every movement advances by complete matrix rows or columns. Selecting a different transition queues an immediate demonstration after a short settling pause; an animation already in progress is always allowed to finish first. Motion speed, hold time, direction, transition scope, companion display, graph behavior, metric sequence, hover pause and update pulse are configurable. Matrix brightness remains at its standard intensity. Market essentials includes percentage, price, absolute change and volume. Extended-hours points and shading are enabled by default and can be disabled; the optional `WT` label is disabled by default.

The stable native host publishes its exact client width, height, DPI and taskbar theme in `%LOCALAPPDATA%\WinTicker\winticker-metrics.txt`, then reads a matching `winticker-frame-light.png` or `winticker-frame-dark.png`. The reloadable Electron renderer coalesces animation work and atomically replaces only the latest native-size frame; intermediate work is discarded when rendering falls behind. The host composites frames over Explorer at 1:1 with no interpolation. The inactive dot lattice never moves: animation changes only the state and discrete intensity of fixed cells.

The bundled Matrix Sans Screen and Matrix Sans Print font files are distributed under the SIL Open Font License 1.1; its text is included at `assets/fonts/OFL-MatrixSans.txt`.

## Development

```powershell
npm test
npm run check
```

Quotes may be delayed or unavailable and are provided for informational purposes only. WinTicker is not affiliated with or endorsed by Yahoo.

Automatic quote refreshes follow each instrument's reported trading session. Open markets and cryptocurrencies use a selectable 1, 2, 3, 5 or 10 minute interval, while closed securities and currencies back off until a known session boundary or an infrequent safety check. The watchlist is always capped at ten symbols; the settings panel reports the approximate Yahoo request rate and recommends two minutes for six to ten symbols without forbidding one-minute monitoring. Manual refreshes query every tracked instrument that is not inside an active failure backoff.

Each launch assigns automatic refreshes a fixed random phase of up to 59 seconds after the configured interval, so installations do not synchronize on the same wall-clock second; the initial startup refresh remains immediate. Network failures back off independently per symbol at 1×, 2×, 4× and so on, with the exponential component capped at one hour. A server-provided `Retry-After` value is always treated as the minimum wait, even when it exceeds that cap, and manual refreshes do not bypass an active failure backoff.

Failed symbols retain their last valid quote in the main window while showing the HTTP or network error and a live retry countdown. The DeskBand renders the affected symbol with an amber dot-matrix warning and `ERR <status>` or `DATA ERR`; its tooltip preserves the full provider message. Successful recovery clears the warning and resets that symbol's backoff.
