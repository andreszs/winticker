$ErrorActionPreference = 'Stop'

# Builds dist\installer\WinTicker-Setup-<version>.exe: compiles the native
# helpers, packages the desktop app with electron-builder and compiles
# installer\WinTicker.iss with Inno Setup 6.

$projectRoot = Split-Path -Parent $PSScriptRoot
$version = (Get-Content -LiteralPath (Join-Path $projectRoot 'package.json') -Raw | ConvertFrom-Json).version
$sourceDir = Join-Path $projectRoot 'dist\desktop\win-unpacked'
$deskBandDll = Join-Path $projectRoot 'native\bin\staging\WinTickerDeskBand.dll'
$outputDir = Join-Path $projectRoot 'dist\installer'
$script = Join-Path $projectRoot 'installer\WinTicker.iss'

function Find-InnoCompiler {
  $command = Get-Command 'ISCC.exe' -ErrorAction SilentlyContinue
  if ($command) { return $command.Source }
  $roots = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\Inno Setup 6'),
    (Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6'),
    (Join-Path $env:ProgramFiles 'Inno Setup 6')
  )
  foreach ($root in $roots) {
    $candidate = Join-Path $root 'ISCC.exe'
    if (Test-Path -LiteralPath $candidate) { return $candidate }
  }
  throw 'Inno Setup 6 was not found. Install it from https://jrsoftware.org/isinfo.php (or: winget install JRSoftware.InnoSetup).'
}

$iscc = Find-InnoCompiler

Push-Location $projectRoot
try {
  & npm run icons:build --silent
  if ($LASTEXITCODE -ne 0) { throw 'Icon generation failed.' }
  & npm run appbar:build --silent
  if ($LASTEXITCODE -ne 0) { throw 'AppBar build failed.' }
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'build-deskband.ps1')
  if ($LASTEXITCODE -ne 0) { throw 'DeskBand build failed.' }
  & npx electron-builder --config electron-builder.desktop.config.cjs --win dir
  if ($LASTEXITCODE -ne 0) { throw 'electron-builder failed.' }
} finally {
  Pop-Location
}

& $iscc "/DAppVersion=$version" "/DSourceDir=$sourceDir" "/DDeskBandDll=$deskBandDll" "/DOutputDir=$outputDir" $script
if ($LASTEXITCODE -ne 0) { throw "Inno Setup failed with exit code $LASTEXITCODE." }

Write-Host "Built $(Join-Path $outputDir "WinTicker-Setup-$version.exe")"
