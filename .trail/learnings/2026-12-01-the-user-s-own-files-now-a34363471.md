---
title: "The user's own files now sit inside the TRACE project folder because they do not use OneDrive"
author: a34363471
date: 2026-12-01
branch: main
cost: { minutes: 4, tokens: 38901 }
id: l-7f1397c0
scope: repo
status: active
replaces: l-192fd028
src: agent
touches:
  - AGENTS.md
---

## Decided
On 2026-12-01 the user said they do not need OneDrive at all and wants one place, so their files moved from Windows Documents into a gitignored folder inside the project. Documents had been chosen earlier partly for its sync; that reason no longer applies. The database stays in the project's data folder and logins stay in AppData.

## Tried and ruled out
A shortcut from the project to Documents: offered, not taken. Hash-matching "duplicates": most were skill links, and the real ones are copies the app keeps for its own works, so deleting them would break those works.

## Watch out
There is no cloud backup now, and git clean with -x would delete the user's files. The old Documents copy is kept until the user has checked the app.

In the code: app/server/mydir.mjs, .gitignore (/我的檔案/), AGENTS.md "Where files live".
