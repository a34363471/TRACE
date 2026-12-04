---
title: "Reference analysis is cached by file content, AI, model and prompt version; each AI step can use its own model"
author: a34363471
date: 2026-11-26
branch: main
id: l-b915e91d
scope: repo
status: active
src: agent
touches:
  - app/package.json
  - app/server/db.mjs
  - app/server/index.mjs
  - app/server/providers.mjs
  - app/src/App.tsx
  - app/src/Scene.tsx
  - app/src/api.ts
  - app/src/pages.tsx
  - app/src/styles.css
  - app/tests/regression.mjs
---

## Decided
- 2026-11-26 round 4: the analyze route in `app/server/index.mjs` keys `analysis_cache` (table in `app/server/db.mjs`) by sha256(ref hash | provider | model | ANALYZE_VERSION). A hit writes a calls row with status 'cached' and 0 tokens (excluded from `todayTokens` in `app/server/providers.mjs`); `force: true` skips the cache.
- `runAI` takes `step`; the model is `model_<provider>_<step>` (allowed keys `STEP_MODEL_KEY`) else `model_<provider>` else the CLI default. The settings suggestions come only from models the CLI reported (`/api/models/seen`).
- Deck evaluation is user-triggered (`evaluate` in `app/server/deck/job.mjs`, prompt `EVALUATE_DECK`); chosen lessons become knowledge cards; cards picked in the deck form go into `CONTENT`.

## Watch out
- Measured: second analysis of the same file 0 s / 0 tokens; evaluation step set to `sonnet` really ran on claude-sonnet-5-5 while others stayed on haiku.
- A deck with knowledge cards has not yet been generated end to end with a real AI (only fake-AI test and a run blocked by the daily cap).
