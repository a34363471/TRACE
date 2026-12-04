---
title: "Text painted into the guild art is erased and replaced with real page text, and the server must tell browsers to re-check page files"
author: a34363471
date: 2026-11-15
branch: guild/stage-1-hall
cost: { minutes: 120, tokens: 1709836 }
id: l-0425e2ce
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
The boss found the guild text blurry and the character pictures inconsistent between pages. Text that was painted into the art cut from the design picture (banner title, speech bubble, quick-entry labels) is erased with OpenCV inpainting and replaced with real HTML text placed on the same spot, and the art is upscaled 2x with Lanczos plus light sharpening. Every page now shows members with the same cut-out art through one helper, and the art animates only from the member's real state. On the map, members are art standees that stroll around the plaza while idle and walk to their workshop while working, which is how the old office felt.

## Watch out
Express served the guild files with no cache header, so the browser kept old scripts after an update and showed a half-old page; static files now send Cache-Control: no-cache. The special flows (video, designed deck) each had their own fail helper that set the task to failed unconditionally, which overwrote a boss cancel or pause; they now return early when the boss stopped the task. Only Claude, Codex and 小白 have art; the other six staff and the flat map buildings still need art in the same painted style.

In the code:
- scripts/guild/cut_art.py (cut, erase text, upscale from the design picture)
- public/guild/figures.js photo(), scene.js placeMembers/startWander, world.css .ph and .standee
- server/index.js express.static setHeaders; server/orchestrator.js stoppedByBoss
