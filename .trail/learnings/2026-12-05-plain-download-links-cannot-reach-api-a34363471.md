---
title: "Plain download links cannot reach /api routes, which need the x-trace header"
author: A34363471
date: 2026-12-05
branch: main
cost: { minutes: 21, tokens: 172924 }
id: l-56f676a7
scope: repo
status: active
src: agent
touches:
  - app/server/index.mjs
  - app/server/tools.mjs
  - app/src/tools.tsx
  - "我的檔案/5_製作筆記/TRACE貼圖/去背.py"
  - "我的檔案/5_製作筆記/TRACE貼圖/40張貼圖提示詞.md"
  - "我的檔案/5_製作筆記/TRACE貼圖/Z世代梗_草稿.md"
  - "我的檔案/5_製作筆記/TRACE貼圖/2025社群迷因_貼圖草稿.md"
---

## Decided
2026-12-05: "全部下載" (zip of one picture batch) is served under /tools/, not /api/tools/. A plain <a href> cannot send the x-trace header that every /api/ request must carry, so the link would get 403.

## Tried and ruled out
Adding a GET route under /api/tools/:id/zip: the link returned 403 "forbidden" in the browser. The server's CSRF guard only lets /api/ requests through when x-trace is present.

## Watch out
In the code: app/server/index.mjs (the /tools/ branch, function toolZip), app/src/tools.tsx (the 全部下載 link). Check any new download link against this rule before shipping it.
