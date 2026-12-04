---
title: Guild characters animate from 12-pose sprite sheets the boss generates with an image AI and uploads in the guild
author: a34363471
date: 2026-11-15
branch: guild/stage-1-hall
cost: { minutes: 9, tokens: 96429 }
id: l-d967c788
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - docs/guild/ACCOUNT_MANAGEMENT.md
  - docs/guild/ARCHITECTURE.md
  - docs/guild/CHANGELOG.md
  - docs/guild/KNOWN_ISSUES.md
  - docs/guild/PROJECT_AUDIT.md
  - docs/guild/PROVIDER_COMPATIBILITY.md
  - docs/guild/TEST_REPORT.md
  - package.json
  - public/app.js
---

## Decided
On 2026-11-15 the boss chose 2D animated character art over bringing back the old 3D office or building VRoid 3D models, because it keeps the painted anime style of the design picture. Each of the nine characters gets one sprite sheet of 12 poses in a 4 x 3 grid (idle A, idle B, rest, wave; four work frames; four walk frames), made with ChatGPT's image tool using the design picture as the style reference. The prompts live on the Members page with a copy button. Uploading a sheet cuts it automatically and every page switches to the frames; which sequence plays is chosen only from real member state.

## Watch out
AI image tools do not keep a strict grid, so the cutter finds the 12 figures by connected shapes and sorts them by row and column; it only falls back to an even grid when figures touch, and the page then tells the boss to regenerate. One scale is used for all frames of a character so size does not jump between poses. New frames replace old ones only after cutting succeeds.

In the code:
- scripts/guild/slice_sheet.py (background removal: transparency or border-colour key such as magenta #FF00FF)
- server/guild/art.js, routes /api/guild/art; public/guild/sprites.js (one shared frame timer), char-prompts.js
- tests/guild-art.test.mjs with tests/fixtures/sprite-sheet-test.png
