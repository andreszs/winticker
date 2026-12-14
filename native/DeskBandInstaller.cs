using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Threading;
using Microsoft.Win32;

namespace WinTicker.Native
{
    [ComImport]
    [Guid("6D67E846-5B9C-4DB8-9CBC-DDE12F4254F1")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface ITrayDeskBand
    {
        [PreserveSig] int ShowDeskBand(ref Guid clsid);
        [PreserveSig] int HideDeskBand(ref Guid clsid);
        [PreserveSig] int IsDeskBandShown(ref Guid clsid);
        [PreserveSig] int DeskBandRegistrationChanged();
    }

    internal static class DeskBandInstaller
    {
        private const string BandClsid = "{8B9C6CF8-6F58-4B55-8E7D-3F74E0D6A1C2}";
        private const string CategoryClsid = "{00021492-0000-0000-C000-000000000046}";
        private const string TrayBandServiceClsid = "E6442437-6C68-4F52-94DD-2CFED267EFB9";
        private const string AssemblyName = "WinTickerDeskBand, Version=3.2.5.0, Culture=neutral, PublicKeyToken=null";
        private const string AssemblyVersion = "3.2.5.0";
        private const string ClassName = "WinTicker.Native.WinTickerDeskBand";
        private const string RuntimeVersion = "v4.0.30319";
        private const string ClsidKeyPath = @"Software\Classes\CLSID\" + BandClsid;
        private const string ApprovedKeyPath = @"Software\Microsoft\Windows\CurrentVersion\Shell Extensions\Approved";

        public static int Main(string[] args)
        {
            if (args.Length < 1)
            {
                Console.Error.WriteLine("Usage: DeskBandInstaller install|register|uninstall|show|show-wait|hide|status [dll] [executable] [project]");
                return 2;
            }

            try
            {
                string action = args[0].ToLowerInvariant();
                if (action == "install")
                {
                    if (args.Length < 3) throw new ArgumentException("Install requires the DLL and executable paths, plus the project path for an unpackaged Electron app.");
                    int existingVisibility = IsShown();
                    Register(Path.GetFullPath(args[1]), Path.GetFullPath(args[2]), ProjectArgument(args));
                    NotifyRegistrationChanged();
                    if (existingVisibility == 0)
                    {
                        Console.WriteLine("WinTicker DeskBand registered and already visible. The updated DLL will load with the next Explorer session.");
                        return 0;
                    }
                    int result = Show(true);
                    Console.WriteLine("WinTicker DeskBand registered. ShowDeskBand HRESULT: 0x" + result.ToString("X8"));
                    return result < 0 ? 1 : 0;
                }
                if (action == "register")
                {
                    if (args.Length < 3) throw new ArgumentException("Register requires the DLL and executable paths, plus the project path for an unpackaged Electron app.");
                    Register(Path.GetFullPath(args[1]), Path.GetFullPath(args[2]), ProjectArgument(args));
                    NotifyRegistrationChanged();
                    Console.WriteLine("WinTicker DeskBand registered without changing visibility.");
                    return 0;
                }
                if (action == "uninstall")
                {
                    Show(false);
                    Unregister();
                    NotifyRegistrationChanged();
                    Console.WriteLine("WinTicker DeskBand unregistered.");
                    return 0;
                }
                if (action == "show") return Show(true) < 0 ? 1 : 0;
                if (action == "show-wait") return ShowAndWait();
                if (action == "hide") return Show(false) < 0 ? 1 : 0;
                if (action == "status")
                {
                    int status = IsShown();
                    Console.WriteLine("IsDeskBandShown HRESULT: 0x" + status.ToString("X8"));
                    return status < 0 ? 1 : 0;
                }
                throw new ArgumentException("Unknown action: " + action);
            }
            catch (Exception error)
            {
                Console.Error.WriteLine(error.ToString());
                return 1;
            }
        }

        // A packaged WinTicker.exe starts the app by itself; only the development
        // electron.exe needs the project folder as its first argument.
        private static string ProjectArgument(string[] args)
        {
            return args.Length >= 4 && !String.IsNullOrWhiteSpace(args[3]) ? Path.GetFullPath(args[3]) : null;
        }

        private static void Register(string dllPath, string electronPath, string projectPath)
        {
            if (!File.Exists(dllPath)) throw new FileNotFoundException("DeskBand DLL not found.", dllPath);
            if (!File.Exists(electronPath)) throw new FileNotFoundException("WinTicker executable not found.", electronPath);

            bool machineWide = IsElevated();
            RegistryKey hive = machineWide ? Registry.LocalMachine : Registry.CurrentUser;
            using (RegistryKey clsid = hive.CreateSubKey(ClsidKeyPath))
            {
                clsid.SetValue(null, "WinTicker");
                using (RegistryKey server = clsid.CreateSubKey("InprocServer32"))
                {
                    WriteServerValues(server, dllPath);
                    using (RegistryKey version = server.CreateSubKey(AssemblyVersion)) WriteServerValues(version, dllPath);
                }
                using (RegistryKey category = clsid.CreateSubKey(@"Implemented Categories\" + CategoryClsid)) { }
            }

            using (RegistryKey approved = hive.CreateSubKey(ApprovedKeyPath))
                approved.SetValue(BandClsid, "WinTicker");
            // A per-user registration from an earlier install would shadow the
            // machine-wide one in non-elevated processes with stale values.
            if (machineWide) RemoveRegistration(Registry.CurrentUser);
            Console.WriteLine(machineWide
                ? "DeskBand class registered for all users (HKLM), because this process is elevated."
                : "DeskBand class registered for the current user (HKCU).");
            // The band reads these per-user settings from the user's own hive.
            using (RegistryKey app = Registry.CurrentUser.CreateSubKey(@"Software\WinTicker"))
                WriteAppValues(app, electronPath, projectPath, dllPath);
            // Compatibility alias for the already loaded 2.x DeskBand during the in-place rename.
            using (RegistryKey legacyApp = Registry.CurrentUser.CreateSubKey(@"Software\TickerPin"))
                WriteAppValues(legacyApp, electronPath, projectPath, dllPath);
            NativeMethods.SHChangeNotify(0x08000000, 0, IntPtr.Zero, IntPtr.Zero);
        }

        private static void WriteAppValues(RegistryKey key, string electronPath, string projectPath, string dllPath)
        {
            key.SetValue("ElectronPath", electronPath);
            if (projectPath == null) key.DeleteValue("ProjectPath", false);
            else key.SetValue("ProjectPath", projectPath);
            key.SetValue("DeskBandDll", dllPath);
        }

        private static void WriteServerValues(RegistryKey key, string dllPath)
        {
            key.SetValue(null, "mscoree.dll");
            key.SetValue("ThreadingModel", "Apartment");
            key.SetValue("Class", ClassName);
            key.SetValue("Assembly", AssemblyName);
            key.SetValue("RuntimeVersion", RuntimeVersion);
            key.SetValue("CodeBase", new Uri(dllPath).AbsoluteUri);
        }

        private static void Unregister()
        {
            RemoveRegistration(Registry.CurrentUser);
            if (IsElevated()) RemoveRegistration(Registry.LocalMachine);
            else if (IsRegistered(Registry.LocalMachine))
                Console.Error.WriteLine("A machine-wide (HKLM) registration remains; run uninstall from an elevated prompt to remove it.");
            Registry.CurrentUser.DeleteSubKeyTree(@"Software\WinTicker", false);
            Registry.CurrentUser.DeleteSubKeyTree(@"Software\TickerPin", false);
        }

        // COM ignores per-user (HKCU) class registrations in any process above
        // medium integrity. With User Account Control turned off, Explorer runs
        // elevated for an administrator, so a per-user DeskBand is still listed
        // under Toolbars but never loads (activation fails with 0x80070002). An
        // elevated registrar is the sign of that case, so it registers the band
        // for all users under HKLM, which elevated and standard Explorer both read.
        private static bool IsElevated()
        {
            using (WindowsIdentity identity = WindowsIdentity.GetCurrent())
                return new WindowsPrincipal(identity).IsInRole(WindowsBuiltInRole.Administrator);
        }

        private static bool IsRegistered(RegistryKey hive)
        {
            using (RegistryKey clsid = hive.OpenSubKey(ClsidKeyPath)) return clsid != null;
        }

        private static void RemoveRegistration(RegistryKey hive)
        {
            hive.DeleteSubKeyTree(ClsidKeyPath, false);
            using (RegistryKey approved = hive.OpenSubKey(ApprovedKeyPath, true))
                if (approved != null) approved.DeleteValue(BandClsid, false);
        }

        private static ITrayDeskBand GetService()
        {
            Type type = Type.GetTypeFromCLSID(new Guid(TrayBandServiceClsid), true);
            return (ITrayDeskBand)Activator.CreateInstance(type);
        }

        private static void NotifyRegistrationChanged()
        {
            ITrayDeskBand service = null;
            try { service = GetService(); service.DeskBandRegistrationChanged(); }
            finally { if (service != null && Marshal.IsComObject(service)) Marshal.FinalReleaseComObject(service); }
        }

        private static int Show(bool visible)
        {
            ITrayDeskBand service = null;
            try
            {
                service = GetService();
                Guid clsid = new Guid(BandClsid);
                return visible ? service.ShowDeskBand(ref clsid) : service.HideDeskBand(ref clsid);
            }
            finally { if (service != null && Marshal.IsComObject(service)) Marshal.FinalReleaseComObject(service); }
        }

        private static int IsShown()
        {
            ITrayDeskBand service = null;
            try
            {
                service = GetService();
                Guid clsid = new Guid(BandClsid);
                return service.IsDeskBandShown(ref clsid);
            }
            finally { if (service != null && Marshal.IsComObject(service)) Marshal.FinalReleaseComObject(service); }
        }

        private static int ShowAndWait()
        {
            ITrayDeskBand service = null;
            try
            {
                service = GetService();
                Guid clsid = new Guid(BandClsid);
                int showResult = service.ShowDeskBand(ref clsid);
                Console.WriteLine("ShowDeskBand HRESULT: 0x" + showResult.ToString("X8"));
                if (showResult < 0) return 1;
                for (int attempt = 0; attempt < 120; attempt++)
                {
                    int status = service.IsDeskBandShown(ref clsid);
                    if (status == 0)
                    {
                        Console.WriteLine("WinTicker DeskBand is visible.");
                        return 0;
                    }
                    Thread.Sleep(500);
                }
                Console.Error.WriteLine("WinTicker DeskBand was not confirmed within 60 seconds.");
                return 3;
            }
            finally { if (service != null && Marshal.IsComObject(service)) Marshal.FinalReleaseComObject(service); }
        }
    }

    internal static class NativeMethods
    {
        [DllImport("shell32.dll")] internal static extern void SHChangeNotify(uint wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);
    }
}
