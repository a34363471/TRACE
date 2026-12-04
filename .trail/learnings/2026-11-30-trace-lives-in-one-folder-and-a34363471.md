---
title: "TRACE lives in one folder and the app data sits beside the code, except logins and the AI work folder"
author: a34363471
date: 2026-11-30
branch: main
id: l-b1519838
scope: repo
status: active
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
On 2026-12-01 the user asked for one place with folder names a user understands: the planning folder was merged into the app repo, and the user's own files live in a gitignored folder there. App data moves into it only after the user runs the move script, so that the app and AI sessions inside Claude desktop (which get a private copy of AppData) see the same files. AI account logins and the AI work folder stay in AppData: logins must not sit in a repo, and an AI work folder inside the repo would load the project rulebook on every call.

## Tried and ruled out
Moving the planning folder to OneDrive Documents: failed while sessions held it, and still left two folders.

## Watch out
Copying the app data from an AI session reads a mixed view of AppData, so the user starts the script. Stored voice scripts still hold absolute AppData paths; fix them before deleting the old data. Not verified: whether an AI call that reads files inside the repo costs extra tokens; check the usage numbers after the next real call.

In the code: app/server/db.mjs (DATA_DIR, LOCAL_DIR, ACCOUNTS_DIR), scripts/move-app-data.ps1, AGENTS.md "Where files live".
