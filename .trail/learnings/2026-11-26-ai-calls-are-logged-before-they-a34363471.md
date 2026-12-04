---
title: "AI calls are logged before they start, so a crash leaves an 'interrupted' row and the orphan CLI is killed on next start"
author: a34363471
date: 2026-11-26
branch: main
id: l-64475a1b
scope: repo
status: active
src: agent
touches:
  - app/server/db.mjs
  - app/server/deck/job.mjs
  - app/server/index.mjs
  - app/server/providers.mjs
  - app/src/decks.tsx
  - app/src/guide-content.ts
  - app/src/pages.tsx
  - app/src/styles.css
---

## Decided
- Every AI call row is inserted as status 'running' (with the CLI pid) BEFORE the CLI starts, then updated in place when it ends. Logging only at the end lost calls when TRACE was force-closed, and the CLI (cmd.exe -> claude/codex) kept running.
- On startup `recoverCalls()` marks leftover 'running' rows 'interrupted' (usage unknown, said honestly) and kills their process tree, but only if the row is under 6 hours old: an old pid may belong to another program by now.
- Closing properly goes through POST /api/shutdown (the stop .cmd calls it first), which kills the running call's tree and writes the row.
- Extra accounts live in <data>/accounts/<provider>-<id>, passed to the CLI only via CLAUDE_CONFIG_DIR / CODEX_HOME. Login opens a terminal so the user signs in themselves; TRACE only asks `claude auth status` / `codex login status`. Verified: a fresh account folder really reports "Not logged in" even though the default login works, so isolation holds.

## Watch out
- On Windows kill with `taskkill /PID <pid> /T /F`: child.kill() only stops the cmd.exe shell, not the CLI under it.
- Python `open(p,'w')` on Windows writes CRLF. Here core.autocrlf=true did NOT normalise index.mjs on staging, so the whole file showed as changed and trail check raised 5 false conflicts. Write files as bytes or with newline='\n', and check `git diff --cached --stat` before committing.
- `cmd /c '停止 TRACE.cmd'` from PowerShell fails (Chinese name + space); use Start-Process -FilePath.

In the code: app/server/providers.mjs (runAI, killTree, recoverCalls, stopRunning, accountStatus), app/server/index.mjs (/api/accounts*, /api/shutdown).
