@echo off
rem TRACE setup for a new computer. This file is kept ASCII-only on purpose: with chcp 65001 and
rem Chinese text, cmd misreads lines in a real console window (it once ran "tall" instead of
rem "call npm install"). The steps and the Chinese messages are in scripts\install.ps1.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install.ps1"
echo.
pause
