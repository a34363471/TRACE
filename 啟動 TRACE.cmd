@echo off
rem TRACE launcher, kept ASCII-only (see the setup .cmd). The steps are in scripts\start.ps1:
rem build the UI if needed, start the local server hidden, open TRACE in an Edge app window,
rem and stop the server when that window is closed. TRACE_PORT changes the port (default 5320).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start.ps1"
