$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$iconBuilder = Join-Path $PSScriptRoot 'build-icons.cjs'
$electronExe = Join-Path $projectRoot 'node_modules\electron\dist\electron.exe'
$iconPath = Join-Path $projectRoot 'native\bin\WinTicker.ico'
$shortcutPath = Join-Path ([Environment]::GetFolderPath('Desktop')) 'WinTicker.lnk'

if (-not (Test-Path -LiteralPath $electronExe)) {
  throw "Electron executable not found: $electronExe"
}

& node $iconBuilder
if ($LASTEXITCODE -ne 0) { throw 'WinTicker icon generation failed.' }

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $electronExe
$shortcut.Arguments = '"' + $projectRoot + '"'
$shortcut.WorkingDirectory = $projectRoot
$shortcut.IconLocation = "$iconPath,0"
$shortcut.Description = 'WinTicker live market quotes'
$shortcut.Save()

Write-Host "Installed $shortcutPath"
