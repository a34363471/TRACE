---
title: "Image batches run one ComfyUI job per picture inside one TRACE job, not as one batch"
author: A34363471
date: 2026-12-05
branch: main
cost: { minutes: 15, tokens: 76381 }
id: l-9c97ac9a
scope: repo
status: active
src: agent
touches:
  - app/server/index.mjs
  - app/server/tools.mjs
  - app/src/tools.tsx
  - "我的檔案/5_製作筆記/TRACE貼圖/去背.py"
  - "我的檔案/5_製作筆記/TRACE貼圖/40張貼圖提示詞.md"
---

## Decided
2026-12-05: the user approved letting people pick 1 to 4 pictures per "開始畫". TRACE makes them one after another inside a single tool job, each with its own random seed, and keeps the model loaded between them.

## Tried and ruled out
Asking ComfyUI for one run with batch_size 4: faster, but it needs more graphics memory and 1024-pixel pictures can run out on a 16 GB card. Not built.
One TRACE job per picture: rejected because the server only runs one tool job at a time, so the user would have to wait for each one.

## Watch out
In the code: app/server/tools.mjs (image, fetchImage: a loop that saves image.png, image-2.png, ...), app/server/index.mjs (count is clamped to 1-4), app/src/tools.tsx (count select, Results shows every file in j.files).
The "做好的作品" image list still shows only the first picture of a batch.
Background removal for LINE stickers is in 我的檔案/5_製作筆記/TRACE貼圖/去背.py: it only removes the same-colour background that touches the picture edge, so a faint shadow at the feet can keep a green tint.
