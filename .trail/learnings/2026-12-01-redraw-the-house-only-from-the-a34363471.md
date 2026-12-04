---
title: "Redraw the house only from the uncut original screenshot, and keep it whole beside open pages"
author: a34363471
date: 2026-12-01
branch: main
cost: { minutes: 13, tokens: 176613 }
id: l-cee5535d
scope: repo
status: active
replaces: l-29ec8640
src: agent
touches:
  - app/src/bgm.tsx
  - app/public/art/house.webp
  - app/src/styles.css
  - app/src/Scene.tsx
---

## Decided
2026-12-01: the user asked for a real redraw because the house still looked broken when other features were opened. Two causes: the cut-out had lost its floor corner, and opening a page slid the house under the left cards and the panel. The new house was repainted on this PC from the original screenshot, whose floor is not covered by any UI, and an open page or chat now shrinks the whole house into the free space. The user had not yet approved the new picture when this was written.
## Tried and ruled out
Codex command-line image generation: two runs reported the image tool is unavailable (about 90k tokens spent). Earlier redraws with bold lines or pixel art were rejected as ugly, so stay close to the original linework.
## Watch out
The picture carries its own margin and is positioned by CSS so the clickable spots stay aligned; a new picture needs new numbers.
In the code: app/public/art/house.webp, .house and .app.paged .stage in app/src/styles.css, C:/AI/work/gen.py (local Qwen-Image-Edit through ComfyUI). Backups and variants are in 我的檔案/4_做好的作品/TRACE房子方案.
