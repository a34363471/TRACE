---
title: "Earlier finished works show in the app straight from the deliverables folder, without copying"
author: a34363471
date: 2026-11-30
branch: main
cost: { minutes: 3, tokens: 92826 }
id: l-b51559d6
scope: repo
status: active
src: agent
touches:
  - app/server/archive.mjs
  - app/src/archive.tsx
---

## Decided
- 2026-11-30: the user asked to see earlier works in the app. Files finished outside TRACE are listed read-only straight from the deliverables folder, in their own tab of the results page. Why: no duplicate copies, new files appear by themselves, and that folder is not affected by the AppData private-copy problem.
## Tried and ruled out
- Importing them into the app data folder: duplicates hundreds of MB, and an AI session cannot write there for the user anyway.
## Watch out
- Decks and videos made by AI sessions still need the double-click copy script. It was found damaged (log lines pasted inside its first block) and repaired; test it against a temp destination after editing it.

In the code: app/server/archive.mjs, app/src/archive.tsx, TRACE_COPY_DEST / TRACE_NO_PAUSE for testing the copy script.
