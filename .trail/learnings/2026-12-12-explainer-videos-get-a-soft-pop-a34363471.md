---
title: "Explainer videos get a soft pop on every element and a quiet pad under the voice, and the automatic check also fails any card that leaves the frame"
author: A34363471
date: 2026-12-12
branch: main
cost: { minutes: 41, tokens: 611640 }
id: l-f956c508
scope: repo
status: active
src: agent
touches:
  - app/scripts/report-sample.mjs
  - app/server/index.mjs
  - app/server/intent.mjs
  - app/server/prompts.mjs
  - app/server/techniques.mjs
  - app/server/video/analyze_style.py
  - app/server/video/autocheck.mjs
  - app/server/video/breakdown.py
  - app/server/video/edit.mjs
  - app/server/video/music.mjs
---

## Decided
2026-12-13: after the user's thumbs-down "畫面太空，想要更多可愛插圖和音效" on the mascot-style explainer, the vertical explainer learned the reference video's elements (red alert card, two-option verdict, dated timeline, settings toggle, small tag above the content). Topic videos with a voice now mix a quiet pad plus a short pop at each element entrance under the voice, with the music at 0.3 so the voice stays loudest. The automatic check measures every visible content element in each still, not only the captions.
## Tried and ruled out
Centering timeline points with transform: translateX(-50%): the stage's pop/up entrance animation overwrites element transforms, so the points drifted right and the last one left the frame. Use a negative margin instead.
## Watch out
The white-flash transition is still only in beat promos (APPLY flash can:false for explainers); illustrated story scenes need image generation.
In the code: app/server/video/stage.html (alert/verdict/timeline/toggle acts, b.tag), app/server/video/topic.mjs (timeline() under-music, ffmpeg amix volume=0.3), app/server/video/music.mjs mode 'under', app/server/video/render.mjs captions now include .beat [data-at] elements.
