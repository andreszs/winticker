$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$compiler = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$outputDir = Join-Path $projectRoot 'native\bin'
$stagingDir = Join-Path $outputDir 'staging'
$bandSource = Join-Path $projectRoot 'native\WinTickerDeskBand.cs'
$installerSource = Join-Path $projectRoot 'native\DeskBandInstaller.cs'
$buildId = [DateTime]::UtcNow.ToString('yyyyMMddHHmmssfff')
$bandDll = Join-Path $outputDir "WinTickerDeskBand.$buildId.dll"
$stagingBandDll = Join-Path $stagingDir 'WinTickerDeskBand.dll'
$bandPathFile = Join-Path $outputDir 'deskband-build-path.txt'
$installerExe = Join-Path $outputDir 'WinTickerDeskBandInstaller.exe'

if (-not (Test-Path -LiteralPath $compiler)) {
  throw "The 64-bit .NET Framework C# compiler was not found: $compiler"
}

New-Item -ItemType Directory -Path $outputDir -Force | Out-Null
New-Item -ItemType Directory -Path $stagingDir -Force | Out-Null

& $compiler /nologo /target:library /platform:x64 /optimize+ /out:$stagingBandDll /reference:System.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll $bandSource
if ($LASTEXITCODE -ne 0) { throw 'WinTickerDeskBand compilation failed.' }
Copy-Item -LiteralPath $stagingBandDll -Destination $bandDll -Force
Set-Content -LiteralPath $bandPathFile -Value $bandDll -Encoding UTF8

& $compiler /nologo /target:exe /platform:x64 /optimize+ /out:$installerExe /reference:System.dll $installerSource
if ($LASTEXITCODE -ne 0) { throw 'DeskBandInstaller compilation failed.' }

Write-Host "Built $bandDll"
Write-Host "Built $installerExe"
