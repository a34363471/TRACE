---
title: "Copy the database together with its write-ahead log, or the copy is missing recent calls"
author: a34363471
date: 2026-12-03
branch: main
cost: { minutes: 28, tokens: 148626 }
id: l-8338a667
scope: repo
status: active
src: agent
touches:
  - app/src/pages.tsx
  - app/src/videos.tsx
  - app/server/index.mjs
  - app/server/video/footage.mjs
  - app/server/providers.mjs
---

## Decided
To check TRACE's database outside the running app, copy trace.db together with trace.db-wal, then read the copy.

## Tried and ruled out
Copying trace.db by itself: the copy showed only 1 Codex call, while the running app had about 20. The newest rows were still in the -wal file and had not been written into trace.db yet.

## Watch out
A copy without the -wal file gives wrong averages and counts without any error. When opening a copy that has its -wal, open it read-write so SQLite can read the log.

In the code: node:sqlite DatabaseSync; data dir is TRACE_DATA_DIR (%LOCALAPPDATA%/TRACE or data/); files trace.db, trace.db-wal, trace.db-shm.
