---
title: The whole website is the 3D guild world; staff live by utility scores and real task state
author: a34363471
date: 2026-11-16
branch: guild/stage-1-hall
cost: { minutes: 64, tokens: 632319 }
id: l-ac29a9f9
scope: repo
status: active
src: agent
touches:
  - scripts/guild/build_chibi.py
  - public/guild/plaza/layout.js
  - public/guild/plaza/life.js
  - public/guild/plaza/props.js
  - public/guild/plaza/scene.js
  - docs/guild/GAME_AUDIT.md
  - public/guild/figures.js
  - public/guild/core.js
  - public/guild/index.html
  - public/guild/px.js
---

## Decided
On 2026-11-16 the boss asked that opening the site drops you straight into the guild world with no website frame, the boss walking with WASD and talking to staff with Space or E, plus a full game-quality brief. The old page layout, the design-picture anime art, the old logo and avatar were removed. Every function opens as a right-side RPG panel over the world (hash routes still work; #/ is the world alone). Assigning work from a dialog posts a real task with that staff as assignee; staff only walk to their station and play work animations while the server says they are working, and cheer only when that status ends.

## Watch out
Leisure behaviour is a weighted random pick over scores (preference, energy, novelty, distance, weather and time), not a fixed schedule, so screenshots differ run to run. Energy is a game number only and must never be shown as real AI load.
Do not test "working" visuals by mutating GuildApp.state once: the server pushes real state again and overwrites it; wrap GuildApp.onState instead. Demo mode finishes a task in a few seconds, so the walk to the station is barely visible there.
Classic scripts declare const globals (GuildShell, GuildSound, PX); core.js reaches them through window, so each file ends with window.X = X.

In the code:
- public/guild/shell.js, core.js, px.js, sound.js, ui.css, views/bag.js
- public/guild/plaza/life.js (A*, utility AI, avoidance), layout.js (stations, spots), voxel.js (3D test)
- scripts/guild/build_chibi.py (9 animations x 4 directions), scripts/guild/build_sounds.py
