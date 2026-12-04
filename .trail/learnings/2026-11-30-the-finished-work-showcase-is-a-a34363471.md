---
title: The finished-work showcase is a static page framed at a fixed height inside the skill book
author: a34363471
date: 2026-11-30
branch: main
id: l-67af2258
scope: repo
status: active
src: agent
touches:
  - app/index.html
  - app/server/db.mjs
  - app/server/deck/job.mjs
  - app/server/deck/prompts.mjs
  - app/server/index.mjs
  - app/server/models.mjs
  - app/server/prompts.mjs
  - app/server/video/edit.mjs
  - app/src/App.tsx
  - app/src/decks.tsx
---

## Decided
- 2026-11-30: samples and step-by-step guides ship as a plain page with its media inside the app folder, shown in a frame, so it reaches teammates through the repo.
## Tried and ruled out
- Growing the frame to fit its content: the zoom dialog centres on the whole frame and ends up off screen. Use a fixed-height frame that scrolls.
- Leaving colour scheme alone: the frame paints white in dark mode until it copies the app's colour scheme.
## Watch out
- Demo media kept in the data folder would not reach the user when created from an AI session; put it in the app folder.

In the code: app/public/atlas/index.html, Atlas() in app/src/skillbook.tsx, /api/gpu in app/server/index.mjs
