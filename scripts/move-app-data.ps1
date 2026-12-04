# Copies the TRACE app's data from AppData into the repo's own-files folder. Copy only: nothing is deleted or changed at the source.
# Must be started by the user (double-click), not by an AI session: Claude desktop sees a mixed view of AppData.
# TRACE_MOVE_SRC / TRACE_MOVE_DEST / TRACE_MOVE_PRIVATE exist for testing with made-up data.
$ErrorActionPreference = 'Stop'
$testing = [bool]$env:TRACE_MOVE_SRC
$src = if ($testing) { $env:TRACE_MOVE_SRC } else { Join-Path $env:LOCALAPPDATA 'TRACE' }
$dest = if ($env:TRACE_MOVE_DEST) { $env:TRACE_MOVE_DEST } else { Join-Path (Split-Path -Parent $PSScriptRoot) 'data' }
$private = if ($testing) { $env:TRACE_MOVE_PRIVATE } else { Get-ChildItem (Join-Path $env:LOCALAPPDATA 'Packages') -Directory -Filter 'Claude_*' -ErrorAction SilentlyContinue | ForEach-Object { Join-Path $_.FullName 'LocalCache\Local\TRACE' } | Where-Object { Test-Path $_ } | Select-Object -First 1 }
$skip = 'edge-profile', 'work', 'accounts'   # browser cache, AI work folder and account logins stay in AppData

if (Test-Path -LiteralPath (Join-Path $dest 'trace.db')) { Write-Host '已經搬過了，不用再搬。'; exit 0 }
if (-not $testing) {
  $running = (Get-NetTCPConnection -LocalPort 5320 -State Listen -ErrorAction SilentlyContinue) -or
    (Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'msedge.exe' -and $_.CommandLine -like '*TRACE\edge-profile*' })
  if ($running) { Write-Host 'TRACE 還開著。請先關掉 TRACE 視窗（或雙擊 C:\dev\TRACE 裡的「停止 TRACE.cmd」），再雙擊一次。'; exit 1 }
}
if (-not (Test-Path -LiteralPath (Join-Path $src 'trace.db'))) { Write-Host "找不到 APP 資料：$src"; exit 1 }
if (Test-Path -LiteralPath $dest) {
  if (Get-ChildItem -LiteralPath $dest -Force) { Write-Host "目的地不是空的，先不動：$dest"; exit 1 }
  Remove-Item -LiteralPath $dest
}

$tmp = $dest + '_搬移中_' + (Get-Date -Format 'MMdd_HHmmss')
$quiet = '/R:1', '/W:1', '/NFL', '/NDL', '/NJH', '/NJS', '/NP'
Write-Host '複製中，請稍等…'
$exclude = @($skip | ForEach-Object { Join-Path $src $_ })
robocopy $src $tmp /E /XJ /XD $exclude $quiet | Out-Null
if ($LASTEXITCODE -ge 8) { Write-Host "複製失敗（robocopy $LASTEXITCODE）。原本的資料沒有變。"; exit 1 }

# every source file must have arrived with the same size
$root = (Get-Item -LiteralPath $src).FullName.TrimEnd('\')
$bad = @(Get-ChildItem -LiteralPath $root -Force | Where-Object { $_.Name -notin $skip } | ForEach-Object {
    if ($_.PSIsContainer) { Get-ChildItem -LiteralPath $_.FullName -Recurse -File -Force } else { $_ }
  } | Where-Object {
    $t = $tmp + $_.FullName.Substring($root.Length)
    -not (Test-Path -LiteralPath $t) -or (Get-Item -LiteralPath $t -Force).Length -ne $_.Length
  })
if ($bad.Count) { Write-Host "有 $($bad.Count) 個檔案沒有複製完整，先不切換。原本的資料沒有變。"; exit 1 }

# works that AI sessions saved into Claude's private copy of AppData: add only what is missing
if ($private -and (Test-Path -LiteralPath $private)) {
  foreach ($f in 'decks', 'videos', 'files', 'styles', 'models', 'voice', 'skill-docs') {
    $from = Join-Path $private $f
    if (Test-Path -LiteralPath $from) {
      robocopy $from (Join-Path $tmp $f) /E /XJ /XC /XN /XO $quiet | Out-Null
      if ($LASTEXITCODE -ge 8) { Write-Host "補檔失敗（$f）。原本的資料沒有變。"; exit 1 }
    }
  }
}
Rename-Item -LiteralPath $tmp -NewName (Split-Path -Leaf $dest)
Write-Host '完成。下次打開 TRACE 就會用新位置；舊資料還留在原處，沒有刪除。'
exit 0
