---
title: "TRACE keeps Trail Code as its code map; WorkNest's server code is gone"
author: a34363471
date: 2026-11-20
branch: master
cost: { minutes: 1, tokens: 1446 }
id: l-4948c3e3
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - ".gitignore"
---

## Decided
The code map the user "used before" is Trail Code (`@trailhq/trail-code`, formerly Graft), not Lordymine/codegraph. Old WorkNest transcripts show it was chosen there; no codegraph install or index exists anywhere on the machine. Keep Trail; it is wired to Claude Code by global hooks and to Codex by MCP, so both share one index.
The folder was turned from AI RPG GUILD into TRACE (Phase 0, planning only). WorkNest rules were narrowed to an "archived workflows" section.

## Tried and ruled out
Lordymine/codegraph: Go/TS/JS only, 5 stars, no Windows mention, needs a Go build; duplicates Trail. Stacking all four design skills (UI/UX Pro Max, Frontend Design, Impeccable, Taste Skill): they overlap; pick one at most (Impeccable proposed).

## Watch out
WorkNest's `server/` and `public/` (ledger.js, usage.js, providers.js) are no longer on disk, and `%LOCALAPPDATA%\WorkNest` (accounts, markitdown, ClaudeAnimationBase) is gone, so the quota skill and the markitdown MCP entry are broken. The old fix for Trail's flashing cmd windows (hide-child-windows.cjs preload) went with that code, and Trail hooks are now global, so the flashing may come back.

In the code: AGENTS.md (TRACE rules), .gitignore (videos, node_modules, secrets excluded), docs/TRACE_環境盤點與工具規劃_2026-11-20.md (full inventory). Repo-local git identity uses a placeholder email on purpose.
