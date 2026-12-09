---
title: Homework screenshots go at the end of the Word file and are never sent to the AI
author: A34363471
date: 2026-12-07
branch: main
cost: { minutes: 31, tokens: 290670 }
id: l-674e26ef
scope: repo
status: active
src: agent
touches:
  - "我的檔案/5_製作筆記/影片製作系統/程式/engine.py"
  - "我的檔案/5_製作筆記/影片製作系統/程式/render.py"
  - "我的檔案/5_製作筆記/影片製作系統/程式/shots.py"
  - "我的檔案/5_製作筆記/影片製作系統/程式/shots2.py"
  - "我的檔案/5_製作筆記/影片製作系統/qa/ocr.ps1"
  - "我的檔案/5_製作筆記/TRACE_介紹片_v7/成果.md"
  - app/src/report.tsx
  - app/server/report.mjs
  - app/server/index.mjs
---

## Decided
2026-12-07: 創作室's 作業／報告 takes reference files (docx, txt, md), the user's own notes and screenshots. Only text and the picture captions reach the AI; the pictures are added to the exported .docx afterwards as an appendix, so they work with any provider and with a Word template. The prompt tells the AI to write 【待補】 instead of inventing results.
## Tried and ruled out
Letting the AI look at the pictures: only one provider could read them and it would upload the user's screenshots.
## Watch out
The thumbnail is served under /report-shot/, not /api, because an img tag cannot send the app's header. PDF and photo reference material are not read yet.
In the code: app/src/report.tsx (ReportSources, sourceBrief), app/server/report.mjs (appendImages), app/server/index.mjs (/api/report/ref, /api/report/image).
