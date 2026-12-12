---
title: "Learning a video's style no longer calls an AI; the manual professional-analysis step was removed"
author: A34363471
date: 2026-12-12
branch: main
cost: { minutes: 1, tokens: 55528 }
id: l-9019d292
scope: repo
status: active
src: agent
touches:
  - app/src/videos.tsx
  - app/server/index.mjs
---

## Decided
2026-12-12 user: the 請 AI 做專業分析 step on learned video styles is removed, because the app produces the cut rules automatically. 學成風格 now only measures cuts, rhythm, palette and transcript on this PC (no AI call, no upload, no consent prompt). Nothing else consumed the AI result (it was display only), so making videos is unaffected.

## Watch out
Old style cards still carry an ai block in meta.json; the UI just ignores it. The 創作室 "用這個剪法做一支" still makes one AI call for the script; that is intended.

In the code: app/src/videos.tsx (StyleView, learnVideo), app/server/index.mjs (describeStyle and the /api/styles/:id/describe route deleted; /api/videos/:id/learn calls analyzeStyle only).
