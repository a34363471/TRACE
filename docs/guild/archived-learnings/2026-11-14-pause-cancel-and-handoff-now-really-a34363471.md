---
title: "Pause, cancel and handoff now really stop the AI process, save a checkpoint first, and the next member continues from it"
author: a34363471
date: 2026-11-14
branch: guild/stage-1-hall
cost: { minutes: 78, tokens: 790080 }
id: l-c9a4794c
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - docs/guild/ACCOUNT_MANAGEMENT.md
  - docs/guild/ARCHITECTURE.md
  - docs/guild/CHANGELOG.md
  - docs/guild/KNOWN_ISSUES.md
  - docs/guild/PROJECT_AUDIT.md
  - docs/guild/PROVIDER_COMPATIBILITY.md
  - docs/guild/TEST_REPORT.md
  - package.json
  - public/app.js
---

## Decided
Every live AI call carries its own stop switch, so cancel, pause and handoff kill the claude/codex process tree instead of only changing the task status. Before stopping, a checkpoint records the interrupted step, finished and pending steps, files in the work folder, git changes, any text Codex already produced and the acceptance criteria; it is kept on the task and written as a JSON file in the task's work folder. The next member gets that checkpoint as hand-off notes telling it to check existing work and continue, not restart. A handoff waits until the old process and the task loop have fully stopped before the new member starts, and only one member at a time may write in the same folder.

## Watch out
Claude Code's JSON lists several models in modelUsage because it uses a small model for side jobs; the first key was haiku even when sonnet did the work, so the real model is the one with the most output. Claude returns its text only at the end, so a Claude step stopped midway leaves files but no partial text. Hidden folders such as a tool's .cache appear in work folders and must not count as work. Codex handed a staff level (haiku/sonnet/opus) is not running that model; it is only an effort setting.

In the code:
- server/guild/activity.js abortCalls, writerIn, waitFor; server/guild/checkpoint.js makeCheckpoint, handoffText
- server/orchestrator.js stopTask, pauseTask, handoffTask, autoHandoff; callAi treats kind 'cancelled' as a stop, not a failure
- server/providers.js onAbort, codexPartial, model ranking by outputTokens
- tests/guild-interrupt.test.mjs (fake CLIs with SLOW)
