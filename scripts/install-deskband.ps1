$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$builder = Join-Path $PSScriptRoot 'build-deskband.ps1'
$shortcutInstaller = Join-Path $PSScriptRoot 'install-shortcut.ps1'
$bandPathFile = Join-Path $projectRoot 'native\bin\deskband-build-path.txt'
$installerExe = Join-Path $projectRoot 'native\bin\WinTickerDeskBandInstaller.exe'
$electronExe = Join-Path $projectRoot 'node_modules\electron\dist\electron.exe'

& $builder
$bandDll = (Get-Content -LiteralPath $bandPathFile -Raw).Trim()
if (-not (Test-Path -LiteralPath $electronExe)) {
  throw "Electron executable not found: $electronExe"
}

& $installerExe install $bandDll $electronExe $projectRoot
if ($LASTEXITCODE -ne 0) { throw "DeskBand installation failed with exit code $LASTEXITCODE." }

& $shortcutInstaller
if ($LASTEXITCODE -ne 0) { throw 'WinTicker shortcut installation failed.' }
