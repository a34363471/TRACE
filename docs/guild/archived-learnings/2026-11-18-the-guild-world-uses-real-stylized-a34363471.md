---
title: "The guild world uses real stylized nature models, never blocky or procedural trees and rocks"
author: a34363471
date: 2026-11-18
branch: guild/stage-1-hall
cost: { minutes: 20, tokens: 187353 }
id: l-27bab9fc
scope: repo
status: active
src: agent
touches:
  - public/guild/plaza/artzone.js
  - public/guild/plaza/layout.js
---

## Decided
- The boss rejected the Minecraft or voxel look completely, including procedural faceted low-poly blobs. All trees, grass, flowers and rocks come from the Quaternius Stylized Nature MegaKit (CC0). The ground is a hand-painted canvas texture with brush strokes and soft-edged dirt paths. Houses and interiors stay on the Quaternius village kit plus KayKit furniture.
- Big style changes get a small test area first, with before and after shots from the same camera, and are applied to the whole map only after the boss approves.

## Tried and ruled out
- Code-built trees, either stacked cubes or icosahedron blobs: the boss called both Minecraft-like. Colour or lighting changes alone don't fix it; the shapes and models must change.

## Watch out
- The kit's glTF vertex colours (COLOR_0) are Unreal wind masks, not colours. Turn vertexColors off, or the plants look wrong.
- Leaves need a bit of emissive (from their own map) or their backlit side goes black.
- Keep trees out of the strip south of each house: the camera looks north, so a tree there hides the house.

In the code: public/guild/plaza/layout.js planArt (all placements; it runs in node too, so the reachability check covers it), artzone.js (renderer, season tint, density), textures.js groundTexture, public/guild/assets/nature.
