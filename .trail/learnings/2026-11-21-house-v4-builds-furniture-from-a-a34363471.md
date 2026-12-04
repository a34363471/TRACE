---
title: "House v4 builds furniture from a prop kit, uses an L stair, and highlights hover with a post-process outline"
author: a34363471
date: 2026-11-21
branch: main
id: l-e9880cd1
scope: repo
status: active
src: agent
touches:
  - prototypes/house3d/package-lock.json
  - prototypes/house3d/package.json
  - prototypes/house3d/src/App.tsx
  - prototypes/house3d/src/index.css
  - prototypes/house3d/src/scene/House.tsx
  - prototypes/house3d/src/scene/nav.ts
  - prototypes/house3d/src/scene/parts.tsx
  - prototypes/house3d/src/scene/textures.ts
  - prototypes/house3d/src/ui/Overlay.tsx
---

## Decided
House v4 replaces single-box furniture with a small prop kit (sofa with separate seat and back cushions, beds with headboard, duvet and bow, drawer cabinets, monitors on stands, office chair, pleated curtains with ribbon ties, books, figurines, ivy, several plant types). Each room has its own file. The stair is L-shaped with a landing and storage underneath, matching the reference, and the walking graph follows it. Hover is a post-process Outline on the hovered group plus a tiny lift; labels are small translucent text with no box, as the user asked. UI uses lucide-react line icons and one set of design tokens.

## Tried and ruled out
- drei Outlines on each mesh: with the orthographic camera, rounded boxes and spheres blew up into a huge yellow blob.
- Hover emissive glow: bloom turned it into a blob earlier.
- Headless Edge for screenshots: it hands off to the running Edge and exits. Headless Chrome through puppeteer-core works.
- Items mounted on the right wall (door, cube shelf, window): the camera sits on the +x side, so it saw their backs. Put such items on the back or left wall, or face them +x.

## Watch out
The character fit (scale, lighting, style) is deliberately untouched until the house direction is approved. When this session is not open in a window, the in-app browser pane is a background page and rAF stops, so use the puppeteer screenshot script.

In the code:
- prototypes/house3d/src/scene/kit.tsx (prop kit), scene/rooms/{Living,Bedroom,Workspace,Entry}.tsx
- nav.ts (L-stair nodes stairBottom, landA, landB, stairTop)
- App.tsx (Selection + Outline edgeStrength 6)
- Screenshot tool: C:\AI	ools\shot\shot.mjs <url> <out> [waitMs], with HOVER=x,y to hover
