---
title: "TRACE user files live in Documents; code and database stay with the program, never in a synced folder or on the Desktop"
author: a34363471
date: 2026-11-30
branch: main
id: l-192fd028
scope: repo
status: active
replaces: l-b1519838
src: agent
touches:
  - AGENTS.md
  - CLAUDE.md
  - SETUP.md
  - app/public/atlas/index.html
  - app/server/archive.mjs
  - app/server/db.mjs
  - app/server/docx.mjs
  - app/server/index.mjs
  - app/server/prompts.mjs
  - app/src/pages.tsx
---

## Decided
On 2026-12-01 the user said no folders may sit on their Desktop. Their own files are in a TRACE folder inside Windows Documents, created by the app on first start so a fresh install needs no manual setup. The database is not put there because Documents is synced and a synced folder can lock SQLite; after the user runs the move script it sits beside the code. AI account logins and the AI work folder stay in AppData. AI sessions must not start a server on the user's port.

## Tried and ruled out
A folder of user files inside the code repo (first attempt the same day): the user wanted Documents. Asking Node for the home folder plus "Documents": Windows redirects it into OneDrive, so Windows is asked.

## Watch out
Stored voice scripts still hold absolute AppData paths; fix them before deleting the old data.

In the code: app/server/mydir.mjs, app/server/db.mjs, scripts/move-app-data.ps1, AGENTS.md "Where files live".
