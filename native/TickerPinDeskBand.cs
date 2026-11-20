using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: ComVisible(false)]
[assembly: System.Reflection.AssemblyTitle("TickerPin DeskBand")]
[assembly: System.Reflection.AssemblyVersion("1.0.0.0")]

namespace TickerPin.Native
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
    [Guid(TickerPinDeskBand.ClassId)]
    [ClassInterface(ClassInterfaceType.None)]
    public sealed class TickerPinDeskBand : UserControl, IDeskBand2, IObjectWithSite, IPersistStream, IInputObject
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
        private readonly ToolTip toolTip;
        private readonly string statePath;
        private string rawState = String.Empty;
        private QuoteState quote = QuoteState.Loading();
        private bool lightTaskbar;

        public TickerPinDeskBand()
        {
            Log("Constructor in process " + Process.GetCurrentProcess().ProcessName + " (" + Process.GetCurrentProcess().Id + ")");
            AutoScaleMode = AutoScaleMode.None;
            DoubleBuffered = true;
            Margin = Padding.Empty;
            Padding = Padding.Empty;
            MinimumSize = new Size(285, 28);
            Size = new Size(335, 40);
            Cursor = Cursors.Hand;
            statePath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "TickerPin", "deskband-state.txt");
            toolTip = new ToolTip();
            refreshTimer = new Timer();
            refreshTimer.Interval = 500;
            refreshTimer.Tick += delegate { RefreshState(); };
            refreshTimer.Start();
            ReadTheme();
            RefreshState();
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            base.OnPaint(e);
            Graphics g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            bool extendedSession = quote.ShowExtendedHours && (quote.Session == "PRE" || quote.Session == "POST");
            Color background = extendedSession
                ? (lightTaskbar ? Color.FromArgb(226, 230, 238) : Color.FromArgb(10, 13, 20))
                : (lightTaskbar ? Color.FromArgb(245, 245, 245) : Color.FromArgb(24, 24, 24));
            Color foreground = lightTaskbar ? Color.FromArgb(28, 34, 45) : Color.White;
            Color muted = lightTaskbar ? Color.FromArgb(92, 103, 121) : Color.FromArgb(190, 198, 211);
            Color accent = quote.Direction == "up" ? Color.FromArgb(53, 211, 153)
                : quote.Direction == "down" ? Color.FromArgb(255, 112, 133)
                : Color.FromArgb(116, 142, 248);

            g.Clear(background);
            float scale = Math.Max(1.0f, g.DpiX / 96.0f);
            float contentLeft = 6 * scale;
            if (quote.ShowTitle)
            {
                Rectangle titleRect = new Rectangle((int)contentLeft, 0, (int)(52 * scale), Height);
                using (Font titleFont = new Font("Segoe UI", 7.0f, FontStyle.Bold, GraphicsUnit.Point))
                {
                    TextRenderer.DrawText(g, "TickerPin", titleFont, titleRect, muted,
                        TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPadding);
                }
                contentLeft += 54 * scale;
            }

            RectangleF chartBox = new RectangleF(contentLeft, 5 * scale, 82 * scale, Math.Max(18 * scale, Height - 10 * scale));
            DrawMiniChart(g, chartBox, accent, muted);

            int left = (int)(chartBox.Right + 8 * scale);
            int available = Math.Max(40, Width - left - 5);
            Rectangle symbolRect = new Rectangle(left, 2, available, Math.Max(16, Height / 2));
            Rectangle valueRect = new Rectangle(left, Height / 2 - 1, available, Math.Max(15, Height / 2));
            using (Font symbolFont = new Font("Segoe UI", 8.25f, FontStyle.Bold, GraphicsUnit.Point))
            using (Font valueFont = new Font("Segoe UI", 8.0f, FontStyle.Regular, GraphicsUnit.Point))
            {
                TextRenderer.DrawText(g, quote.Symbol, symbolFont, symbolRect, foreground,
                    TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPadding);
                string detail = quote.Price;
                if (!String.IsNullOrWhiteSpace(quote.Percent)) detail += "  " + quote.Percent;
                if (extendedSession) detail += quote.Session == "POST" ? "  AH" : "  PRE";
                TextRenderer.DrawText(g, detail, valueFont, valueRect, String.IsNullOrWhiteSpace(quote.Percent) ? muted : accent,
                    TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPadding);
            }
        }

        private void DrawMiniChart(Graphics g, RectangleF box, Color accent, Color muted)
        {
            using (SolidBrush panelBrush = new SolidBrush(Color.FromArgb(lightTaskbar ? 25 : 32, muted)))
            using (Pen gridPen = new Pen(Color.FromArgb(lightTaskbar ? 55 : 52, muted), 1.0f))
            {
                g.FillRectangle(panelBrush, box);
                g.DrawLine(gridPen, box.Left, box.Top + box.Height / 2, box.Right, box.Top + box.Height / 2);
            }

            if (quote.Series == null || quote.Series.Count < 2) return;
            long minTime = quote.Series[0].Time;
            long maxTime = quote.Series[quote.Series.Count - 1].Time;
            if (maxTime <= minTime) return;

            if (quote.ShowExtendedHours)
            {
                Color shade = lightTaskbar ? Color.FromArgb(44, 54, 64, 87) : Color.FromArgb(70, 0, 0, 0);
                using (SolidBrush shadeBrush = new SolidBrush(shade))
                {
                    if (quote.RegularStart > minTime)
                    {
                        float edge = TimeX(Math.Min(quote.RegularStart, maxTime), minTime, maxTime, box);
                        g.FillRectangle(shadeBrush, box.Left, box.Top, Math.Max(0, edge - box.Left), box.Height);
                    }
                    if (quote.RegularEnd > 0 && quote.RegularEnd < maxTime)
                    {
                        float edge = TimeX(Math.Max(quote.RegularEnd, minTime), minTime, maxTime, box);
                        g.FillRectangle(shadeBrush, edge, box.Top, Math.Max(0, box.Right - edge), box.Height);
                    }
                }
            }

            double minimum = Double.MaxValue;
            double maximum = Double.MinValue;
            foreach (DataPoint point in quote.Series)
            {
                minimum = Math.Min(minimum, point.Price);
                maximum = Math.Max(maximum, point.Price);
            }
            if (maximum <= minimum)
            {
                double padding = Math.Max(Math.Abs(maximum) * 0.002, 0.01);
                minimum -= padding;
                maximum += padding;
            }

            PointF[] points = new PointF[quote.Series.Count];
            for (int index = 0; index < quote.Series.Count; index++)
            {
                DataPoint point = quote.Series[index];
                float x = TimeX(point.Time, minTime, maxTime, box);
                float y = box.Bottom - (float)((point.Price - minimum) / (maximum - minimum)) * box.Height;
                points[index] = new PointF(x, Math.Max(box.Top, Math.Min(box.Bottom, y)));
            }
            using (Pen linePen = new Pen(accent, 1.7f))
            using (SolidBrush dotBrush = new SolidBrush(accent))
            {
                linePen.LineJoin = LineJoin.Round;
                linePen.StartCap = LineCap.Round;
                linePen.EndCap = LineCap.Round;
                g.DrawLines(linePen, points);
                PointF last = points[points.Length - 1];
                g.FillEllipse(dotBrush, last.X - 2.2f, last.Y - 2.2f, 4.4f, 4.4f);
            }
        }

        private static float TimeX(long time, long minimum, long maximum, RectangleF box)
        {
            return box.Left + (float)(time - minimum) / (float)(maximum - minimum) * box.Width;
        }

        protected override void OnMouseClick(MouseEventArgs e)
        {
            base.OnMouseClick(e);
            if (e.Button == MouseButtons.Left) LaunchSettings();
        }

        private void RefreshState()
        {
            try
            {
                if (!File.Exists(statePath)) return;
                string next = File.ReadAllText(statePath);
                if (next == rawState) return;
                QuoteState parsed = QuoteState.Parse(next);
                rawState = next;
                quote = parsed;
                toolTip.SetToolTip(this, parsed.ToolTip);
                ReadTheme();
                Invalidate();
            }
            catch
            {
                // Keep the last valid quote while the producer replaces the file.
            }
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

        private static void LaunchSettings()
        {
            try
            {
                using (RegistryKey key = Registry.CurrentUser.OpenSubKey(@"Software\TickerPin"))
                {
                    string executable = Convert.ToString(key == null ? null : key.GetValue("ElectronPath"));
                    string project = Convert.ToString(key == null ? null : key.GetValue("ProjectPath"));
                    if (String.IsNullOrWhiteSpace(executable) || !File.Exists(executable)) return;
                    ProcessStartInfo info = new ProcessStartInfo();
                    info.FileName = executable;
                    info.Arguments = String.IsNullOrWhiteSpace(project) ? String.Empty : "\"" + project + "\"";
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
        public int ShowDW(bool fShow) { if (IsHandleCreated) NativeMethods.ShowWindow(Handle, fShow ? 5 : 0); return HResults.S_OK; }
        public int CloseDW(uint dwReserved) { refreshTimer.Stop(); if (IsHandleCreated) NativeMethods.ShowWindow(Handle, 0); return HResults.S_OK; }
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
                string directory = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "TickerPin");
                Directory.CreateDirectory(directory);
                File.AppendAllText(Path.Combine(directory, "deskband.log"), DateTime.Now.ToString("O") + " " + message + Environment.NewLine);
            }
            catch { }
        }

        private sealed class QuoteState
        {
            internal string Symbol;
            internal string Price;
            internal string Percent;
            internal string Direction;
            internal string MarketState;
            internal string Session;
            internal string Error;
            internal bool ShowTitle;
            internal bool ShowExtendedHours;
            internal long RegularStart;
            internal long RegularEnd;
            internal List<DataPoint> Series;
            internal string ToolTip { get { return String.IsNullOrWhiteSpace(Error) ? Symbol + " " + Price + " " + Percent + (String.IsNullOrWhiteSpace(Session) ? "" : " · " + Session) : Symbol + " — " + Error; } }

            internal static QuoteState Loading()
            {
                return new QuoteState { Symbol = "TickerPin", Price = "Loading…", Percent = "", Direction = "neutral", MarketState = "", Session = "", Error = "", Series = new List<DataPoint>() };
            }

            internal static QuoteState Parse(string value)
            {
                string[] parts = value.Split('\t');
                if (parts.Length < 7) return Loading();
                QuoteState result = new QuoteState {
                    Symbol = parts[0], Price = parts[1], Percent = parts[2], Direction = parts[3],
                    MarketState = parts[4], Error = parts[6],
                    ShowTitle = parts.Length > 7 && parts[7] == "1",
                    Session = parts.Length > 8 ? parts[8] : parts[4],
                    ShowExtendedHours = parts.Length <= 11 || parts[11] == "1",
                    Series = new List<DataPoint>()
                };
                if (parts.Length > 9) Int64.TryParse(parts[9], out result.RegularStart);
                if (parts.Length > 10) Int64.TryParse(parts[10], out result.RegularEnd);
                if (parts.Length > 12 && !String.IsNullOrWhiteSpace(parts[12]))
                {
                    string[] encodedPoints = parts[12].Split(';');
                    foreach (string encodedPoint in encodedPoints)
                    {
                        string[] values = encodedPoint.Split(',');
                        long time;
                        double price;
                        if (values.Length == 2 && Int64.TryParse(values[0], out time)
                            && Double.TryParse(values[1], NumberStyles.Float, CultureInfo.InvariantCulture, out price))
                        {
                            result.Series.Add(new DataPoint { Time = time, Price = price });
                        }
                    }
                }
                return result;
            }
        }

        private sealed class DataPoint
        {
            internal long Time;
            internal double Price;
        }
    }

    internal static class NativeMethods
    {
        [DllImport("user32.dll", SetLastError = true)] internal static extern IntPtr SetParent(IntPtr hWndChild, IntPtr hWndNewParent);
        [DllImport("user32.dll", SetLastError = true)] internal static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
        [DllImport("user32.dll", EntryPoint = "GetWindowLongW", SetLastError = true)] internal static extern int GetWindowLong(IntPtr hWnd, int nIndex);
        [DllImport("user32.dll", EntryPoint = "SetWindowLongW", SetLastError = true)] internal static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);
    }
}
