---
title: App tests must only run against a separate test server and data folder; they wipe tables in whatever database they point at
author: a34363471
date: 2026-11-23
branch: main
id: l-09842591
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
- 2026-11-23: the regression and UI suites now refuse to run unless TRACE_PORT (not 5320) and TRACE_DATA_DIR are set. Start a second TRACE with the same two variables (e.g. port 5399, a temp folder) and run the suites against it.
- Slide-direction previews (dir-1/2/3 folders) are uploaded into <data>/decks/<set>/ and served from /decks/ with CSP "sandbox allow-scripts", and shown in iframes with sandbox="allow-scripts", so uploaded HTML cannot call the app API (the API also needs the x-trace header).

## Tried and ruled out
- Pointing the old suites at a test port only: regression.mjs opened %LOCALAPPDATA%\TRACE\trace.db directly and ran DELETE FROM calls/refs/chat/settings on the real database. Recovered from the SQLite WAL: the only real row lost was settings.theme=dark (restored); a stray outputs row "測試成果" was left behind.

## Watch out
- The built-in Browser pane blocks the sandboxed preview iframes (ERR_BLOCKED_BY_CLIENT); check the decks picker in real Edge (Playwright channel msedge) instead.
- The running app on 5320 must be restarted to serve the new /api/decks routes.

In the code: app/tests/regression.mjs, app/tests/ui.mjs, app/server/index.mjs (DECKS_DIR, deckSet, /api/decks*, /decks/), app/src/decks.tsx.
