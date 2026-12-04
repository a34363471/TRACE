---
title: "Excel charts are native Excel charts made through the installed Excel, and the guild needs its own place to pick design directions"
author: a34363471
date: 2026-11-18
branch: guild/stage-1-hall
cost: { minutes: 29, tokens: 161285 }
id: l-54524e04
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - docs/guild/ARCHITECTURE.md
  - docs/guild/CHANGELOG.md
  - docs/guild/KNOWN_ISSUES.md
  - public/guild/assets/furniture/LICENSE-KayKit-CC0.txt
  - public/guild/assets/furniture/armchair.bin
  - public/guild/assets/furniture/armchair.gltf
  - public/guild/assets/furniture/armchair_pillows.bin
  - public/guild/assets/furniture/armchair_pillows.gltf
  - public/guild/assets/furniture/bed_single_A.bin
---

## Decided
Xiaolv's Excel files still get PNG charts from ExcelJS (it cannot write chart objects), then, when Microsoft Excel is installed, a PowerShell script opens the file through Excel COM, deletes those pictures and adds native charts at the same spot with series linked to the sheet ranges, because the boss wants charts that follow the data. Without Excel, or if the script fails, the picture charts stay. The PNGs are still made because Word and PPT colleagues embed them.

## Tried and ruled out
Counting ChartObjects to check charts: picture charts show 0, so a file with 4 picture charts looked chart-less; count Shapes of type 13 for pictures.

## Watch out
Windows PowerShell 5.1 reads a .ps1 without a UTF-8 BOM as ANSI, so Chinese strings break the parse; save scripts with a BOM. The number format '#,##0.##' shows integers as "20." in Excel. The guild archive had no UI for awaitPick after the old office was removed, so design decks and director videos waited forever; the archive now shows the previews with pick buttons.

In the code: scripts/excel_native_charts.ps1; server/docgen.js buildExcel (nativeCharts, toNativeCharts, hasExcel, intCols); public/guild/views/archive.js sub() pick box
