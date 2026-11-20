# TickerPin

TickerPin is a Windows 10 DeskBand that rotates one stock quote every five seconds without requiring an account. It starts with five symbols—AAPL, MSFT, NVDA, AMZN and GOOGL—and retrieves public market data from Yahoo Finance. Electron provides the settings window, quote producer and reloadable visual renderer. A minimal native x64 DeskBand only hosts the generated frame inside the taskbar.

## Run locally

```powershell
npm install
npm run deskband:install
npm start
```

The first installation displays a Windows confirmation asking whether to add the TickerPin toolbar. Accept it once. Restarting TickerPin does not register the toolbar again or request another confirmation. Re-running the installer while the band is visible preserves its current visibility and stages the updated native DLL for the next Explorer session.

Closing or minimizing the application window removes it from the taskbar while the native DeskBand keeps showing the rotating quote. Click the band to reopen the application. Its gear button opens an ADB Device Suite-style Settings modal; changes there are saved immediately. The ticker uses Matrix Sans Screen by default and Matrix Sans Print can be selected in settings. A colored, dot-matrix triangle marks an upward, downward or unchanged session; percentage change is shown by default and can be replaced with the current price. Extended-hours points and shading are enabled by default and can be disabled; the optional `TickerPin` label is disabled by default.

The stable native host publishes its exact client width, height and DPI in `%LOCALAPPDATA%\TickerPin\deskband-metrics.txt`, then reads a matching `deskband-frame-light.png` or `deskband-frame-dark.png`. Electron regenerates both transparent frames whenever the quote rotates or settings change. Frames are rendered at the native surface size, and the host composites them over Explorer at 1:1 with no interpolation. Visual updates therefore require only a TickerPin restart.

The bundled Matrix Sans Screen and Matrix Sans Print font files are distributed under the SIL Open Font License 1.1; its text is included at `assets/fonts/OFL-MatrixSans.txt`.

## Development

```powershell
npm test
npm run check
```

Quotes may be delayed or unavailable and are provided for informational purposes only. TickerPin is not affiliated with or endorsed by Yahoo.
