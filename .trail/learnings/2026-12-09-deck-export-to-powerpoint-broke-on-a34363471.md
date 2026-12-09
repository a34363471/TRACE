---
title: Deck export to PowerPoint broke on Windows paths with Chinese folder names
author: A34363471
date: 2026-12-09
branch: main
cost: { minutes: 49, tokens: 331518 }
id: l-365962c5
scope: repo
status: active
src: agent
touches:
  - app/public/music-samples/p1.mp3
  - app/public/music-samples/p2.mp3
  - app/public/music-samples/p3.mp3
  - app/public/music-samples/p4.mp3
  - app/public/music-samples/p5.mp3
  - app/public/music-samples/p6.mp3
  - app/server/ask.mjs
  - app/server/index.mjs
  - app/server/prompts.mjs
  - app/server/providers.mjs
---

## Decided
2026-12-10: html2pptx turned image src file:///C:/…/%E6%88%91… into /C:/%E6… and pptxgenjs then opened C:\C:\…, so every deck under 我的檔案 failed with "Unable to read media". stripFileProtocol now decodes %-escapes and drops the slash before the drive letter.

## Tried and ruled out
Copying the slides to an ASCII-only temp folder: the leading-slash bug still failed there, so the path itself had to be fixed.

## Watch out
The fix is in the shared skill (.agents/skills/huashu-design/scripts/html2pptx.js stripFileProtocol); macOS/Linux paths are unchanged.
