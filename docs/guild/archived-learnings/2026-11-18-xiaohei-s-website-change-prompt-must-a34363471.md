---
title: "Xiaohei's website-change prompt must describe the current guild files, or he cannot find what to edit"
author: a34363471
date: 2026-11-18
branch: guild/stage-1-hall
cost: { minutes: 7, tokens: 38924 }
id: l-4204d511
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - server/improve.js
  - public/guild/views/archive.js
---

## Decided
The site-change job copies public/, server/, scripts/ and AGENTS.md into a sandbox, gives Xiaohei Read/Write/Edit/Grep, checks syntax, boots the copy and screenshots it, then applies with a backup. Its prompt now lists the guild files (shell.js, core.js, views/, plaza/), because it still described the removed 3D office (app.js, office.js) and he had no map of where things live.

## Watch out
The automatic checks cannot see HTML mistakes: in a real test (2026-11-19) he edited the right file in 3.7 minutes but dropped a </p>; syntax check, boot and screenshot all passed. The prompt now makes him re-read every edited span. Applied changes are undone with /api/improve/rollback (button in the archive for site quests). The improve state file is always under the repo's data/improve, even when WORKNEST_DATA_DIR points elsewhere.

In the code: server/improve.js runImprovement (prompt, tools, timeoutMin 45) and makeSandbox; public/guild/views/archive.js data-rollback
