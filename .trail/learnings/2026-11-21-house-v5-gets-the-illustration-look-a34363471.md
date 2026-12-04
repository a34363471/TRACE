---
title: "House V5 gets the illustration look from framing, navy glass and window details, ink outlines and cel shading"
author: a34363471
date: 2026-11-21
branch: main
id: l-a176d159
scope: repo
status: active
src: agent
touches:
  - prototypes/house3d/src/App.tsx
  - prototypes/house3d/src/intro.ts
  - prototypes/house3d/src/scene/House.tsx
  - prototypes/house3d/src/scene/kit.tsx
  - prototypes/house3d/src/scene/parts.tsx
  - prototypes/house3d/src/scene/rooms/Bedroom.tsx
  - prototypes/house3d/src/scene/rooms/Entry.tsx
  - prototypes/house3d/src/scene/rooms/Workspace.tsx
---

## Decided
House V5 moves toward the reference's illustration look in three steps, each checked with a 1600x900 headless-Chrome screenshot next to the reference: (1) framing: camera about 24 degrees down, home zoom min(h/14.5, w/25), and the frame shifted left with setViewOffset (8.5% of the width) so the right-hand panels sit beside the house; (2) walls: navy window frames, navy-framed glass parapets, wall-top plants and ivy, a slat screen, denser planters; (3) style: an ink outline post effect from depth (InkOutline), MeshToonMaterial with a 4-step ramp, window light shafts, lamp glows.

## Tried and ruled out
- A solid navy box as the window frame: it swallowed the sky and glass layers, so the window became a dark block. Use four border bars.
- Zoom h/12.5: the wall tops were cut off and the right panel covered the work corner.
- Ink strength 0.6 with a 150-255 ramp and stronger ambient light: washed out.

## Watch out
setViewOffset changes the projection; R3F pointer picking still works, and hover was verified after the change. Do not touch Character.tsx or public/assistant during house work: the user scheduled the character fit separately.

In the code:
- prototypes/house3d/src/scene/style.tsx (InkOutlineEffect, toonRamp [132,188,228,255], LightShaft, Glow)
- kit.tsx (GlassParapet, LedgePlant, SlatScreen; Window border bars)
- App.tsx (CAM_HEIGHT 11.5, view offset, InkOutline strength 0.75)
