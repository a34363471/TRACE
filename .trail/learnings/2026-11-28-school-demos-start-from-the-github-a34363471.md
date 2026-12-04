---
title: "School demos start from the GitHub download alone, and one test command checks every feature on a throwaway server"
author: a34363471
date: 2026-11-28
branch: main
id: l-e89a797a
scope: repo
status: active
src: agent
touches:
  - app/tests/run-all.mjs
  - app/tests/features.mjs
  - SETUP.md
  - scripts/sync-from-planning.ps1
---

## Decided
- The user wants to show TRACE at school by downloading only what is on GitHub and letting Claude install whatever is missing. Setup instructions therefore lead with a paste-ready request for Claude and a ZIP download that needs no Git.
- One test command runs every suite, starting its own server on a spare port with a temporary data folder, so nobody has to set that up by hand and real data is never touched.
- The repo stays private.

## Tried and ruled out
- Treating the older suites as full coverage: they skipped decks, videos, editing jobs, accounts, backup, skill book and Word export.

## Watch out
- The suites use no AI. Only chat, create and evaluate were tried with a real Claude call; full deck generation, video editing, Codex, double-clicking the launcher and a real school PC were not tried.
- The suite that covers the remaining features shuts the test server down, so it has to run last.
- Refreshing the synced rules copy can make trail check report a conflict on a changed script count.

In the code: app/tests/run-all.mjs, app/tests/features.mjs, SETUP.md, scripts/sync-from-planning.ps1; run `npm test` in app after `npm run build`.
