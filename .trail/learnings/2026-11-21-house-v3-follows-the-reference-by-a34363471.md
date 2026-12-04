---
title: "House v3 follows the reference by proportions, colour and materials first, with no pixelation"
author: a34363471
date: 2026-11-21
branch: main
id: l-eb90fa20
scope: repo
status: active
src: agent
touches:
  - prototypes/house3d/src/App.tsx
  - prototypes/house3d/src/index.css
  - prototypes/house3d/src/scene/House.tsx
  - prototypes/house3d/src/scene/nav.ts
  - prototypes/house3d/src/scene/parts.tsx
  - prototypes/house3d/src/store.ts
  - prototypes/house3d/src/ui/Overlay.tsx
---

## Decided
Version 3 of the house page went for the reference illustration in three steps the user asked to keep separate: proportions, colours and materials first, then furniture detail and character fit later. Low-resolution pixel rendering was removed at the user's request (it lost colour and smeared detail). Materials are procedural canvas textures (wood grain, planks, fabric weave, wall plaster, floor tiles) multiplied by each colour, so nothing is downloaded. The ground floor is taller and the upper floor shallower, with a TV partition wall under its edge, so the living room is double-height and the TV shows as in the reference.

## Tried and ruled out
- Leaving the default ACES tone mapping: it greys out the pastel palette. Inside EffectComposer the renderer's tone mapping is off, so a ToneMapping effect (NEUTRAL) must be added there.
- The TV on the back wall under a deep upper floor: from the roughly 28-degree camera, the slab edge hides everything above about 1.5 units, so the TV was invisible.
- A vignette: it made the scene feel grey.

## Watch out
The Wall fade used to force every child material back to opacity 1, which made the glass opaque; each material's own opacity is now kept in userData.baseOpacity. Console errors that appear while files are mid-edit (HMR) are stale; check their timestamps.

In the code:
- prototypes/house3d/src/scene/textures.ts (detailMap, MAT)
- scene/parts.tsx (B with m, rep and round props; Wall with blue cap #8fb2d4)
- App.tsx (N8AO, Bloom, ToneMapping NEUTRAL; Environment Lightformers; shadow radius 6, map 4096)
- nav.ts F2 = 3.6
