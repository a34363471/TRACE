@echo off
rem Stops TRACE: first asks it to close properly (it stops any AI call in progress and writes it in the ledger), then frees the port if needed.
powershell -NoProfile -Command "try { Invoke-RestMethod -Method Post -Uri http://127.0.0.1:5320/api/shutdown -Headers @{ 'x-trace' = '1' } -TimeoutSec 5 | Out-Null; Start-Sleep -Milliseconds 800 } catch {}; Get-NetTCPConnection -LocalPort 5320 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }"
