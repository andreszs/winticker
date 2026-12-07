using System;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace WinTicker.Native
{
    internal static class AppBarProgram
    {
        private const string MutexName = @"Local\WinTickerAppBar";
        private const string WindowTitle = "WinTicker AppBar";

        [STAThread]
        private static void Main(string[] arguments)
        {
            ConfigureDpiAwareness();
            if (arguments.Length > 0 && String.Equals(arguments[0], "--stop", StringComparison.OrdinalIgnoreCase))
            {
                IntPtr window = AppBarNative.FindWindow(null, WindowTitle);
                if (window != IntPtr.Zero)
                {
                    AppBarNative.PostMessage(window, AppBarNative.WM_CLOSE, IntPtr.Zero, IntPtr.Zero);
                    Stopwatch timeout = Stopwatch.StartNew();
                    while (timeout.ElapsedMilliseconds < 3000 && AppBarNative.FindWindow(null, WindowTitle) != IntPtr.Zero)
                        Thread.Sleep(50);
                }
                return;
            }

            int parentProcessId = 0;
            foreach (string argument in arguments)
                if (argument.StartsWith("--parent-pid=", StringComparison.OrdinalIgnoreCase))
                    Int32.TryParse(argument.Substring("--parent-pid=".Length), out parentProcessId);

            bool created;
            using (Mutex mutex = new Mutex(true, MutexName, out created))
            {
                if (!created) return;
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new WinTickerAppBarForm(WindowTitle, parentProcessId));
            }
        }

        private static void ConfigureDpiAwareness()
        {
            try
            {
                if (AppBarNative.SetProcessDpiAwarenessContext(new IntPtr(-4))) return;
            }
            catch (EntryPointNotFoundException) { }
            try { AppBarNative.SetProcessDPIAware(); }
            catch { }
        }
    }

    internal sealed class WinTickerAppBarForm : Form
    {
        private const uint ABM_NEW = 0x00000000;
        private const uint ABM_REMOVE = 0x00000001;
        private const uint ABM_QUERYPOS = 0x00000002;
        private const uint ABM_SETPOS = 0x00000003;
        private const uint ABE_TOP = 1;
        private const int ABN_POSCHANGED = 0x00000001;
        private const int ABN_FULLSCREENAPP = 0x00000002;
        private const int WM_DISPLAYCHANGE = 0x007E;
        private const int WM_DPICHANGED = 0x02E0;
        private const int WM_SIZE = 0x0005;
        private const int WM_SYSCOMMAND = 0x0112;
        private const int SIZE_MINIMIZED = 1;
        private const int SC_MINIMIZE = 0xF020;
        private const int SW_SHOWNOACTIVATE = 4;
        private const int SWP_NOSIZE = 0x0001;
        private const int SWP_NOMOVE = 0x0002;
        private const int SWP_NOACTIVATE = 0x0010;
        private const int WS_EX_TOOLWINDOW = 0x00000080;
        private const int WS_EX_NOACTIVATE = 0x08000000;
        private static readonly IntPtr HWND_BOTTOM = new IntPtr(1);
        private static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);

        private readonly uint callbackMessage;
        private readonly uint taskbarCreatedMessage;
        private readonly WinTickerDeskBand ticker;
        private readonly int parentProcessId;
        private readonly System.Windows.Forms.Timer parentWatchTimer;
        private bool registered;
        private bool fullscreenActive;
        private bool positionQueued;
        private bool closing;

        internal WinTickerAppBarForm(string title, int parentId)
        {
            parentProcessId = parentId;
            Text = title;
            Name = "WinTickerAppBar";
            FormBorderStyle = FormBorderStyle.None;
            // An AppBar reserves screen space and has no taskbar button, so
            // "Show desktop" or Win+M must not minimize it out of reach.
            MinimizeBox = false;
            MaximizeBox = false;
            ShowInTaskbar = false;
            StartPosition = FormStartPosition.Manual;
            TopMost = true;
            AutoScaleMode = AutoScaleMode.None;
            BackColor = Color.Black;
            callbackMessage = AppBarNative.RegisterWindowMessage("WinTickerAppBar.Callback");
            taskbarCreatedMessage = AppBarNative.RegisterWindowMessage("TaskbarCreated");

            ticker = new WinTickerDeskBand {
                Dock = DockStyle.Fill,
                Margin = Padding.Empty,
                MinimumSize = Size.Empty,
                Cursor = Cursors.Hand,
            };
            Controls.Add(ticker);
            parentWatchTimer = new System.Windows.Forms.Timer { Interval = 1000 };
            parentWatchTimer.Tick += delegate { CloseWhenParentExits(); };
            parentWatchTimer.Start();
        }

        protected override bool ShowWithoutActivation { get { return true; } }

        protected override CreateParams CreateParams
        {
            get
            {
                CreateParams parameters = base.CreateParams;
                parameters.ExStyle |= WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE;
                return parameters;
            }
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            RegisterAppBar();
            HideDeskBand();
            PositionAppBar();
            ticker.ShowDW(true);
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            closing = true;
            ticker.CloseDW(0);
            RemoveAppBar();
            ShowDeskBand();
            base.OnFormClosing(e);
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing)
            {
                closing = true;
                parentWatchTimer.Stop();
                parentWatchTimer.Dispose();
                RemoveAppBar();
            }
            base.Dispose(disposing);
        }

        protected override void WndProc(ref Message message)
        {
            if (message.Msg == WM_SYSCOMMAND && (message.WParam.ToInt64() & 0xFFF0) == SC_MINIMIZE) return;
            if (message.Msg == WM_SIZE && message.WParam.ToInt64() == SIZE_MINIMIZED && !closing)
            {
                BeginInvoke((MethodInvoker)delegate { if (!closing) AppBarNative.ShowWindow(Handle, SW_SHOWNOACTIVATE); });
            }
            if ((uint)message.Msg == callbackMessage)
            {
                int notification = message.WParam.ToInt32();
                if (notification == ABN_POSCHANGED) QueuePosition();
                else if (notification == ABN_FULLSCREENAPP) SetFullscreenZOrder(message.LParam != IntPtr.Zero);
            }
            else if ((uint)message.Msg == taskbarCreatedMessage)
            {
                registered = false;
                RegisterAppBar();
                HideDeskBand();
                QueuePosition();
            }
            else if (message.Msg == WM_DISPLAYCHANGE || message.Msg == WM_DPICHANGED)
            {
                QueuePosition();
            }
            base.WndProc(ref message);
        }

        private void RegisterAppBar()
        {
            if (registered || !IsHandleCreated) return;
            APPBARDATA data = CreateAppBarData();
            data.uCallbackMessage = callbackMessage;
            registered = AppBarNative.SHAppBarMessage(ABM_NEW, ref data) != UIntPtr.Zero;
        }

        private void RemoveAppBar()
        {
            if (!registered || !IsHandleCreated) return;
            APPBARDATA data = CreateAppBarData();
            AppBarNative.SHAppBarMessage(ABM_REMOVE, ref data);
            registered = false;
        }

        private APPBARDATA CreateAppBarData()
        {
            return new APPBARDATA {
                cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA)),
                hWnd = Handle,
                uEdge = ABE_TOP,
            };
        }

        private void QueuePosition()
        {
            if (closing || positionQueued || !IsHandleCreated) return;
            positionQueued = true;
            BeginInvoke((MethodInvoker)delegate {
                positionQueued = false;
                if (!closing) PositionAppBar();
            });
        }

        private void PositionAppBar()
        {
            if (!registered || closing) return;
            Screen screen = Screen.PrimaryScreen;
            Rectangle bounds = screen.Bounds;
            int dpi = 96;
            try { dpi = (int)AppBarNative.GetDpiForWindow(Handle); }
            catch { }
            int desiredHeight = Math.Max(20, (int)Math.Round(40.0 * dpi / 96.0));
            desiredHeight = Math.Max(2, (int)Math.Round(desiredHeight / 2.0) * 2);

            APPBARDATA data = CreateAppBarData();
            data.rc = new AppBarRect {
                Left = bounds.Left,
                Top = bounds.Top,
                Right = bounds.Right,
                Bottom = bounds.Top + desiredHeight,
            };
            AppBarNative.SHAppBarMessage(ABM_QUERYPOS, ref data);
            data.rc.Bottom = data.rc.Top + desiredHeight;
            AppBarNative.SHAppBarMessage(ABM_SETPOS, ref data);
            Bounds = Rectangle.FromLTRB(data.rc.Left, data.rc.Top, data.rc.Right, data.rc.Bottom);
            if (!fullscreenActive) SetFullscreenZOrder(false);
        }

        private void SetFullscreenZOrder(bool fullscreen)
        {
            fullscreenActive = fullscreen;
            AppBarNative.SetWindowPos(Handle, fullscreen ? HWND_BOTTOM : HWND_TOPMOST, 0, 0, 0, 0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
            TopMost = !fullscreen;
        }

        private void CloseWhenParentExits()
        {
            if (closing || parentProcessId <= 0) return;
            try
            {
                using (Process parent = Process.GetProcessById(parentProcessId))
                    if (!parent.HasExited) return;
            }
            catch { }
            Close();
        }

        private static void HideDeskBand()
        {
            SetDeskBandVisibility(false);
        }

        private static void ShowDeskBand()
        {
            if (Environment.OSVersion.Version.Build < 22000) SetDeskBandVisibility(true);
        }

        private static void SetDeskBandVisibility(bool visible)
        {
            ITrayDeskBand trayDeskBand = null;
            try
            {
                trayDeskBand = (ITrayDeskBand)new TrayDeskBandComObject();
                Guid classId = new Guid(WinTickerDeskBand.ClassId);
                if (visible) trayDeskBand.ShowDeskBand(ref classId);
                else trayDeskBand.HideDeskBand(ref classId);
            }
            catch { }
            finally
            {
                if (trayDeskBand != null && Marshal.IsComObject(trayDeskBand)) Marshal.FinalReleaseComObject(trayDeskBand);
            }
        }
    }

    [StructLayout(LayoutKind.Sequential)]
    internal struct AppBarRect
    {
        internal int Left;
        internal int Top;
        internal int Right;
        internal int Bottom;
    }

    [StructLayout(LayoutKind.Sequential)]
    internal struct APPBARDATA
    {
        internal uint cbSize;
        internal IntPtr hWnd;
        internal uint uCallbackMessage;
        internal uint uEdge;
        internal AppBarRect rc;
        internal IntPtr lParam;
    }

    [ComImport]
    [Guid("E6442437-6C68-4f52-94DD-2CFED267EFB9")]
    internal class TrayDeskBandComObject { }

    [ComImport]
    [Guid("6D67E846-5B9C-4db8-9CBC-DDE12F4254F1")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface ITrayDeskBand
    {
        [PreserveSig] int ShowDeskBand(ref Guid classId);
        [PreserveSig] int HideDeskBand(ref Guid classId);
        [PreserveSig] int IsDeskBandShown(ref Guid classId);
        [PreserveSig] int DeskBandRegistrationChanged();
    }

    internal static class AppBarNative
    {
        internal const int WM_CLOSE = 0x0010;

        [DllImport("shell32.dll", SetLastError = true)]
        internal static extern UIntPtr SHAppBarMessage(uint message, ref APPBARDATA data);
        [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        internal static extern uint RegisterWindowMessage(string value);
        [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        internal static extern IntPtr FindWindow(string className, string windowName);
        [DllImport("user32.dll", SetLastError = true)]
        internal static extern bool PostMessage(IntPtr window, int message, IntPtr wParam, IntPtr lParam);
        [DllImport("user32.dll", SetLastError = true)]
        internal static extern bool ShowWindow(IntPtr window, int command);
        [DllImport("user32.dll", SetLastError = true)]
        internal static extern bool SetWindowPos(IntPtr window, IntPtr insertAfter, int x, int y, int width, int height, uint flags);
        [DllImport("user32.dll")]
        internal static extern uint GetDpiForWindow(IntPtr window);
        [DllImport("user32.dll", SetLastError = true)]
        internal static extern bool SetProcessDpiAwarenessContext(IntPtr value);
        [DllImport("user32.dll", SetLastError = true)]
        internal static extern bool SetProcessDPIAware();
    }
}
