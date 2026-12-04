---
title: "Deck generator: AI writes a short JSON script, our own renderer draws HTML and PPTX from one element list"
author: a34363471
date: 2026-11-26
branch: main
id: l-513bce82
scope: repo
status: active
src: agent
touches:
  - app/server/index.mjs
  - app/src/App.tsx
  - app/src/Scene.tsx
  - app/src/api.ts
  - app/src/pages.tsx
  - app/src/styles.css
  - app/tests/regression.mjs
  - app/tests/ui.mjs
---

## Decided
- 2026-11-26 (round 1 of the deck generator plan): layouts turn a slide script into one flat element list in 1920x1080 px (text / rect / oval / group); both renderers draw from it, so HTML and PPTX match. Three families (stage = dark + glow, block = colour panel + giant glyph, paper = paper + ring) change structure, not just colour. The family motif is named "!!motif" on every PPTX slide so Morph glides it; HTML moves the same box with CSS transitions.
- PPTX is written directly with JSZip on a blank 16:9 base file (no pptxgenjs, no Python). Animations: fade(10), wipe left(22/8), wipe up(22/4, for dot groups), rise(42), zoom(53/16), auto-start, timed like the HTML.
- Font size is decided once by a width estimate (fit.mjs) and used by both outputs; a warning is raised when text cannot fit at the minimum size.

## Tried and ruled out
- Double quotes inside the font-family stack broke the inline style attribute (all text rendered tiny, left-aligned). Font names use single quotes.

## Watch out
- In PowerShell, $s and $S are the same variable: a loop over slides named $s overwrote the folder path. Use $sl.
- PowerPoint bold (Microsoft JhengHei) is lighter than Noto Sans TC 900; the paper family uses Noto Serif TC in PPTX, which other PCs may not have.
- Unit text next to KPI numbers is placed by the estimated number width; Archivo digits are ~0.72em.

In the code: app/server/deck/*.mjs, app/server/deck/base.pptx, app/tests/deck.mjs (60 checks), app/tests/fixtures/starbucks.deck.json; render with: node server/deck/cli.mjs <script.json> <outDir> stage block paper
