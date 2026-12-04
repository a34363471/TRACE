---
title: "Delete buttons in TRACE send files to the Windows Recycle Bin, behind one confirm dialog"
author: a34363471
date: 2026-12-01
branch: main
cost: { minutes: 10, tokens: 95568 }
id: l-efc1ead7
scope: repo
status: active
replaces: l-58353c72
src: agent
touches:
  - app/server/recycle.mjs
  - app/server/index.mjs
---

## Decided
- 2026-12-01: the user asked that every delete in the app really goes to the Windows Recycle Bin (replaces the 2026-11-30 permanent delete). They empty the bin themselves when they want it gone for good.
- Database-only items (knowledge cards, projects) have no file and say they cannot be undone; text outputs are written to a .md copy and recycled.
## Tried and ruled out
- The app's own trash folder: the user means the real Windows Recycle Bin.
## Watch out
- Tests run with a temp data folder still put their deleted files into the real Recycle Bin.
In the code: app/server/recycle.mjs, DELETE routes in app/server/index.mjs.
