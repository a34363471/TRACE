---
title: "Text drawn on a colored shape in a deck cover must pick its color with onColor, never a fixed white"
author: A34363471
date: 2026-12-22
branch: main
cost: { minutes: 6, tokens: 69416 }
id: l-6556dc3f
scope: repo
status: active
src: agent
touches:
  - app/server/deck/signatures.mjs
  - app/server/index.mjs
  - app/server/techniques.mjs
  - app/src/pages.tsx
  - app/tests/features.mjs
  - app/server/assets/char-black.png
  - app/server/assets/char-trace.png
  - app/server/deck/index.mjs
  - app/server/deck/transcribe.py
  - app/server/packs.mjs
---

## Decided
Any text placed on a mixed/pastel fill in a cover signature picks its color with onColor(fill, T), which chooses the most readable of ink/bg/white/black. A fixed '#ffffff' looked fine on the Claude test deck but the Codex deck's palette gave a 2.8:1 contrast, and the deck QA flagged it as the one remaining issue.

## Watch out
Palettes differ per deck and per provider, so a color that passes on one test deck can fail on another. Check qa.remaining in trace-deck.json after a cover change, on at least two decks. A restyle (POST /api/decks/:id/restyle, no AI) re-renders and re-runs QA quickly.

In the code: app/server/deck/signatures.mjs p18 cover (disc = mix(c, T.accent, 0.55); text color onColor(disc, T)); onColor in app/server/deck/layouts-rich.mjs:17. Other covers still using '#ffffff' on T.accent (e02 seal) are on a solid accent, not a pastel mix.
