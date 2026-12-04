---
title: "Leave the home page house art alone: the user rejected redraws, and only the original reference has an uncut floor"
author: a34363471
date: 2026-12-01
branch: main
cost: { minutes: 7, tokens: 77165 }
id: l-29ec8640
scope: repo
status: active
src: agent
touches:
  - app/public/art/house.webp
  - app/src/styles.css
  - app/server/providers.mjs
  - app/server/index.mjs
---

## Decided
2026-12-01: the user rejected three redrawn houses (tiled high-res, bold lines, pixel art) as ugly; only the original look is good. Do not change the house until asked. The background behind it is a calm blurred frosted sky: no stars, floating dots, grain or window light.
## Tried and ruled out
Every shipped house since the first cut-out has a flat bottom edge: the floor corner was lost when the background was removed, so upscaling or restoring old commits cannot bring it back. Only the user's original reference screenshot (with UI cards over it) shows the whole floor.
## Watch out
In the code: app/public/art/house.webp, .sky in app/src/styles.css. Originals are outside the repo on this PC in C:/AI/work/ref.
