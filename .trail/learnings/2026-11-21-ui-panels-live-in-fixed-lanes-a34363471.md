---
title: "UI panels live in fixed lanes: one docked sheet in the right column, ask bar between the columns, Esc closes the top layer"
author: a34363471
date: 2026-11-21
branch: main
id: l-94ff611c
scope: repo
status: active
src: agent
touches:
  - prototypes/house3d/src/index.css
  - prototypes/house3d/src/store.ts
  - prototypes/house3d/src/ui/Overlay.tsx
---

## Decided
UI panels never float over each other or over the house. The right column is a lane that holds at most one docked sheet at a time (furniture details OR the account sheet; the store makes them mutually exclusive), pushes the other cards down, and scrolls inside itself. The ask bar sits in a wrapper between the two columns, and toasts stack just above it. Settings is the only modal. Layers: columns 10, top bar 15, toast 30, modal 40, intro 50. Esc closes only the top layer (settings, then a sheet).

## Tried and ruled out
- The floating account dropdown anchored to the avatar: the right column painted over it, so only a sliver showed.
- The floating furniture panel at right:372px: it covered the bedroom and the work corner.
- A centred ask bar at 58vw: at 1280x720 it ran into the right column.

## Watch out
Puppeteer locator clicks time out on elements that are still animating in; the state script clicks through page.evaluate instead.

In the code:
- prototypes/house3d/src/ui/Overlay.tsx (sheet stack, ask-wrap, Esc handler)
- prototypes/house3d/src/store.ts (setSelected / setMenuOpen exclusivity)
- prototypes/house3d/src/index.css (.rightcol lane, .ask-wrap, .sheet, z-index layers, max-height 760px tweaks)
- C:\AI	ools\shot\states.mjs and esc.mjs capture the UI states and test Esc
