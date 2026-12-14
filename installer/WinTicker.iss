; WinTicker desktop installer (Inno Setup 6).
;
; Build it with `npm run installer:build`, which packages the app and passes:
;   AppVersion   version from package.json, e.g. 0.3.0
;   SourceDir    the unpacked app (dist\desktop\win-unpacked)
;   DeskBandDll  the freshly compiled DeskBand assembly
;   OutputDir    where WinTicker-Setup-<version>.exe is written
;
; WinTicker installs per user, without administrator rights: the DeskBand is a
; per-user shell extension registered under HKCU. With UAC turned off, Setup runs
; with the full administrator token and the registrar uses HKLM instead, because
; an elevated Explorer ignores per-user COM registrations. On Windows 10 the installer
; registers and shows the band; Windows 11 removed DeskBands, so there the app
; uses its top-of-screen AppBar instead.

#ifndef AppVersion
  #error AppVersion must be defined, e.g. /DAppVersion=0.3.0
#endif
#ifndef SourceDir
  #define SourceDir "..\dist\desktop\win-unpacked"
#endif
#ifndef DeskBandDll
  #define DeskBandDll "..\native\bin\staging\WinTickerDeskBand.dll"
#endif
#ifndef OutputDir
  #define OutputDir "..\dist\installer"
#endif

#define AppName "WinTicker"
#define AppExe "WinTicker.exe"
#define NativeDir "resources\app.asar.unpacked\native\bin"
; Explorer keeps a loaded DeskBand assembly locked until it restarts, so each
; version installs its own file instead of overwriting the one in use.
#define DeskBandFile "WinTickerDeskBand." + AppVersion + ".dll"

[Setup]
AppId={{3F2B8D61-7C4E-4E0A-9B6D-5A1E2C7F9D40}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher=Argim.net
AppPublisherURL=https://github.com/andreszs/winticker
AppSupportURL=https://github.com/andreszs/winticker/issues
AppUpdatesURL=https://github.com/andreszs/winticker/releases
VersionInfoVersion={#AppVersion}
VersionInfoProductName={#AppName}
VersionInfoDescription={#AppName} Setup
DefaultDirName={autopf}\{#AppName}
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
OutputDir={#OutputDir}
OutputBaseFilename=WinTicker-Setup-{#AppVersion}
SetupIconFile=..\native\bin\WinTicker.ico
UninstallDisplayIcon={app}\{#AppExe}
UninstallDisplayName={#AppName}
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
; WinTicker is closed through its own --quit command in PrepareToInstall.
; Restart Manager would otherwise also offer to close Explorer, which has the
; DeskBand loaded.
CloseApplications=no
RestartApplications=no

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"
Name: "spanish"; MessagesFile: "compiler:Languages\Spanish.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#DeskBandDll}"; DestDir: "{app}\{#NativeDir}"; DestName: "{#DeskBandFile}"; Flags: ignoreversion restartreplace uninsrestartdelete; Check: UsesDeskBand

[Icons]
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\{#AppExe}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#NativeDir}\WinTickerDeskBandInstaller.exe"; Parameters: "install ""{app}\{#NativeDir}\{#DeskBandFile}"" ""{app}\{#AppExe}"""; StatusMsg: "Registering the WinTicker taskbar toolbar..."; Flags: runhidden waituntilterminated; Check: UsesDeskBand
Filename: "{app}\{#AppExe}"; Description: "{cm:LaunchProgram,{#AppName}}"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "{app}\{#AppExe}"; Parameters: "--quit"; Flags: runhidden waituntilterminated; RunOnceId: "QuitWinTicker"
Filename: "{app}\{#NativeDir}\WinTickerAppBar.exe"; Parameters: "--stop"; Flags: runhidden waituntilterminated skipifdoesntexist; RunOnceId: "StopAppBar"
Filename: "{app}\{#NativeDir}\WinTickerDeskBandInstaller.exe"; Parameters: "uninstall"; Flags: runhidden waituntilterminated skipifdoesntexist; RunOnceId: "UnregisterDeskBand"

[UninstallDelete]
; Assemblies of earlier versions that Explorer had loaded during an upgrade.
Type: files; Name: "{app}\{#NativeDir}\WinTickerDeskBand.*.dll"

[Code]
const
  RunKey = 'Software\Microsoft\Windows\CurrentVersion\Run';
  StartupApprovedKey = 'Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run';
  StartupValue = 'net.argim.winticker';

function UsesDeskBand: Boolean;
var
  Version: TWindowsVersion;
begin
  GetWindowsVersionEx(Version);
  Result := Version.Build < 22000;
end;

// Asks a running WinTicker to quit through its single-instance --quit command,
// so it stops its AppBar and hides the DeskBand before files are replaced.
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ExePath: String;
  ResultCode: Integer;
begin
  Result := '';
  ExePath := ExpandConstant('{app}\{#AppExe}');
  if FileExists(ExePath) then
  begin
    Exec(ExePath, '--quit', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
    Sleep(2000);
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usPostUninstall then
  begin
    RegDeleteValue(HKCU, RunKey, StartupValue);
    RegDeleteValue(HKCU, StartupApprovedKey, StartupValue);
  end;
end;
