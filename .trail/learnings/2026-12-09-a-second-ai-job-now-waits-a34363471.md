---
title: A second AI job now waits its turn instead of failing at once
author: A34363471
date: 2026-12-09
branch: main
cost: { minutes: 79, tokens: 554810 }
id: l-f4baedf1
scope: repo
status: active
src: agent
touches:
  - app/public/music-samples/p1.mp3
  - app/public/music-samples/p2.mp3
  - app/public/music-samples/p3.mp3
  - app/public/music-samples/p4.mp3
  - app/public/music-samples/p5.mp3
  - app/public/music-samples/p6.mp3
  - app/server/ask.mjs
  - app/server/index.mjs
  - app/server/prompts.mjs
  - app/server/providers.mjs
---

## Decided
2026-12-10: TRACE still runs one AI call at a time, but a job that arrives while another is running now waits (polls every second, up to 10 minutes) instead of returning "TRACE 正在做…，請等它完成" right away. Found while recording the 4:00 project video: a deck and a 創作室 post were started together and the deck failed halfway through.

## Tried and ruled out
Letting two CLI calls run in parallel: the usage ledger, the runaway checks and the single `running` record all assume one call at a time.

## Watch out
The wait loop and the `running = {...}` assignment have no await between them, so two waiters cannot both start. Keep it that way if you edit runAI. TRACE_AI_QUEUE_MS overrides the wait (tests can set it low). Verified live: two questions sent 0.8 s apart both answered (5 s and 8 s).

In the code: app/server/providers.mjs runAI (QUEUE_WAIT).
