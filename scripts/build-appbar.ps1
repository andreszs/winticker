$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$compiler = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$outputDir = Join-Path $projectRoot 'native\bin'
$outputPath = Join-Path $outputDir 'WinTickerAppBar.exe'
$bandSource = Join-Path $projectRoot 'native\WinTickerDeskBand.cs'
$appBarSource = Join-Path $projectRoot 'native\WinTickerAppBar.cs'

if (-not (Test-Path -LiteralPath $compiler)) {
  throw "The 64-bit .NET Framework C# compiler was not found: $compiler"
}

New-Item -ItemType Directory -Path $outputDir -Force | Out-Null

& $compiler /nologo /target:winexe /platform:x64 /optimize+ /out:$outputPath /main:WinTicker.Native.AppBarProgram /reference:System.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll $bandSource $appBarSource
if ($LASTEXITCODE -ne 0) { throw 'WinTicker AppBar compilation failed.' }

Write-Host "Built $outputPath"
