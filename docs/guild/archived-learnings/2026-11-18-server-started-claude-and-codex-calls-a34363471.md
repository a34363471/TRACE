---
title: "Server-started Claude and Codex calls must not load the boss's personal hooks, plugins, MCP servers, project rulebook or memory"
author: a34363471
date: 2026-11-18
branch: guild/stage-1-hall
cost: { minutes: 5, tokens: 141232 }
id: l-af370817
scope: repo
status: active
src: agent
touches:
  - CLAUDE.md
  - AGENTS.md
  - server/providers.js
  - server/orchestrator.js
---

## Decided
On 2026-11-19 the token investigation found that every AI call the guild server starts ran inside the boss's personal dev setup. The work folder data/workspace sits inside the repo, so the CLIs walk up to the repo root. Claude loaded CLAUDE.md + AGENTS.md (14.5 KB), auto-memory and the Trail hooks from ~/.claude and .claude/settings.json. Codex loaded 10 plugins, 4 MCP servers (node_repl, cua_repl, markitdown, trail), hooks.json and AGENTS.md. Ledger proof: a one-word Codex "OK" test used 22,935 input tokens. Staff rules already arrive in the prompt (staffSkillBlock), and no server job uses MCP, so all of it is switched off for server calls.
The slide-deck art-director loop (up to 4 reviews + 3 rebuilds, each a fresh session) cost about 2.8M Codex input tokens for one deck. Now at most 3 rounds, and it stops when the score does not improve.

## Watch out
--ignore-user-config also drops the account's model and [windows] sandbox = "elevated"; codexKeptConfig() reads them back from the account's config.toml and passes them with -m / -c. With shell:true the quotes in -c values are stripped (same as model_reasoning_effort already was).
Trail hook scripts cannot be run by hand to measure their output; the real per-call savings still need a small real call.

In the code: server/providers.js CLAUDE_ISOLATION_ARGS, CLAUDE_ISOLATION_ENV, CODEX_ISOLATION_ARGS, codexKeptConfig; server/orchestrator.js art-director loop; tests/guild-token-isolation.test.mjs
