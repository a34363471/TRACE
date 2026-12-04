---
title: "Deck jobs write the content once and the three directions only change design, so picking a direction needs no extra AI call"
author: a34363471
date: 2026-11-26
branch: main
id: l-9b96eb00
scope: repo
status: active
src: agent
touches:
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
- 2026-11-26 round 2: in `app/server/deck/job.mjs` one AI call writes the whole content script, a second call chooses 3 of 6 styles picked by `pickCandidates` (`app/server/deck/styles.mjs`) and sets colours; previews and the final HTML+PPTX are rendered by code. Measured: 2 calls, 9,857 tokens (plus 8,168 cache read), ~35 s, model claude-haiku-5-5 (CLI default).
- Each step saves its result (script.json, directions.json), so retry continues from the failed step; per-deck cap `JOB_BUDGET` 80k tokens; an unusable AI answer is retried once with the reason.

## Watch out
- Sending Chinese JSON with curl from Git Bash garbles it (cp950); the AI then honestly writes placeholders. Test with a UTF-8 client (Python urllib) or the browser.
- Without real numbers the AI still picked the KPI layout and wrote words as values; `GUIDE` in `app/server/deck/prompts.mjs` now forbids number layouts without numbers, and `checkDirections` in `app/server/deck/validate.mjs` darkens bright stage glows.
