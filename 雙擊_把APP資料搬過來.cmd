@echo off
powershell -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0scripts\move-app-data.ps1"
echo.
pause
