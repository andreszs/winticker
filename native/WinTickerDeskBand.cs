using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: ComVisible(false)]
[assembly: System.Reflection.AssemblyTitle("WinTicker DeskBand")]
[assembly: System.Reflection.AssemblyVersion("3.2.5.0")]

namespace WinTicker.Native
{
    internal static class HResults
    {
        internal const int S_OK = 0;
        internal const int S_FALSE = 1;
        internal const int E_FAIL = unchecked((int)0x80004005);
        internal const int E_INVALIDARG = unchecked((int)0x80070057);
        internal const int E_NOTIMPL = unchecked((int)0x80004001);
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct POINTL
    {
        public int x;
        public int y;
        public POINTL(int xValue, int yValue) { x = xValue; y = yValue; }
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct RECT
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct DESKBANDINFO
    {
        public uint dwMask;
        public POINTL ptMinSize;
        public POINTL ptMaxSize;
        public POINTL ptIntegral;
        public POINTL ptActual;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)]
        public string wszTitle;
        public uint dwModeFlags;
        public int crBkgnd;
    }

    [ComVisible(true)]
    [ComImport]
    [Guid("00000114-0000-0000-C000-000000000046")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IOleWindow
    {
        [PreserveSig] int GetWindow(out IntPtr phwnd);
        [PreserveSig] int ContextSensitiveHelp([MarshalAs(UnmanagedType.Bool)] bool fEnterMode);
    }

    [ComVisible(true)]
    [Guid("012DD920-7B26-11D0-8CA9-00A0C92DBFE8")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IDockingWindow : IOleWindow
    {
        [PreserveSig] new int GetWindow(out IntPtr phwnd);
        [PreserveSig] new int ContextSensitiveHelp([MarshalAs(UnmanagedType.Bool)] bool fEnterMode);
        [PreserveSig] int ShowDW([MarshalAs(UnmanagedType.Bool)] bool fShow);
        [PreserveSig] int CloseDW(uint dwReserved);
        [PreserveSig] int ResizeBorderDW(IntPtr prcBorder, [MarshalAs(UnmanagedType.IUnknown)] object punkToolbarSite, [MarshalAs(UnmanagedType.Bool)] bool fReserved);
    }

    [ComVisible(true)]
    [Guid("EB0FE172-1A3A-11D0-89B3-00A0C90A90AC")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IDeskBand : IDockingWindow
    {
        [PreserveSig] new int GetWindow(out IntPtr phwnd);
        [PreserveSig] new int ContextSensitiveHelp([MarshalAs(UnmanagedType.Bool)] bool fEnterMode);
        [PreserveSig] new int ShowDW([MarshalAs(UnmanagedType.Bool)] bool fShow);
        [PreserveSig] new int CloseDW(uint dwReserved);
        [PreserveSig] new int ResizeBorderDW(IntPtr prcBorder, [MarshalAs(UnmanagedType.IUnknown)] object punkToolbarSite, [MarshalAs(UnmanagedType.Bool)] bool fReserved);
        [PreserveSig] int GetBandInfo(uint dwBandID, uint dwViewMode, ref DESKBANDINFO pdbi);
    }

    [ComVisible(true)]
    [Guid("79D16DE4-ABEE-4021-8D9D-9169B261D657")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IDeskBand2 : IDeskBand
    {
        [PreserveSig] new int GetWindow(out IntPtr phwnd);
        [PreserveSig] new int ContextSensitiveHelp([MarshalAs(UnmanagedType.Bool)] bool fEnterMode);
        [PreserveSig] new int ShowDW([MarshalAs(UnmanagedType.Bool)] bool fShow);
        [PreserveSig] new int CloseDW(uint dwReserved);
        [PreserveSig] new int ResizeBorderDW(IntPtr prcBorder, [MarshalAs(UnmanagedType.IUnknown)] object punkToolbarSite, [MarshalAs(UnmanagedType.Bool)] bool fReserved);
        [PreserveSig] new int GetBandInfo(uint dwBandID, uint dwViewMode, ref DESKBANDINFO pdbi);
        [PreserveSig] int CanRenderComposited([MarshalAs(UnmanagedType.Bool)] out bool pfCanRenderComposited);
        [PreserveSig] int SetCompositionState([MarshalAs(UnmanagedType.Bool)] bool fCompositionEnabled);
        [PreserveSig] int GetCompositionState([MarshalAs(UnmanagedType.Bool)] out bool pfCompositionEnabled);
    }

    [ComVisible(true)]
    [Guid("FC4801A3-2BA9-11CF-A229-00AA003D7352")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IObjectWithSite
    {
        [PreserveSig] int SetSite([MarshalAs(UnmanagedType.IUnknown)] object pUnkSite);
        [PreserveSig] int GetSite(ref Guid riid, out IntPtr ppvSite);
    }

    [ComVisible(true)]
    [Guid("00000109-0000-0000-C000-000000000046")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IPersistStream
    {
        [PreserveSig] int GetClassID(out Guid pClassID);
        [PreserveSig] int IsDirty();
        [PreserveSig] int Load([MarshalAs(UnmanagedType.Interface)] IStream pStm);
        [PreserveSig] int Save([MarshalAs(UnmanagedType.Interface)] IStream pStm, [MarshalAs(UnmanagedType.Bool)] bool fClearDirty);
        [PreserveSig] int GetSizeMax(out long pcbSize);
    }

    [ComVisible(true)]
    [Guid("68284FAA-6A48-11D0-8C78-00C04FD918B4")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IInputObject
    {
        [PreserveSig] int UIActivateIO([MarshalAs(UnmanagedType.Bool)] bool fActivate, IntPtr pMsg);
        [PreserveSig] int HasFocusIO();
        [PreserveSig] int TranslateAcceleratorIO(IntPtr pMsg);
    }

    [ComVisible(true)]
    [Guid(WinTickerDeskBand.ClassId)]
    [ClassInterface(ClassInterfaceType.None)]
    public sealed class WinTickerDeskBand : UserControl, IDeskBand2, IObjectWithSite, IPersistStream, IInputObject
    {
        public const string ClassId = "8B9C6CF8-6F58-4B55-8E7D-3F74E0D6A1C2";
        private const uint DBIM_MINSIZE = 0x0001;
        private const uint DBIM_MAXSIZE = 0x0002;
        private const uint DBIM_INTEGRAL = 0x0004;
        private const uint DBIM_ACTUAL = 0x0008;
        private const uint DBIM_TITLE = 0x0010;
        private const uint DBIM_MODEFLAGS = 0x0020;
        private const uint DBIM_BKCOLOR = 0x0040;
        private const uint DBIMF_NOGRIPPER = 0x0800;
        private const uint DBIMF_NOMARGINS = 0x2000;
        private const int GWL_STYLE = -16;
        private const int WS_CHILD = 0x40000000;
        private const int WS_VISIBLE = 0x10000000;

        private object site;
        private bool compositionEnabled;
        private readonly System.Windows.Forms.Timer refreshTimer;
        private readonly System.Windows.Forms.Timer animationTimer;
        private readonly ToolTip toolTip;
        private readonly string statePath;
        private readonly string frameDirectory;
        private readonly string metricsPath;
        private readonly string menuStatePath;
        private string rawState = String.Empty;
        private string rawMetrics = String.Empty;
        private QuoteState quote = QuoteState.Loading();
        private bool lightTaskbar;
        private bool hovered;
        private Bitmap renderedFrame;
        private DateTime renderedFrameWriteTime;
        private string renderedFramePath = String.Empty;
        private Bitmap tapeStrip;
        private DateTime tapeStripWriteTime;
        private string tapeStripPath = String.Empty;
        private Bitmap matrixBackground;
        private DateTime matrixBackgroundWriteTime;
        private string matrixBackgroundPath = String.Empty;
        private GridMetrics gridMetrics;
        private bool pauseBlinkOn;
        private int tapeOffsetCells;
        private long nextTapeStep;
        private int refreshWorkerRunning;
        private RefreshResult completedRefresh;
        private ContextMenuStrip tickerMenu;
        private long nextThemeCheckTicks;
        private volatile bool shuttingDown;

        public WinTickerDeskBand()
        {
            Log("Constructor v" + typeof(WinTickerDeskBand).Assembly.GetName().Version
                + " in process " + Process.GetCurrentProcess().ProcessName + " (" + Process.GetCurrentProcess().Id + ")");
            AutoScaleMode = AutoScaleMode.None;
            DoubleBuffered = true;
            Margin = Padding.Empty;
            Padding = Padding.Empty;
            MinimumSize = new Size(285, 28);
            Size = new Size(335, 40);
            Cursor = Cursors.Hand;
            frameDirectory = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "WinTicker");
            statePath = Path.Combine(frameDirectory, "winticker-state.txt");
            metricsPath = Path.Combine(frameDirectory, "winticker-metrics.txt");
            menuStatePath = Path.Combine(frameDirectory, "winticker-menu.txt");
            toolTip = new ToolTip();
            refreshTimer = new System.Windows.Forms.Timer();
            refreshTimer.Interval = 50;
            refreshTimer.Tick += delegate { DrainRefreshResult(); QueueRefreshState(); };
            animationTimer = new System.Windows.Forms.Timer();
            animationTimer.Interval = 16;
            animationTimer.Tick += delegate { AdvanceTape(); AdvancePauseBlink(); };
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            base.OnPaint(e);
            Graphics g = e.Graphics;
            if (quote.DisplayMode == "tape" && tapeStrip != null && matrixBackground != null && gridMetrics != null
                && tapeStrip.Height == ClientSize.Height && matrixBackground.Width == ClientSize.Width
                && matrixBackground.Height == ClientSize.Height && gridMetrics.Matches(ClientSize.Width, ClientSize.Height, tapeStrip.Width))
            {
                g.CompositingMode = CompositingMode.SourceOver;
                g.DrawImageUnscaled(matrixBackground, 0, 0);
                DrawTape(g);
                DrawPauseIndicator(g);
                return;
            }
            if (renderedFrame != null && renderedFrame.Width == ClientSize.Width && renderedFrame.Height == ClientSize.Height)
            {
                g.CompositingMode = CompositingMode.SourceOver;
                int pauseWidth = PauseAreaWidth();
                if (quote.UpdatesPaused && pauseWidth > 0 && pauseWidth < ClientSize.Width)
                {
                    g.SetClip(new Rectangle(pauseWidth, 0, ClientSize.Width - pauseWidth, ClientSize.Height));
                    g.DrawImageUnscaled(renderedFrame, 0, 0);
                    g.ResetClip();
                    if (matrixBackground != null && matrixBackground.Width == ClientSize.Width && matrixBackground.Height == ClientSize.Height)
                    {
                        g.SetClip(new Rectangle(0, 0, pauseWidth, ClientSize.Height));
                        g.DrawImageUnscaled(matrixBackground, 0, 0);
                        g.ResetClip();
                    }
                }
                else g.DrawImageUnscaled(renderedFrame, 0, 0);
                DrawPauseIndicator(g);
                return;
            }
            LogLimited("placeholder", "Placeholder painted: client=" + ClientSize.Width + "x" + ClientSize.Height
                + " frame=" + (renderedFrame == null ? "null" : renderedFrame.Width + "x" + renderedFrame.Height)
                + " mode=" + quote.DisplayMode + " grid=" + (gridMetrics != null) + " bg=" + (matrixBackground != null));
            Color foreground = lightTaskbar ? Color.FromArgb(28, 34, 45) : Color.White;
            using (Font font = new Font("Segoe UI", 8.25f, FontStyle.Bold, GraphicsUnit.Point))
            {
                TextRenderer.DrawText(g, "WinTicker is starting…", font, ClientRectangle, foreground,
                    TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis);
            }
        }

        protected override void OnPaintBackground(PaintEventArgs e)
        {
            RECT bounds = new RECT { Left = 0, Top = 0, Right = ClientSize.Width, Bottom = ClientSize.Height };
            IntPtr hdc = IntPtr.Zero;
            try
            {
                hdc = e.Graphics.GetHdc();
                if (NativeMethods.DrawThemeParentBackground(Handle, hdc, ref bounds) == 0) return;
            }
            catch { }
            finally { if (hdc != IntPtr.Zero) e.Graphics.ReleaseHdc(hdc); }
            e.Graphics.Clear(lightTaskbar ? Color.FromArgb(245, 245, 245) : Color.FromArgb(24, 24, 24));
        }

        protected override void OnResize(EventArgs e)
        {
            base.OnResize(e);
            PublishMetrics();
            Invalidate();
        }

        protected override void OnMouseClick(MouseEventArgs e)
        {
            base.OnMouseClick(e);
            if (e.Button == MouseButtons.Left)
            {
                string arguments = quote.AlertActive && !String.IsNullOrWhiteSpace(quote.AlertId)
                    ? "--ack-alert=\"" + quote.AlertId.Replace("\"", String.Empty) + "\""
                    : String.Empty;
                LaunchSettings(arguments);
            }
        }

        private const int WM_CONTEXTMENU = 0x007B;

        // Right-clicks reach Explorer's taskbar as WM_CONTEXTMENU when the band
        // leaves it to DefWindowProc, which opened the native taskbar menu over
        // (and closed) WinTicker's own. Handle it here and stop it bubbling up.
        protected override void WndProc(ref Message m)
        {
            if (m.Msg == WM_CONTEXTMENU)
            {
                long position = m.LParam.ToInt64();
                int x = unchecked((short)(position & 0xFFFF));
                int y = unchecked((short)((position >> 16) & 0xFFFF));
                Point location = x == -1 && y == -1
                    ? new Point(ClientSize.Width / 2, ClientSize.Height / 2)
                    : PointToClient(new Point(x, y));
                try { ShowTickerMenu(location); }
                catch (Exception error) { LogLimited("menu", "Context menu failed: " + error); }
                m.Result = IntPtr.Zero;
                return;
            }
            base.WndProc(ref m);
        }

        protected override void OnMouseEnter(EventArgs e)
        {
            hovered = true;
            base.OnMouseEnter(e);
        }

        protected override void OnMouseLeave(EventArgs e)
        {
            hovered = false;
            base.OnMouseLeave(e);
            nextTapeStep = 0;
            QueueRefreshState();
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing)
            {
                shuttingDown = true;
                refreshTimer.Stop();
                animationTimer.Stop();
                refreshTimer.Dispose();
                animationTimer.Dispose();
                toolTip.Dispose();
                ReleaseTickerMenu();
                if (renderedFrame != null) renderedFrame.Dispose();
                if (tapeStrip != null) tapeStrip.Dispose();
                if (matrixBackground != null) matrixBackground.Dispose();
            }
            base.Dispose(disposing);
        }

        private void QueueRefreshState()
        {
            if (shuttingDown || IsDisposed || Disposing || !IsHandleCreated) return;
            if (Interlocked.CompareExchange(ref refreshWorkerRunning, 1, 0) != 0) return;

            long nowTicks = DateTime.UtcNow.Ticks;
            bool checkTheme = nowTicks >= nextThemeCheckTicks;
            if (checkTheme) nextThemeCheckTicks = nowTicks + TimeSpan.TicksPerSecond;
            RefreshRequest request = new RefreshRequest {
                RawState = rawState,
                Quote = quote,
                LightTaskbar = lightTaskbar,
                CheckTheme = checkTheme,
                Width = ClientSize.Width,
                Height = ClientSize.Height,
                Hovered = hovered,
                RenderedFramePath = renderedFramePath,
                RenderedFrameWriteTime = renderedFrameWriteTime,
                TapeStripPath = tapeStripPath,
                TapeStripWriteTime = tapeStripWriteTime,
                MatrixBackgroundPath = matrixBackgroundPath,
                MatrixBackgroundWriteTime = matrixBackgroundWriteTime
            };

            LogLimited("queue", "Refresh queued: client=" + request.Width + "x" + request.Height);
            ThreadPool.QueueUserWorkItem(delegate
            {
                RefreshResult result = null;
                try { result = LoadRefreshState(request); }
                catch (Exception error) { LogLimited("worker", "Refresh worker failed: " + error); }

                if (result == null || shuttingDown || IsDisposed)
                {
                    if (result != null) result.DisposeImages();
                    Interlocked.Exchange(ref refreshWorkerRunning, 0);
                    return;
                }
                LogLimited("result", "Refresh result: frame=" + (result.RenderedFrame != null) + " bg=" + (result.MatrixBackground != null)
                    + " grid=" + (result.GridMetrics != null) + " mode=" + result.Quote.DisplayMode);
                // Hand the result to the UI thread through the refresh timer instead of
                // BeginInvoke: the taskbar thread in Explorer does not reliably dispatch
                // WinForms marshaling messages for a reparented band window.
                RefreshResult replaced = Interlocked.Exchange(ref completedRefresh, result);
                if (replaced != null) replaced.DisposeImages();
                Interlocked.Exchange(ref refreshWorkerRunning, 0);
            });
        }

        private void DrainRefreshResult()
        {
            RefreshResult result = Interlocked.Exchange(ref completedRefresh, null);
            if (result == null) return;
            if (shuttingDown || IsDisposed) { result.DisposeImages(); return; }
            try
            {
                LogLimited("apply", "Applying refresh result.");
                ApplyRefreshState(result);
            }
            catch (Exception error) { LogLimited("apply-error", "ApplyRefreshState failed: " + error); }
            finally { result.DisposeImages(); }
        }

        private RefreshResult LoadRefreshState(RefreshRequest request)
        {
            RefreshResult result = new RefreshResult();
            try
            {
                result.RawState = request.RawState;
                result.Quote = request.Quote;
                result.LightTaskbar = request.CheckTheme ? ReadLightTaskbarTheme() : request.LightTaskbar;

                if (File.Exists(statePath))
                {
                    string next = ReadSharedText(statePath);
                    if (next != request.RawState)
                    {
                        result.RawState = next;
                        result.Quote = QuoteState.Parse(next);
                    }
                }

                QuoteState nextQuote = result.Quote;
                string theme = result.LightTaskbar ? "light" : "dark";
                string gridManifestPath = Path.Combine(frameDirectory, "winticker-grid-" + theme + ".txt");
                result.GridMetrics = GridMetrics.Load(gridManifestPath, request.Width, request.Height);
                string nextBackgroundPath = Path.Combine(frameDirectory, "winticker-grid-" + theme + ".png");
                result.MatrixBackground = LoadChangedBitmap(nextBackgroundPath, request.MatrixBackgroundPath,
                    request.MatrixBackgroundWriteTime, request.Width, request.Height, false, out result.MatrixBackgroundWriteTime);
                if (result.MatrixBackground != null) result.MatrixBackgroundPath = nextBackgroundPath;
                if (nextQuote.DisplayMode == "tape")
                {
                    string nextTapePath = Path.Combine(frameDirectory, "winticker-tape-" + theme + ".png");
                    result.TapeStrip = LoadChangedBitmap(nextTapePath, request.TapeStripPath,
                        request.TapeStripWriteTime, request.Width, request.Height, true, out result.TapeStripWriteTime);
                    if (result.TapeStrip != null) result.TapeStripPath = nextTapePath;
                }

                if (nextQuote.AlertActive || !(request.Hovered && nextQuote.PauseOnHover))
                {
                    string nextFramePath = Path.Combine(frameDirectory, "winticker-frame-" + theme + ".png");
                    result.RenderedFrame = LoadChangedBitmap(nextFramePath, request.RenderedFramePath,
                        request.RenderedFrameWriteTime, request.Width, request.Height, false, out result.RenderedFrameWriteTime);
                    if (result.RenderedFrame != null) result.RenderedFramePath = nextFramePath;
                }
                return result;
            }
            catch (Exception error)
            {
                LogLimited("load", "LoadRefreshState failed: " + error);
                result.DisposeImages();
                return null;
            }
        }

        // Electron replaces these files by renaming a temporary file over them.
        // Opening with delete sharing lets that rename succeed while the band is
        // reading, instead of failing with EBUSY on the writer's side.
        private static string ReadSharedText(string path)
        {
            using (FileStream stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            using (StreamReader reader = new StreamReader(stream, System.Text.Encoding.UTF8, true))
                return reader.ReadToEnd();
        }

        private static Bitmap LoadChangedBitmap(string path, string previousPath, DateTime previousWriteTime,
            int width, int height, bool allowWide, out DateTime writeTime)
        {
            writeTime = DateTime.MinValue;
            if (!File.Exists(path)) return null;
            writeTime = File.GetLastWriteTimeUtc(path);
            if (path == previousPath && writeTime == previousWriteTime) return null;

            using (FileStream stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            using (Image source = Image.FromStream(stream))
            {
                if (source.Height != height || (allowWide ? source.Width <= 0 : source.Width != width)) return null;
                return new Bitmap(source);
            }
        }

        private void ApplyRefreshState(RefreshResult result)
        {
            bool repaint = false;
            if (result.RawState != rawState)
            {
                QuoteState previous = quote;
                rawState = result.RawState;
                quote = result.Quote;
                if (previous.DisplayMode != quote.DisplayMode || previous.ScrollDirection != quote.ScrollDirection)
                {
                    tapeOffsetCells = 0;
                    nextTapeStep = 0;
                }
                toolTip.SetToolTip(this, quote.ToolTip);
            }
            lightTaskbar = result.LightTaskbar;
            PublishMetrics();

            if (result.GridMetrics != null) gridMetrics = result.GridMetrics;

            if (result.MatrixBackground != null)
            {
                if (result.MatrixBackground.Width == ClientSize.Width
                    && result.MatrixBackground.Height == ClientSize.Height && gridMetrics != null)
                {
                    Bitmap previous = matrixBackground;
                    matrixBackground = result.MatrixBackground;
                    result.MatrixBackground = null;
                    matrixBackgroundPath = result.MatrixBackgroundPath;
                    matrixBackgroundWriteTime = result.MatrixBackgroundWriteTime;
                    if (previous != null) previous.Dispose();
                    repaint = true;
                }
                else result.MatrixBackground.Dispose();
            }

            if (result.TapeStrip != null)
            {
                if (quote.DisplayMode == "tape" && result.TapeStrip.Height == ClientSize.Height
                    && gridMetrics != null && gridMetrics.Matches(ClientSize.Width, ClientSize.Height, result.TapeStrip.Width))
                {
                    string nextPath = result.TapeStripPath;
                    Bitmap nextStrip = result.TapeStrip;
                    bool preserveOffset = tapeStrip != null && nextPath == tapeStripPath;
                    int nextCells = Math.Max(1, nextStrip.Width / gridMetrics.Pitch);
                    Bitmap previous = tapeStrip;
                    tapeStrip = nextStrip;
                    result.TapeStrip = null;
                    tapeStripPath = nextPath;
                    tapeStripWriteTime = result.TapeStripWriteTime;
                    tapeOffsetCells = preserveOffset ? tapeOffsetCells % nextCells : 0;
                    nextTapeStep = 0;
                    if (previous != null) previous.Dispose();
                    repaint = true;
                }
                else result.TapeStrip.Dispose();
            }

            if (result.RenderedFrame != null)
            {
                if (result.RenderedFrame.Width == ClientSize.Width && result.RenderedFrame.Height == ClientSize.Height
                    && (quote.AlertActive || !(hovered && quote.PauseOnHover)))
                {
                    Bitmap previous = renderedFrame;
                    renderedFrame = result.RenderedFrame;
                    result.RenderedFrame = null;
                    renderedFramePath = result.RenderedFramePath;
                    renderedFrameWriteTime = result.RenderedFrameWriteTime;
                    if (previous != null) previous.Dispose();
                    repaint = true;
                }
                else result.RenderedFrame.Dispose();
            }
            if (repaint) Invalidate();
        }

        private void AdvanceTape()
        {
            if (quote.DisplayMode != "tape" || tapeStrip == null || gridMetrics == null
                || !gridMetrics.Matches(ClientSize.Width, ClientSize.Height, tapeStrip.Width)
                || (hovered && quote.PauseOnHover)) return;
            long now = Stopwatch.GetTimestamp();
            if (nextTapeStep != 0 && now < nextTapeStep) return;
            int interval = quote.MotionSpeed == "fast" ? 32 : quote.MotionSpeed == "slow" ? 80 : 48;
            nextTapeStep = now + (Stopwatch.Frequency * interval / 1000);
            int cells = Math.Max(1, tapeStrip.Width / gridMetrics.Pitch);
            tapeOffsetCells = (tapeOffsetCells + 1) % cells;
            Invalidate();
        }

        private void AdvancePauseBlink()
        {
            bool next = quote.UpdatesPaused && ((Environment.TickCount & Int32.MaxValue) / 450) % 2 == 0;
            if (next == pauseBlinkOn) return;
            pauseBlinkOn = next;
            Invalidate();
        }

        private int PauseAreaWidth()
        {
            return quote.UpdatesPaused && gridMetrics != null && gridMetrics.MatchesSurface(ClientSize.Width, ClientSize.Height)
                ? Math.Min(ClientSize.Width, 13 * gridMetrics.Pitch)
                : 0;
        }

        private void DrawPauseIndicator(Graphics graphics)
        {
            if (!quote.UpdatesPaused || !pauseBlinkOn || gridMetrics == null
                || !gridMetrics.MatchesSurface(ClientSize.Width, ClientSize.Height)) return;
            int startColumn = 3;
            int startRow = Math.Max(0, (gridMetrics.Rows - 7) / 2);
            using (Brush brush = new SolidBrush(Color.White))
            {
                for (int row = 0; row < 7; row += 1)
                {
                    for (int column = 0; column < 7; column += 1)
                    {
                        if (column == 3) continue;
                        int x = gridMetrics.OriginX + gridMetrics.DotOffsetX + (startColumn + column) * gridMetrics.Pitch;
                        int y = gridMetrics.OriginY + gridMetrics.DotOffsetY + (startRow + row) * gridMetrics.Pitch;
                        graphics.FillRectangle(brush, x, y, gridMetrics.DotSize, gridMetrics.DotSize);
                    }
                }
            }
        }

        private void DrawTape(Graphics graphics)
        {
            if (tapeStrip == null || tapeStrip.Width <= 0 || gridMetrics == null) return;
            int offset = (tapeOffsetCells * gridMetrics.Pitch) % tapeStrip.Width;
            if (quote.ScrollDirection == "right" && offset != 0) offset = tapeStrip.Width - offset;
            graphics.CompositingMode = CompositingMode.SourceOver;
            graphics.CompositingQuality = CompositingQuality.HighSpeed;
            graphics.InterpolationMode = InterpolationMode.NearestNeighbor;
            graphics.PixelOffsetMode = PixelOffsetMode.Half;
            graphics.SmoothingMode = SmoothingMode.None;
            int destinationX = PauseAreaWidth();
            int sourceX = offset;
            while (destinationX < ClientSize.Width)
            {
                int segment = Math.Min(tapeStrip.Width - sourceX, ClientSize.Width - destinationX);
                graphics.DrawImage(tapeStrip,
                    new Rectangle(destinationX, 0, segment, ClientSize.Height),
                    new Rectangle(sourceX, 0, segment, ClientSize.Height), GraphicsUnit.Pixel);
                destinationX += segment;
                sourceX = 0;
            }
        }

        private void PublishMetrics()
        {
            if (String.IsNullOrEmpty(metricsPath) || ClientSize.Width <= 0 || ClientSize.Height <= 0) return;
            uint dpi = 96;
            try { if (IsHandleCreated) dpi = NativeMethods.GetDpiForWindow(Handle); }
            catch { dpi = 96; }
            string next = ClientSize.Width + "\t" + ClientSize.Height + "\t" + dpi + "\t" + (lightTaskbar ? "light" : "dark");
            if (next == rawMetrics) return;
            Directory.CreateDirectory(frameDirectory);
            File.WriteAllText(metricsPath, next);
            rawMetrics = next;
        }

        private static bool ReadLightTaskbarTheme()
        {
            try
            {
                using (RegistryKey key = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize"))
                {
                    object value = key == null ? null : key.GetValue("SystemUsesLightTheme");
                    return value != null && Convert.ToInt32(value) != 0;
                }
            }
            catch { return false; }
        }

        private static void LaunchSettings(string extraArguments = "")
        {
            try
            {
                using (RegistryKey key = Registry.CurrentUser.OpenSubKey(@"Software\WinTicker"))
                {
                    string executable = Convert.ToString(key == null ? null : key.GetValue("ElectronPath"));
                    string project = Convert.ToString(key == null ? null : key.GetValue("ProjectPath"));
                    if (String.IsNullOrWhiteSpace(executable) || !File.Exists(executable)) return;
                    ProcessStartInfo info = new ProcessStartInfo();
                    info.FileName = executable;
                    info.Arguments = String.IsNullOrWhiteSpace(project) ? extraArguments : "\"" + project + "\" " + extraArguments;
                    info.UseShellExecute = true;
                    Process.Start(info);
                }
            }
            catch { }
        }

        private void ShowTickerMenu(Point location)
        {
            MenuState state = MenuState.Load(menuStatePath, quote);
            ReleaseTickerMenu();
            ContextMenuStrip menu = new ContextMenuStrip();
            tickerMenu = menu;

            ToolStripMenuItem settingsItem = new ToolStripMenuItem("Open settings");
            settingsItem.Click += delegate { LaunchSettings(); };
            menu.Items.Add(settingsItem);

            ToolStripMenuItem modes = new ToolStripMenuItem("Display mode");
            ToolStripMenuItem rotate = new ToolStripMenuItem("Rotate cards") { Checked = state.DisplayMode == "rotate", Enabled = !state.UseAppBar };
            rotate.Click += delegate { LaunchSettings("--set-display-mode=rotate"); };
            ToolStripMenuItem tape = new ToolStripMenuItem("Continuous tape") { Checked = state.DisplayMode == "tape" };
            tape.Click += delegate { LaunchSettings("--set-display-mode=tape"); };
            modes.DropDownItems.Add(rotate);
            modes.DropDownItems.Add(tape);
            menu.Items.Add(modes);

            ToolStripMenuItem symbols = new ToolStripMenuItem("Symbols");
            foreach (MenuSymbol item in state.Symbols)
            {
                string symbol = item.Symbol;
                bool visible = item.Visible;
                ToolStripMenuItem symbolItem = new ToolStripMenuItem(symbol) { Checked = visible, CheckOnClick = false };
                symbolItem.Click += delegate { LaunchSettings("--set-symbol-visibility=" + symbol + ":" + (visible ? "0" : "1")); };
                symbols.DropDownItems.Add(symbolItem);
            }
            if (symbols.DropDownItems.Count == 0) symbols.Enabled = false;
            menu.Items.Add(symbols);
            menu.Items.Add(new ToolStripSeparator());

            ToolStripMenuItem pause = new ToolStripMenuItem(state.Paused ? "Resume updates" : "Pause updates");
            pause.Click += delegate { LaunchSettings("--set-updates-paused=" + (state.Paused ? "0" : "1")); };
            menu.Items.Add(pause);
            menu.Items.Add(new ToolStripSeparator());

            ToolStripMenuItem quit = new ToolStripMenuItem("Quit WinTicker");
            quit.Click += delegate { LaunchSettings("--quit"); };
            menu.Items.Add(quit);
            // Never dispose the menu from its own Closed event: WinForms' modal menu
            // filter still touches the drop-down afterwards, and the resulting
            // ObjectDisposedException terminates explorer.exe. The previous menu is
            // released when the next one opens or the band is disposed.
            menu.Show(this, location);
        }

        private void ReleaseTickerMenu()
        {
            ContextMenuStrip previous = tickerMenu;
            tickerMenu = null;
            if (previous != null && !previous.IsDisposed && !previous.Visible) previous.Dispose();
        }

        public int SetSite(object pUnkSite)
        {
            Log("SetSite called: " + (pUnkSite == null ? "null" : pUnkSite.GetType().FullName));
            if (pUnkSite == null)
            {
                site = null;
                if (IsHandleCreated) NativeMethods.SetParent(Handle, IntPtr.Zero);
                return HResults.S_OK;
            }

            site = pUnkSite;
            IntPtr siteUnknown = IntPtr.Zero;
            IntPtr oleWindowPointer = IntPtr.Zero;
            try
            {
                siteUnknown = Marshal.GetIUnknownForObject(site);
                Guid iid = typeof(IOleWindow).GUID;
                int queryResult = Marshal.QueryInterface(siteUnknown, ref iid, out oleWindowPointer);
                if (queryResult != HResults.S_OK || oleWindowPointer == IntPtr.Zero) { Log("QueryInterface(IOleWindow) failed: 0x" + queryResult.ToString("X8")); return queryResult; }
                IOleWindow hostWindow = (IOleWindow)Marshal.GetTypedObjectForIUnknown(oleWindowPointer, typeof(IOleWindow));
                IntPtr parent;
                int windowResult = hostWindow.GetWindow(out parent);
                if (windowResult != HResults.S_OK || parent == IntPtr.Zero) { Log("Host GetWindow failed: 0x" + windowResult.ToString("X8") + ", parent=" + parent); return HResults.E_FAIL; }

                CreateControl();
                int style = NativeMethods.GetWindowLong(Handle, GWL_STYLE);
                NativeMethods.SetWindowLong(Handle, GWL_STYLE, style | WS_CHILD | WS_VISIBLE);
                NativeMethods.SetParent(Handle, parent);
                NativeMethods.ShowWindow(Handle, 5);
                refreshTimer.Start();
                animationTimer.Start();
                QueueRefreshState();
                Log("SetSite completed. Parent=" + parent + ", child=" + Handle);
                return HResults.S_OK;
            }
            catch (Exception error) { Log("SetSite exception: " + error); return HResults.E_FAIL; }
            finally
            {
                if (oleWindowPointer != IntPtr.Zero) Marshal.Release(oleWindowPointer);
                if (siteUnknown != IntPtr.Zero) Marshal.Release(siteUnknown);
            }
        }

        public int GetSite(ref Guid riid, out IntPtr ppvSite)
        {
            ppvSite = IntPtr.Zero;
            if (site == null) return HResults.E_FAIL;
            IntPtr unknown = IntPtr.Zero;
            try
            {
                unknown = Marshal.GetIUnknownForObject(site);
                return Marshal.QueryInterface(unknown, ref riid, out ppvSite);
            }
            finally { if (unknown != IntPtr.Zero) Marshal.Release(unknown); }
        }

        public int GetWindow(out IntPtr phwnd) { phwnd = Handle; return HResults.S_OK; }
        public int ContextSensitiveHelp(bool fEnterMode) { return HResults.E_NOTIMPL; }
        public int ShowDW(bool fShow) { if (fShow) { refreshTimer.Start(); animationTimer.Start(); QueueRefreshState(); } if (IsHandleCreated) NativeMethods.ShowWindow(Handle, fShow ? 5 : 0); return HResults.S_OK; }
        public int CloseDW(uint dwReserved) { refreshTimer.Stop(); animationTimer.Stop(); if (IsHandleCreated) NativeMethods.ShowWindow(Handle, 0); return HResults.S_OK; }
        public int ResizeBorderDW(IntPtr prcBorder, object punkToolbarSite, bool fReserved) { return HResults.E_NOTIMPL; }

        public int GetBandInfo(uint dwBandID, uint dwViewMode, ref DESKBANDINFO pdbi)
        {
            Log("GetBandInfo id=" + dwBandID + " view=" + dwViewMode + " mask=0x" + pdbi.dwMask.ToString("X"));
            if ((pdbi.dwMask & DBIM_MINSIZE) != 0) pdbi.ptMinSize = new POINTL(285, 28);
            if ((pdbi.dwMask & DBIM_MAXSIZE) != 0) pdbi.ptMaxSize = new POINTL(-1, 48);
            if ((pdbi.dwMask & DBIM_INTEGRAL) != 0) pdbi.ptIntegral = new POINTL(1, 1);
            if ((pdbi.dwMask & DBIM_ACTUAL) != 0) pdbi.ptActual = new POINTL(335, 40);
            if ((pdbi.dwMask & DBIM_TITLE) != 0) { pdbi.wszTitle = String.Empty; pdbi.dwMask &= ~DBIM_TITLE; }
            if ((pdbi.dwMask & DBIM_MODEFLAGS) != 0) pdbi.dwModeFlags = DBIMF_NOGRIPPER | DBIMF_NOMARGINS;
            if ((pdbi.dwMask & DBIM_BKCOLOR) != 0) pdbi.dwMask &= ~DBIM_BKCOLOR;
            return HResults.S_OK;
        }

        public int CanRenderComposited(out bool pfCanRenderComposited) { pfCanRenderComposited = true; return HResults.S_OK; }
        public int SetCompositionState(bool fCompositionEnabled) { compositionEnabled = fCompositionEnabled; Invalidate(); return HResults.S_OK; }
        public int GetCompositionState(out bool pfCompositionEnabled) { pfCompositionEnabled = compositionEnabled; return HResults.S_OK; }
        public int GetClassID(out Guid pClassID) { pClassID = new Guid(ClassId); return HResults.S_OK; }
        public int IsDirty() { return HResults.S_FALSE; }
        public new int Load(IStream pStm) { return HResults.S_OK; }
        public int Save(IStream pStm, bool fClearDirty) { return HResults.S_OK; }
        public int GetSizeMax(out long pcbSize) { pcbSize = 0; return HResults.S_OK; }
        public int UIActivateIO(bool fActivate, IntPtr pMsg) { if (fActivate) Focus(); return HResults.S_OK; }
        public int HasFocusIO() { return ContainsFocus ? HResults.S_OK : HResults.S_FALSE; }
        public int TranslateAcceleratorIO(IntPtr pMsg) { return HResults.S_FALSE; }

        private static readonly System.Collections.Generic.Dictionary<string, int> logCounts = new System.Collections.Generic.Dictionary<string, int>();

        private static void LogLimited(string key, string message)
        {
            lock (logCounts)
            {
                int count;
                logCounts.TryGetValue(key, out count);
                if (count >= 5) return;
                logCounts[key] = count + 1;
            }
            Log(message);
        }

        private static void Log(string message)
        {
            try
            {
                string directory = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "WinTicker");
                Directory.CreateDirectory(directory);
                File.AppendAllText(Path.Combine(directory, "winticker.log"), DateTime.Now.ToString("O") + " " + message + Environment.NewLine);
            }
            catch { }
        }

        private sealed class RefreshRequest
        {
            internal string RawState;
            internal QuoteState Quote;
            internal bool LightTaskbar;
            internal bool CheckTheme;
            internal int Width;
            internal int Height;
            internal bool Hovered;
            internal string RenderedFramePath;
            internal DateTime RenderedFrameWriteTime;
            internal string TapeStripPath;
            internal DateTime TapeStripWriteTime;
            internal string MatrixBackgroundPath;
            internal DateTime MatrixBackgroundWriteTime;
        }

        private sealed class RefreshResult
        {
            internal string RawState;
            internal QuoteState Quote;
            internal bool LightTaskbar;
            internal Bitmap RenderedFrame;
            internal string RenderedFramePath;
            internal DateTime RenderedFrameWriteTime;
            internal Bitmap TapeStrip;
            internal string TapeStripPath;
            internal DateTime TapeStripWriteTime;
            internal Bitmap MatrixBackground;
            internal string MatrixBackgroundPath;
            internal DateTime MatrixBackgroundWriteTime;
            internal GridMetrics GridMetrics;

            internal void DisposeImages()
            {
                if (RenderedFrame != null) RenderedFrame.Dispose();
                if (TapeStrip != null) TapeStrip.Dispose();
                if (MatrixBackground != null) MatrixBackground.Dispose();
            }
        }

        private sealed class GridMetrics
        {
            internal int Width;
            internal int Height;
            internal int Pitch;
            internal int OriginX;
            internal int OriginY;
            internal int DotOffsetX;
            internal int DotOffsetY;
            internal int DotSize;
            internal int Columns;
            internal int Rows;
            internal int RemainderX;
            internal int RemainderY;

            internal bool MatchesSurface(int width, int height)
            {
                return Width == width && Height == height && Pitch > 0 && DotSize > 0 && DotSize <= Pitch
                    && OriginX >= 0 && OriginY >= 0 && DotOffsetX >= 0 && DotOffsetX < Pitch
                    && DotOffsetY >= 0 && DotOffsetY < Pitch && Columns >= 0 && Rows >= 0
                    && RemainderX >= 0 && RemainderX < Pitch && RemainderY >= 0 && RemainderY < Pitch
                    && OriginX + Columns * Pitch + RemainderX == Width
                    && OriginY + Rows * Pitch + RemainderY == Height;
            }

            internal bool Matches(int width, int height, int stripWidth)
            {
                return MatchesSurface(width, height) && stripWidth > 0 && stripWidth % Pitch == 0;
            }

            internal static GridMetrics Load(string path, int expectedWidth, int expectedHeight)
            {
                try
                {
                    if (!File.Exists(path)) return null;
                    string[] parts = ReadSharedText(path).Trim().Split('\t');
                    if (parts.Length != 13 || parts[0] != "1") return null;
                    int[] values = new int[12];
                    for (int index = 0; index < values.Length; index += 1)
                        if (!Int32.TryParse(parts[index + 1], out values[index])) return null;
                    GridMetrics metrics = new GridMetrics {
                        Width = values[0], Height = values[1], Pitch = values[2],
                        OriginX = values[3], OriginY = values[4], DotOffsetX = values[5],
                        DotOffsetY = values[6], DotSize = values[7], Columns = values[8],
                        Rows = values[9], RemainderX = values[10], RemainderY = values[11]
                    };
                    return metrics.Width == expectedWidth && metrics.Height == expectedHeight ? metrics : null;
                }
                catch { return null; }
            }
        }

        private sealed class MenuSymbol
        {
            internal string Symbol;
            internal bool Visible;
        }

        private sealed class MenuState
        {
            internal bool Paused;
            internal bool UseAppBar;
            internal string DisplayMode;
            internal readonly System.Collections.Generic.List<MenuSymbol> Symbols = new System.Collections.Generic.List<MenuSymbol>();

            internal static MenuState Load(string path, QuoteState fallback)
            {
                MenuState result = new MenuState {
                    Paused = fallback.UpdatesPaused,
                    UseAppBar = false,
                    DisplayMode = fallback.DisplayMode
                };
                try
                {
                    if (!File.Exists(path)) return result;
                    string[] lines = ReadSharedText(path).Replace("\r\n", "\n").Split('\n');
                    if (lines.Length == 0) return result;
                    string[] header = lines[0].Split('\t');
                    if (header.Length < 4 || header[0] != "1") return result;
                    result.Paused = header[1] == "1";
                    result.UseAppBar = header[2] == "1";
                    result.DisplayMode = header[3] == "tape" ? "tape" : "rotate";
                    for (int index = 1; index < lines.Length; index += 1)
                    {
                        string[] parts = lines[index].Split('\t');
                        if (parts.Length != 2 || String.IsNullOrWhiteSpace(parts[0])) continue;
                        result.Symbols.Add(new MenuSymbol { Symbol = parts[0], Visible = parts[1] == "1" });
                    }
                }
                catch { }
                return result;
            }
        }

        private sealed class QuoteState
        {
            internal string Symbol;
            internal string Price;
            internal string Percent;
            internal string Session;
            internal string Error;
            internal bool PauseOnHover;
            internal string DisplayMode;
            internal string ScrollDirection;
            internal string MotionSpeed;
            internal string Brightness;
            internal string AlertId;
            internal bool AlertActive;
            internal bool UpdatesPaused;
            internal string ToolTip { get { return (UpdatesPaused ? "Updates paused · " : "") + (String.IsNullOrWhiteSpace(Error) ? Symbol + " " + Price + " " + Percent + (String.IsNullOrWhiteSpace(Session) ? "" : " · " + Session) : Symbol + " — " + Error); } }

            internal static QuoteState Loading()
            {
                return new QuoteState {
                    Symbol = "WinTicker", Price = "Loading…", Percent = "", Session = "", Error = "",
                    DisplayMode = "rotate", ScrollDirection = "left", MotionSpeed = "classic", Brightness = "standard"
                };
            }

            internal static QuoteState Parse(string value)
            {
                string[] parts = value.Split('\t');
                if (parts.Length < 7) return Loading();
                return new QuoteState {
                    Symbol = parts[0], Price = parts[1], Percent = parts[2],
                    Error = parts[6], Session = parts.Length > 8 ? parts[8] : parts[4],
                    PauseOnHover = parts.Length > 13 && parts[13] == "1",
                    DisplayMode = parts.Length > 14 && parts[14] == "tape" ? "tape" : "rotate",
                    ScrollDirection = parts.Length > 15 && parts[15] == "right" ? "right" : "left",
                    MotionSpeed = parts.Length > 16 ? parts[16] : "classic",
                    Brightness = parts.Length > 17 ? parts[17] : "standard",
                    AlertId = parts.Length > 18 ? parts[18] : String.Empty,
                    AlertActive = parts.Length > 19 && parts[19] == "1",
                    UpdatesPaused = parts.Length > 20 && parts[20] == "1"
                };
            }
        }
    }

    internal static class NativeMethods
    {
        [DllImport("user32.dll", SetLastError = true)] internal static extern IntPtr SetParent(IntPtr hWndChild, IntPtr hWndNewParent);
        [DllImport("user32.dll", SetLastError = true)] internal static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
        [DllImport("user32.dll", EntryPoint = "GetWindowLongW", SetLastError = true)] internal static extern int GetWindowLong(IntPtr hWnd, int nIndex);
        [DllImport("user32.dll", EntryPoint = "SetWindowLongW", SetLastError = true)] internal static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);
        [DllImport("user32.dll")] internal static extern uint GetDpiForWindow(IntPtr hWnd);
        [DllImport("uxtheme.dll")] internal static extern int DrawThemeParentBackground(IntPtr hwnd, IntPtr hdc, ref RECT rect);
    }
}
