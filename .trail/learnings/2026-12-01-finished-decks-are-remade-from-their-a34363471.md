---
title: Finished decks are remade from their own recipe instead of being scored by the AI
author: a34363471
date: 2026-12-01
branch: main
cost: { minutes: 20, tokens: 167197 }
id: l-b69cf508
scope: repo
status: active
src: agent
touches:
  - app/server/deck/recipe.mjs
  - app/server/deck/prompts.mjs
  - app/server/video/edit.mjs
  - app/server/deck/job.mjs
  - app/src/decks.tsx
---

## Decided
The user dropped AI review of finished decks (2026-12-01): they want every finished deck to be reproducible, not scored. A finished deck now yields a recipe (page order, pacing, picked design) read from its own files, with "make one like this" and "copy prompt" buttons. No extra AI call.
Why: review lessons were saved as knowledge cards but never auto-ticked for the next deck, so the screen's promise that they would be used was false.
## Tried and ruled out
Auto-running the review after each deck: costs a call and still does not guarantee the next deck improves.
## Watch out
In the code: app/server/deck/recipe.mjs, CONTENT() depth and "different order from recent decks" rules in app/server/deck/prompts.mjs. Whether decks really get deeper or more varied is not yet tested with a real AI call. Visual variety is still limited by the fixed layouts and six families.
