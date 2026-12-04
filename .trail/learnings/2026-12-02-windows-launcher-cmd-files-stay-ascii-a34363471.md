---
title: Windows launcher .cmd files stay ASCII-only; the setup and start steps with Chinese messages live in PowerShell scripts
author: a34363471
date: 2026-12-02
branch: main
cost: { minutes: 16, tokens: 138824 }
id: l-cd720956
scope: repo
status: active
src: agent
touches:
  - README.md
  - app/tests/features.mjs
  - ".agents/skills/huashu-motion/LICENSE"
  - SETUP.md
  - app/public/deck-samples/e01.html
  - app/public/deck-samples/e02.html
  - app/public/deck-samples/e03.html
  - app/public/deck-samples/e04.html
  - app/public/deck-samples/e05.html
---

## Decided
安裝 TRACE.cmd and 啟動 TRACE.cmd contain only ASCII and just call scripts/install.ps1 and scripts/start.ps1. All Chinese messages and all real steps (Node check and winget offer, npm install, build, skill link, Edge app window) live in the .ps1 files, saved as UTF-8 with BOM.

Why: on 2026-12-03, installing the ZIP downloaded from GitHub into a new folder failed with "'tall' is not recognized" instead of running "call npm install". A UTF-8 batch file with Chinese text that switches the console with `chcp 65001` is misread by cmd in a real console window: it loses its place in the file and runs half a line. Before that, a `goto :label` added that day had already broken it the same way (cmd finds labels by byte position).

## Tried and ruled out
- Replacing goto with if-blocks: still broke in a real console window.
- Testing by running the .cmd from a tool shell with output piped: it passed there, because without a real console `chcp` changes nothing. Only a real console window (Start-Process, or a double-click) reproduces it.

## Watch out
Windows PowerShell 5.1 reads a .ps1 without BOM as the ANSI code page, so Chinese text turns to mojibake. Keep the BOM.
To check the installer, run it in a real console window: Start-Process powershell -File <script that runs cmd /c "echo.| 安裝 TRACE.cmd"> with Start-Transcript. Or install the GitHub ZIP into a new folder.

In the code: 安裝 TRACE.cmd, 啟動 TRACE.cmd, scripts/install.ps1, scripts/start.ps1. A test at the end of app/tests/features.mjs checks every root .cmd for no goto/labels, CRLF and ASCII-only, and that every scripts/*.ps1 with non-ASCII text has a BOM. TRACE_NO_SHORTCUT=1 skips the desktop shortcut; TRACE_PORT picks the port.
