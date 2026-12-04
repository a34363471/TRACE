---
title: "Headless screenshots run at about 1 fps, so the character walk can't be checked there; it also slows on weak machines"
author: a34363471
date: 2026-11-21
branch: main
id: l-6ecad177
scope: repo
status: active
src: agent
touches:
  - prototypes/house3d/src/scene/nav.ts
  - prototypes/house3d/src/scene/Character.tsx
---

## Decided
Headless Chrome is used only for still screenshots of the house page, not for checking animation. Walking and other motion are checked with the Node path simulation over `prototypes/house3d/src/scene/nav.ts` plus a real browser on a GPU.

## Tried and ruled out
- Checking the demo walk in headless Chrome: SwiftShader runs about 1 fps, and `prototypes/house3d/src/scene/Character.tsx` clamps each step to dt <= 0.05, so the character moves about 20x slower. It had not reached the desk 60 seconds after the click. This is a test artefact, not a bug.

## Watch out
Because steps are clamped per frame, the assistant walks slower whenever the page renders under about 20 fps, on weak machines too. Do not fix it inside the character code until the user opens the planned character pass, because character files are off limits until then.

In the code:
- prototypes/house3d/src/scene/Character.tsx: const step = SPEED * Math.min(dt, 0.05)
- C:\AI	ools\shotps.mjs measures headless fps; shot.mjs takes CLICKTEXT and AFTER to click a button by text before the screenshot
