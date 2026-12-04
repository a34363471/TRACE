---
title: Finished decks are checked page by page in a headless browser and only failing pages go back to the AI
author: a34363471
date: 2026-11-26
branch: main
id: l-52489c8a
scope: repo
status: active
src: agent
touches:
  - app/package.json
  - app/server/index.mjs
  - app/server/providers.mjs
  - app/src/App.tsx
  - app/src/Scene.tsx
  - app/src/api.ts
  - app/src/pages.tsx
  - app/src/styles.css
  - app/tests/regression.mjs
  - app/tests/ui.mjs
---

## Decided
- 2026-11-26 round 3: `finalize` in `app/server/deck/job.mjs` renders the deck, runs `checkDeck` (`app/server/deck/qa.mjs`, puppeteer-core + installed Chrome/Edge, `?static=1` disables animations) and sends only failing pages to the AI with `FIX` (`app/server/deck/prompts.mjs`). Max 2 fix rounds; if a round does not reduce the problem count it stops and keeps the best version. Colour (contrast) problems are reported, not sent to the AI.
- Measured: a forced overflow on one page was found alone and fixed in one extra call (+3.5k tokens, 12 s); other pages were untouched.

## Tried and ruled out
- Measuring text height with a DOM Range: it returns the font outline box, taller than the CSS line height, so every big glyph and two-line title was reported as overflowing/overlapping. Width comes from the Range, height from the line box.

## Watch out
- puppeteer-core moved from devDependencies to dependencies (the server needs it). No browser found -> the check is skipped and the card says so.
