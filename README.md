# TickerPin

TickerPin is a Windows 10 DeskBand that rotates one stock quote every five seconds without requiring an account. It starts with five symbols—AAPL, MSFT, NVDA, AMZN and GOOGL—and retrieves public market data from Yahoo Finance. Electron provides the settings window, quote producer and reloadable visual renderer. A minimal native x64 DeskBand only hosts the generated frame inside the taskbar.

## Run locally

```powershell
npm install
npm run deskband:install
npm start
```

The first installation displays a Windows confirmation asking whether to add the TickerPin toolbar. Accept it once. Restarting TickerPin does not register the toolbar again or request another confirmation. Re-running the installer while the band is visible preserves its current visibility and stages the updated native DLL for the next Explorer session.

Closing or minimizing the settings window removes it from the taskbar while the native DeskBand keeps showing the rotating quote. Click the band to reopen settings. Extended-hours points and shading are enabled by default and can be disabled in settings; the optional `TickerPin` label is disabled by default.

The stable native host reads `deskband-frame-light.png` or `deskband-frame-dark.png` from `%LOCALAPPDATA%\TickerPin`. Electron regenerates both frames whenever the quote rotates or settings change. Visual updates therefore require only a TickerPin restart; they do not require unloading the DeskBand from Explorer.

## Development

```powershell
npm test
npm run check
```

Quotes may be delayed or unavailable and are provided for informational purposes only. TickerPin is not affiliated with or endorsed by Yahoo.
