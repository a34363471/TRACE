# TRACE setup for a new computer (for example a school PC), started by 安裝 TRACE.cmd: checks Node.js (offers to
# install it with winget), installs packages, builds the screens, links the shared skills for Claude Code and checks
# the Claude CLI. Safe to run again. The Chinese messages live here, not in the .cmd: with chcp 65001 and Chinese
# text, cmd misreads lines in a real console window (it once ran "tall" instead of "call npm install").
# TRACE_NO_SHORTCUT=1 skips the desktop shortcut (used when testing).
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root
function Stop-Setup($msg) { Write-Host ('[X] ' + $msg) -ForegroundColor Red; exit 1 }
Write-Host ''
Write-Host '=== TRACE 安裝 ==='
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host '[!] 這台電腦還沒有 Node.js（TRACE 需要 22.5 以上）。' -ForegroundColor Yellow
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { Stop-Setup '請到 https://nodejs.org 下載 LTS 版安裝，再執行一次。' }
  $answer = Read-Host '要現在用 winget 自動安裝 Node.js LTS 嗎？(Y/N)'
  if ($answer -notmatch '^[Yy]') { Stop-Setup '請到 https://nodejs.org 下載 LTS 版安裝，再執行一次。' }
  winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements
  if ($LASTEXITCODE -ne 0) { Stop-Setup 'Node.js 安裝失敗，請到 https://nodejs.org 手動安裝。' }
  $env:Path = (Join-Path $env:ProgramFiles 'nodejs') + ';' + $env:Path
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Write-Host '[!] Node.js 已裝好，請關掉這個視窗，再雙擊一次「安裝 TRACE.cmd」。'; exit 0 }
}
$v = (node -v).TrimStart('v').Split('.') | ForEach-Object { [int]$_ }
if ($v[0] -lt 22 -or ($v[0] -eq 22 -and $v[1] -lt 5)) { Stop-Setup ('Node.js 版本太舊（' + (node -v) + '），需要 22.5 以上。') }
Write-Host ('[v] Node.js ' + (node -v)) -ForegroundColor Green
Set-Location (Join-Path $root 'app')
Write-Host '安裝套件中（第一次要幾分鐘）…'
npm.cmd install --no-fund --no-audit
if ($LASTEXITCODE -ne 0) { Stop-Setup '套件安裝失敗' }
Write-Host '建置畫面中…'
npm.cmd run build
if ($LASTEXITCODE -ne 0) { Stop-Setup '建置失敗' }
Set-Location $root
if (-not (Test-Path '.claude\skills')) { cmd /c mklink /J ".claude\skills" ".agents\skills" | Out-Null; if (Test-Path '.claude\skills') { Write-Host '[v] 已把 skill 連結給 Claude Code' -ForegroundColor Green } }
# GitHub guard: on a downloaded copy, refuse commits that would publish private files or keys (scripts/check-private.mjs)
if ((Test-Path '.git') -and (Get-Command git -ErrorAction SilentlyContinue)) { git config core.hooksPath scripts/githooks; Write-Host '[v] 已開啟 GitHub 防護（私人檔案和金鑰不會被上傳）' -ForegroundColor Green }
Write-Host ''
if (-not $env:TRACE_NO_SHORTCUT) { Write-Host '建立桌面捷徑…'; & (Join-Path $PSScriptRoot 'make-shortcut.ps1') }
Write-Host '[v] 基本包裝好了。' -ForegroundColor Green
Write-Host ''
Write-Host '接下來像遊戲下載資源包：雙擊「啟動 TRACE.cmd」→ 右上角頭像「帳號與設定」→「資源包與搬家」。' -ForegroundColor Cyan
Write-Host '  每一包都寫了「裝了能用什麼」和大小，需要哪個功能再裝哪一包。' -ForegroundColor Cyan
Write-Host '  至少要裝一個「AI 大腦」（Claude 或 Codex）並登入，才能做簡報和報告；聊天要裝「本機聊天包」。' -ForegroundColor Cyan
Write-Host '  從別台電腦帶資料過來：在同一頁按「匯入資料」，選搬家的 zip。' -ForegroundColor Cyan
