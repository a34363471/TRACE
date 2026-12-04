---
title: Trail Code + AgentMemory installed project-scoped in WorkNest on 2026-11-07
author: a34363471
date: 2026-11-14
id: l-709c64ec
scope: repo
status: active
touches:
  - start-worknest.bat
  - scripts/hide-child-windows.cjs
  - scripts/start-agentmemory.mjs
  - scripts/agentmemory-hidden.mjs
  - "public/music.js#stop"
---

## Decided
Trail Code 0.29.0 (`@trailhq/trail-code`, not the unscoped `trail-code` fork) and AgentMemory 0.9.32 were installed on 2026-11-07 and passed a coexistence test in WorkNest. Both are scoped to this project: `trail init --no-agents --no-global --no-statusline --plain`, plugin `--scope local`. `~/.claude/settings.json` was left alone on purpose.

**2026-11-14: the user had the AgentMemory plugin turned off** (`enabledPlugins` false in `.claude/settings.local.json`, the `AGENTMEMORY_PROJECT_NAME` env setting removed). Its hooks kept flashing cmd windows in the Windows desktop app, and its server wasn't running, so it saved nothing. Don't turn it back on unless the user asks. Our memory and Trail notes cover memory. `start-worknest.bat` may still start the AgentMemory server.

**The real cause of the cmd flashing (2026-11-14) was Trail, not AgentMemory.** Trail's background branch check (a detached `_trail-branches`) runs 7 git commands without hiding their windows, at most every 3 minutes. The fix is the `scripts/hide-child-windows.cjs` preload, set through `NODE_OPTIONS` on every Trail hook command in `.claude/settings*.json`. If Trail is reinstalled or `trail init` rewrites the hooks, add that prefix again.

**Why:** global hooks would run in every repo, and the user's aim is lower token use.

## Watch out
- Terminal tabs block `.ps1` shims by execution policy, so use `npm.cmd`, `trail.cmd`, `agentmemory.cmd`, `claude.cmd`. Do not change the policy.
- `start-worknest.bat` starts AgentMemory in the background when it is installed, through `node scripts/start-agentmemory.mjs` (log at `%TEMP%\worknest-agentmemory.log`; stop with `agentmemory.cmd stop`). `scripts/agentmemory-hidden.mjs` is a NODE_OPTIONS preload that starts `iii compose` through PowerShell Start-Process with a hidden console and hands the real pid back, so no windows ever appear (0 seen at 300 ms sampling, 2026-11-07) and `stop` sti
…

_From Claude Code's memory of this repo, last updated Nov 13._
