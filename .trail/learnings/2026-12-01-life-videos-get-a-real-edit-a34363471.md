---
title: "Life videos get a real edit, and the finished-work page shows only results while how-to lives with the AI models"
author: a34363471
date: 2026-12-01
branch: main
cost: { minutes: 7, tokens: 108364 }
id: l-62c5e393
scope: repo
status: active
src: agent
touches:
  - app/server/prompts.mjs
  - app/server/video/edit.mjs
  - app/public/atlas/index.html
  - app/server/models.mjs
  - app/src/skillbook.tsx
---

## Decided
- 2026-12-01: the user said the life-video cut was not edited at all. They approved: drop near-identical shots, mix long and short ones, opening title, soft cross-fades, light music.
- Finished work and how-to are separate tabs. No graphics-card detection on the showcase, no tick-the-step checklists, no long tutorials or glossary: plain words, short steps.
- Each local AI model shows its real folder with buttons to start it or open the folder; only fixed paths can be opened.
## Tried and ruled out
- Joining every clip in upload order with the promo drum track: read as unedited and loud.
## Watch out
- The graphics-card check that enables AI music and voice features is still there on purpose.
In the code: planVlog and pickVlogClips in app/server/video/edit.mjs, app/public/atlas/index.html, app/server/models.mjs, app/src/skillbook.tsx.
