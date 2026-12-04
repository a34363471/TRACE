---
title: "House home page uses half-resolution pixel rendering, a load-gated opening and window-sized zoom"
author: a34363471
date: 2026-11-21
branch: main
id: l-727828ef
scope: repo
status: active
src: agent
touches:
  - prototypes/house3d/src/intro.ts
---

## Decided
The house home page renders at half resolution with nearest-neighbour upscaling, so the 3D house and the 2D assistant sprite share one pixel look; the user had said the sprite looked out of place. The assistant uses the un-snapped AI image of fusion B, because the user disliked the snapped version (lost colours, blotches). The opening sequence (title card, house rises, roof drops, camera pushes in while the roof lifts, assistant greets at the door, panels slide in) starts only after the scene has loaded. The home zoom is computed from the window size, because a fixed zoom was too small on desktop and far too big in a short window.

## Tried and ruled out
- Fixed orthographic zoom values: they fit only one window size.
- Starting the intro clock at page load: the house loaded after the rise animation had already played, so the screen stayed empty.
- A soft emissive glow on hover: with bloom it turned white furniture into a big yellow blob. An outline alone is used instead.

## Watch out
The programmatic box-built house cannot reach the richness of the user's reference illustration; that needs real modelling (Blender MCP). Vite logs from mid-edit HMR can look like current errors; check their timestamps.

In the code:
- prototypes/house3d/src/intro.ts (INTRO_SECONDS 5.2, BEAT timings, startIntro, homeZoomFor = min(h/17, w/26))
- App.tsx IntroRig (Canvas dpr 0.5 plus CSS image-rendering: pixelated when pixelMode)
- scene/House.tsx Roof: lift = smoothstep(zoom, 0.62*home, 0.82*home)
