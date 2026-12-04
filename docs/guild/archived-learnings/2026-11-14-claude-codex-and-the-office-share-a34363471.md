---
title: "Claude, Codex and the office share one skills folder and one rulebook, and Codex falls in when Claude runs out"
author: a34363471
date: 2026-11-14
branch: master
cost: { minutes: 8, tokens: 107225 }
id: l-118195ac
scope: repo
status: active
replaces: l-ed12df76
src: agent
touches:
  - server/providers.js
  - scripts/_codex-test2.mjs
  - AGENTS.md
  - CLAUDE.md
  - server/orchestrator.js
  - install.bat
---

## Decided
Skills live only in .agents/skills, because the office server and Codex read that folder; .claude/skills is a Windows junction to it so Claude Code reads the same files, otherwise two copies drift (they had already diverged by 2026-11-14). Rules live only in AGENTS.md because Codex reads it; CLAUDE.md just imports it with @AGENTS.md. The office adds Codex CLI as provider priority 2, because before this the office only had Claude and paused whenever Claude's quota ran low; the Claude battery check now excludes Claude and hands work to Codex instead of pausing.

## Tried and ruled out
Trusting the copy in ~/.codex/skills or the newest file date to pick the right version: the damaged copies were the ones in the project folder, and deleting the good Codex copy lost it (rebuilt line by line from Codex session logs, verified by exact byte size 34131).

## Watch out
Some sync had rewritten every "Claude" to "Codex" inside skills (prompt-master, quota, animation-screenwriter), producing nonsense like "Codex-animation-base-native" and "Cline (formerly Codex Dev)". The likely cause is the Codex desktop setting external-agent-import-sync, so it was turned off in ~/.codex/config.toml; turning it back on could now damage the one shared copy. Codex runs trail hooks only after the user trusts them with /hooks in Codex.

In the code:
- server/providers.js runCodex: codex exec --ephemeral -s read-only|workspace-write -o <file>; haiku/sonnet/opus map to effort low/medium/high; a cwd with a trailing backslash breaks the quoted -C path (os error 123), so it is stripped
- server/orchestrator.js callAi: battery low -> exclude 'claude'; auth error -> hand over to another provider before pausing
- config.json providers: claude 1, codex 2, demo 99 (config.json is gitignored, so a fresh install needs the codex entry added)
- install.bat recreates the junction with mklink /J; .claude/skills is gitignored
