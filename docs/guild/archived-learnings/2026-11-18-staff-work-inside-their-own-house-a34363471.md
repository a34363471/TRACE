---
title: "Staff work inside their own house rooms, and 3D characters attach to the same actor object"
author: a34363471
date: 2026-11-18
branch: guild/stage-1-hall
cost: { minutes: 12, tokens: 119680 }
id: l-1dbe550f
scope: repo
status: active
src: agent
touches:
  - public/guild/plaza/chars3d.js
  - public/guild/plaza/interiors.js
  - public/guild/plaza/scene.js
---

## Decided
- Each house has its own interior room, placed far away (x = 300 + 40 per house) so it can't be seen from the village. Entering moves the player there and switches to a closer, steeper camera; leaving puts them back at the door. Only the current room is visible and lit.
- A staff member who is working, and has reached their station, is drawn sitting at their room's desk. Their real position stays at the outdoor station so pathfinding keeps working. Outside, their name tag shows above their house door.
- Characters are KayKit chibi models (one of 6 base models per person, recolored by hue range, hats removed, a hand prop added). The flat sprite stays as a fallback until the model loads.

## Watch out
- Never build the player with a spread copy ({ ...makeActor() }). The 3D model attaches asynchronously to the original object, so the copy ends up invisible and a frozen statue stands at the start. Use Object.assign on the same object.
- Recolor ranges must skip skin. Peach skin sits near hue 20, so a red range like [330, 25] turned faces green; use [335, 10].
- Rooms are far from the origin, so the sky sphere has to follow the camera.

In the code: public/guild/plaza/interiors.js (buildRoom), scene.js (rooms, placeOf, enterHouse/leaveHouse, nearest door/exit), chars3d.js (LOOKS, painted, CLIP), shell.js (Space on door/exit).
