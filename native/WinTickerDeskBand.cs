using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: ComVisible(false)]
[assembly: System.Reflection.AssemblyTitle("WinTicker DeskBand")]
[assembly: System.Reflection.AssemblyVersion("3.1.0.0")]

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
        private readonly Timer refreshTimer;
        private readonly Timer animationTimer;
        private readonly ToolTip toolTip;
        private readonly string statePath;
        private readonly string frameDirectory;
        private readonly string metricsPath;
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
        private int tapeOffsetCells;
        private long nextTapeStep;

        public WinTickerDeskBand()
        {
            Log("Constructor in process " + Process.GetCurrentProcess().ProcessName + " (" + Process.GetCurrentProcess().Id + ")");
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
            toolTip = new ToolTip();
            refreshTimer = new Timer();
            refreshTimer.Interval = 50;
            refreshTimer.Tick += delegate { RefreshState(); };
            refreshTimer.Start();
            animationTimer = new Timer();
            animationTimer.Interval = 16;
            animationTimer.Tick += delegate { AdvanceTape(); };
            animationTimer.Start();
            ReadTheme();
            RefreshState();
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            base.OnPaint(e);
            Graphics g = e.Graphics;
            if (quote.DisplayMode == "tape" && tapeStrip != null && tapeStrip.Height == ClientSize.Height)
            {
                DrawMatrixBackground(g);
                DrawTape(g);
                return;
            }
            if (renderedFrame != null && renderedFrame.Width == ClientSize.Width && renderedFrame.Height == ClientSize.Height)
            {
                g.CompositingMode = CompositingMode.SourceOver;
                g.DrawImageUnscaled(renderedFrame, 0, 0);
                return;
            }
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
            RefreshState();
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing)
            {
                refreshTimer.Dispose();
                animationTimer.Dispose();
                toolTip.Dispose();
                if (renderedFrame != null) renderedFrame.Dispose();
                if (tapeStrip != null) tapeStrip.Dispose();
            }
            base.Dispose(disposing);
        }

        private void RefreshState()
        {
            try
            {
                if (File.Exists(statePath))
                {
                    string next = File.ReadAllText(statePath);
                    if (next != rawState)
                    {
                        QuoteState previous = quote;
                        QuoteState parsed = QuoteState.Parse(next);
                        rawState = next;
                        quote = parsed;
                        if (previous.DisplayMode != parsed.DisplayMode || previous.ScrollDirection != parsed.ScrollDirection)
                        {
                            tapeOffsetCells = 0;
                            nextTapeStep = 0;
                        }
                        toolTip.SetToolTip(this, parsed.ToolTip);
                    }
                }
                ReadTheme();
                PublishMetrics();
                RefreshTapeStrip();
                if (quote.AlertActive || !(hovered && quote.PauseOnHover)) RefreshFrame();
            }
            catch
            {
                // Keep the last valid quote while the producer replaces the file.
            }
        }

        private void RefreshFrame()
        {
            string nextPath = Path.Combine(frameDirectory, lightTaskbar ? "winticker-frame-light.png" : "winticker-frame-dark.png");
            if (!File.Exists(nextPath)) return;
            DateTime nextWriteTime = File.GetLastWriteTimeUtc(nextPath);
            if (nextPath == renderedFramePath && nextWriteTime == renderedFrameWriteTime) return;

            Bitmap nextFrame;
            using (FileStream stream = new FileStream(nextPath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            using (Image source = Image.FromStream(stream))
            {
                if (source.Width != ClientSize.Width || source.Height != ClientSize.Height) return;
                nextFrame = new Bitmap(source);
            }
            Bitmap previous = renderedFrame;
            renderedFrame = nextFrame;
            renderedFramePath = nextPath;
            renderedFrameWriteTime = nextWriteTime;
            if (previous != null) previous.Dispose();
            Invalidate();
        }

        private void RefreshTapeStrip()
        {
            if (quote.DisplayMode != "tape") return;
            string nextPath = Path.Combine(frameDirectory, lightTaskbar ? "winticker-tape-light.png" : "winticker-tape-dark.png");
            if (!File.Exists(nextPath)) return;
            DateTime nextWriteTime = File.GetLastWriteTimeUtc(nextPath);
            if (nextPath == tapeStripPath && nextWriteTime == tapeStripWriteTime) return;

            Bitmap nextStrip;
            using (FileStream stream = new FileStream(nextPath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            using (Image source = Image.FromStream(stream))
            {
                if (source.Width <= 0 || source.Height != ClientSize.Height) return;
                nextStrip = new Bitmap(source);
            }
            bool preserveOffset = tapeStrip != null && nextPath == tapeStripPath;
            int pitch = ClientSize.Height >= 36 ? 4 : 3;
            int nextCells = Math.Max(1, nextStrip.Width / pitch);
            Bitmap previous = tapeStrip;
            tapeStrip = nextStrip;
            tapeStripPath = nextPath;
            tapeStripWriteTime = nextWriteTime;
            tapeOffsetCells = preserveOffset ? tapeOffsetCells % nextCells : 0;
            nextTapeStep = 0;
            if (previous != null) previous.Dispose();
            Invalidate();
        }

        private void AdvanceTape()
        {
            if (quote.DisplayMode != "tape" || tapeStrip == null || (hovered && quote.PauseOnHover)) return;
            long now = Stopwatch.GetTimestamp();
            if (nextTapeStep != 0 && now < nextTapeStep) return;
            int interval = quote.MotionSpeed == "fast" ? 32 : quote.MotionSpeed == "slow" ? 80 : 48;
            nextTapeStep = now + (Stopwatch.Frequency * interval / 1000);
            int pitch = ClientSize.Height >= 36 ? 4 : 3;
            int cells = Math.Max(1, tapeStrip.Width / pitch);
            tapeOffsetCells = (tapeOffsetCells + 1) % cells;
            Invalidate();
        }

        private void DrawMatrixBackground(Graphics graphics)
        {
            int pitch = ClientSize.Height >= 36 ? 4 : 3;
            int alpha = quote.Brightness == "dim" ? 20 : quote.Brightness == "bright" ? 64 : 41;
            Color baseColor = lightTaskbar ? Color.FromArgb(89, 98, 112) : Color.FromArgb(142, 154, 168);
            using (Brush brush = new SolidBrush(Color.FromArgb(alpha, baseColor)))
            {
                for (int y = 1; y < ClientSize.Height; y += pitch)
                    for (int x = 1; x < ClientSize.Width; x += pitch)
                        graphics.FillRectangle(brush, x, y, 1, 1);
            }
        }

        private void DrawTape(Graphics graphics)
        {
            if (tapeStrip == null || tapeStrip.Width <= 0) return;
            int pitch = ClientSize.Height >= 36 ? 4 : 3;
            int offset = (tapeOffsetCells * pitch) % tapeStrip.Width;
            if (quote.ScrollDirection == "right" && offset != 0) offset = tapeStrip.Width - offset;
            graphics.CompositingMode = CompositingMode.SourceOver;
            graphics.CompositingQuality = CompositingQuality.HighSpeed;
            graphics.InterpolationMode = InterpolationMode.NearestNeighbor;
            graphics.PixelOffsetMode = PixelOffsetMode.Half;
            graphics.SmoothingMode = SmoothingMode.None;
            int destinationX = 0;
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

        private void ReadTheme()
        {
            try
            {
                using (RegistryKey key = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize"))
                {
                    object value = key == null ? null : key.GetValue("SystemUsesLightTheme");
                    lightTaskbar = value != null && Convert.ToInt32(value) != 0;
                }
            }
            catch { lightTaskbar = false; }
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
        public int ShowDW(bool fShow) { if (fShow) { refreshTimer.Start(); animationTimer.Start(); } if (IsHandleCreated) NativeMethods.ShowWindow(Handle, fShow ? 5 : 0); return HResults.S_OK; }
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
            internal string ToolTip { get { return String.IsNullOrWhiteSpace(Error) ? Symbol + " " + Price + " " + Percent + (String.IsNullOrWhiteSpace(Session) ? "" : " · " + Session) : Symbol + " — " + Error; } }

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
                    AlertActive = parts.Length > 19 && parts[19] == "1"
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
