---
title: "Decks and the app looked frozen because Windows 'Animation effects' is off on this PC"
author: a34363471
date: 2026-11-27
branch: main
id: l-94bd6236
scope: repo
status: active
src: agent
touches:
  - app/server/db.mjs
  - app/server/deck/render-html.mjs
  - app/server/index.mjs
  - app/src/App.tsx
  - app/src/api.ts
---

## Decided
- The user's "app decks look like photos, only the Starbucks deck moves" came from a prefers-reduced-motion rule: Windows 'Animation effects' is OFF on this PC (SPI_GETCLIENTAREAANIMATION = false), so Chrome/Edge report reduce and the generated deck HTML switched every entrance animation off. The hand-made Starbucks HTML had no such rule, so it animated.
- Decks always animate now; M toggles motion off while presenting. Decks made earlier are fixed on the fly when TRACE serves them (the old rule is stripped from the response; files on disk are untouched).
- The app UI uses a TRACE setting `motion` (default on; 'system' follows Windows; 'off') applied as html.reduce-motion, instead of the media query.
- 「用主題做一支新影片」 and its voice set-up were removed at the user's request (code is in git history before this commit); videos already made stay.

## Watch out
- Frame-by-frame captures in headless Chrome on this PC also report prefers-reduced-motion: reduce, so animation checks must not rely on the default.

In the code: app/server/deck/render-html.mjs, /decks/ serving in app/server/index.mjs, app/src/App.tsx, app/src/styles.css, app/src/tabs.tsx.
