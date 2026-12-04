# TRACE launcher, started by 啟動 TRACE.cmd: builds the UI if needed, starts the local server (hidden), opens TRACE
# in an Edge app window, and stops the server again when that window is closed. TRACE_PORT (default 5320) is the port.
# Kept out of the .cmd because Chinese text with chcp 65001 makes cmd misread lines in a real console window.
$app = Join-Path (Split-Path $PSScriptRoot -Parent) 'app'
Set-Location $app
if (-not $env:TRACE_PORT) { $env:TRACE_PORT = '5320' }
$port = $env:TRACE_PORT
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Write-Host '找不到 Node.js，請先雙擊「安裝 TRACE.cmd」。' -ForegroundColor Red; Read-Host '按 Enter 關閉'; exit 1 }
if (-not (Test-Path 'node_modules')) { Write-Host '第一次啟動：安裝套件中…'; npm.cmd install --no-fund --no-audit }
if (-not (Test-Path 'dist\index.html')) { Write-Host '建置畫面中…'; npx.cmd vite build }
$srv = $null
if (-not (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)) {
  $srv = Start-Process node -ArgumentList 'server/index.mjs' -WorkingDirectory $app -WindowStyle Hidden -PassThru
  Start-Sleep -Milliseconds 1500
}
$edgeProfile = Join-Path $env:LOCALAPPDATA 'TRACE\edge-profile'
Start-Process (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe') -ArgumentList ('--app=http://127.0.0.1:' + $port + '/'), '--window-size=1600,900', ('--user-data-dir="' + $edgeProfile + '"'), '--no-first-run'
Write-Host ('TRACE 已打開（http://127.0.0.1:' + $port + '/）。關掉 TRACE 視窗後，這個視窗會自己結束。')
Start-Sleep -Seconds 3
while (Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'msedge.exe' -and $_.CommandLine -like '*TRACE\edge-profile*' }) { Start-Sleep -Seconds 2 }
if ($srv) { Stop-Process -Id $srv.Id -Force -ErrorAction SilentlyContinue }
