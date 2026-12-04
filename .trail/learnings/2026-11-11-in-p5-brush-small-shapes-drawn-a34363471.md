---
title: "In p5.brush, small shapes drawn with the curv option can crash the whole render; smooth them with through() instead"
author: a34363471
date: 2026-11-11
branch: master
cost: { minutes: 30, tokens: 234558 }
id: l-51dccccd
scope: repo
status: active
src: agent
touches:
  - scripts/animation/studio.mjs
  - scripts/animation/template/shotlist.js
  - "工作素材/ClaudeAnimationBase_頭頂上的鳥巢/機位拆解.md"
---

## Decided
- Small or fast-changing shapes (a flapping chick's wing, about 30 px across, under a zoomed camera) are smoothed by passing their points through through() and painting the result, not by paint(..., { curv }).

## Tried and ruled out
- Shrinking or skipping the tiny feather lines on the wing: the crash stayed.
- Changing the chick's size: 28 crashed, 30 still crashed on some frames, 34 happened to pass. The trigger is particular geometry, not size, so size tweaks only hide it.

## Watch out
- The error is "TypeError: Cannot read properties of undefined (reading 'x')" from inside p5.brush, and it kills a --frames render partway through. The encode step still succeeds, so the video just comes out short (here 29.7 s instead of 74.7 s). Always check the encoded duration and frame count after a parallel render.
- Find the bad time by rendering single --sheet frames around where the frames stop, then test variants of one shape at a time.

In the code:
- 頭頂上的鳥巢 work copy, src/scenes/world.js chick(): wing drawn as paint(through(wp.concat([wp[0]]), 3), ...) instead of paint(wp, { curv: .5, ... })
- Check after rendering: ls out/frames | wc -l, and ffprobe the MP4 duration against SHOTLIST.duration
