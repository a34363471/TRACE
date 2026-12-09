---
title: "Auto-cut talking videos split speech on gaps between words, and caption lines never start or end with punctuation"
author: A34363471
date: 2026-12-07
branch: main
cost: { minutes: 34, tokens: 218936 }
id: l-ed36df2c
scope: repo
status: active
src: agent
touches:
  - "我的檔案/5_製作筆記/影片製作系統/程式/make9.py"
  - app/server/video/analyze_edit.py
  - "我的檔案/5_製作筆記/影片製作系統/程式/make10.py"
  - app/server/video/edit.mjs
---

## Decided
Pauses are found from gaps between words, not between transcribed sentences. Captions treat the odd small comma the speech model sometimes writes like a normal comma, prefer to break a line after punctuation, and drop punctuation at line edges.
In the code: app/server/video/analyze_edit.py (talk mode, word timestamps, gap 0.6 s), app/server/video/edit.mjs (writeASS wrap).
## Tried and ruled out
Using sentence start and end times: they stretch across silences, so a 28 s clip kept 25.9 s instead of about 12 s.
## Watch out
The speech model can emit U+FE51 / U+FE50 instead of the usual comma, which a plain comma rule misses. Check a finished video frame, not only the transcript.
