---
title: "TRACE learns editing through a technique library: local breakdown, a small recipe card for the AI, and thumbs up/down on each finished video"
author: A34363471
date: 2026-12-12
branch: main
cost: { minutes: 14, tokens: 205568 }
id: l-dc6c692f
scope: repo
status: active
src: agent
touches:
  - app/server/video/breakdown.py
  - app/server/techniques.mjs
  - app/src/techlib.tsx
  - app/src/techlib.css
---

## Decided
2026-12-12, user approved the plan page and said do it all: the hand-written 剪輯手冊 and the separate 做法 notes were too scattered and never fed back. Now:
- Learning a video (學新的剪法) runs a local breakdown (no AI): 10 horizontal bands find the still title band and the caption band (the band whose changes line up with spoken-line starts), pops = changes inside the frame that are not hard cuts, short loud sound hits near pops = probable SFX, and background music measured in speech gaps. Each finding becomes a technique with the seconds it was seen at.
- Techniques go into data/techniques.json (招式庫). The AI never reads the library or past works: for one video TRACE picks a few cards locally and appends a short recipe card (~115 tokens measured) to the script prompt.
- Each made video records which cards and renderer acts it used plus its timeline tracks; 👍／👎 on its 做法 page move those cards' scores. One 👎 only lowers rank; a card leaves the recipe after 2+ 👎 with approval < 40%.
- A newly learned style gets the closest renderer automatically (guessKind) so it is usable at once and appears in 做影片's cut grid.
- Techniques TRACE cannot render yet (SFX on pops, BGM under voice, flash in news) are marked 還做不到 and kept out of the recipe; the card shows them as a developer to-do list.
## Tried and ruled out
- Fixed top/bottom bands for title and captions: on the mascot explainer the caption sits at 70-80% height, so fixed bands found 0 captions.
- Hard-cut count as "editing pace": that video has 6 cuts but 74 in-frame pops; cut count alone was misleading.
## Watch out
Measured on 可愛吉祥物直式科技解說.mp4: 74 pops (~2.35 s), 93 caption changes vs 89 spoken lines, title band 0.1-0.2, BGM unmeasurable (no speech gaps).
In the code: app/server/video/breakdown.py, analyze_style.py, app/server/techniques.mjs (APPLY, recipe, used, feedback), topic.mjs writeScript/run, index.mjs (absorbStyle, guessKind, /api/techniques*), app/src/techlib.tsx, composer.tsx (mine/picked).
