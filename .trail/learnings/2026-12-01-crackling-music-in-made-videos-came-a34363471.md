---
title: Crackling music in made videos came from drum hits being hard-clipped when loudness was raised
author: a34363471
date: 2026-12-01
branch: main
cost: { minutes: 5, tokens: 62960 }
id: l-0eb275f7
scope: repo
status: active
src: agent
touches:
  - app/server/fileops.mjs
  - app/server/index.mjs
  - app/server/video/music.mjs
  - app/server/video/edit.mjs
---

## Decided
- 2026-12-01: synthesised music is limited by its peak as well as aimed at a loudness, and the final mix passes a limiter. Slightly quieter is accepted over distortion.
## Tried and ruled out
- Relying on single-pass loudness normalisation with a true-peak target: a finished video still measured above 0 dBFS.
## Watch out
- Check a finished file's true peak, not only its loudness.
- Videos made before the fix keep the old sound until made again.
In the code: makeMusic in app/server/video/music.mjs; alimiter after loudnorm in app/server/video/edit.mjs and render.mjs.
