---
title: "Claude's current limit messages are not recognised as quota, so the office never hands work to Codex on them"
author: a34363471
date: 2026-11-14
branch: master
cost: { minutes: 5, tokens: 146974 }
id: l-9ea958a6
scope: repo
status: active
src: agent
touches:
  - docs/guild/PROJECT_AUDIT.md
  - server/providers.js
  - server/orchestrator.js
---

## Decided
Accounts for Claude and Codex will be isolated per call with each CLI's own official folder variable (Claude: CLAUDE_CONFIG_DIR, Codex: CODEX_HOME), because both CLIs read their login from that folder and this needs no global logout or unofficial tricks. The real model list for Codex comes from its own cache file; Claude reports the real model ID in its JSON output.

## Watch out
Claude CLI 2.1.318 says "You've hit your 5-hour limit" or "You've hit your weekly limit". The quota pattern only matches "hit your limit", so these count as ordinary errors: the task retries twice and fails instead of passing to Codex. Found during the GUILD 2.0 audit on 2026-11-15; not fixed yet. Cancelling a task also leaves the claude/codex process running until timeout, and Codex token use is not recorded because the office reads its plain-text output file instead of --json events.

In the code:
- server/providers.js QUOTA_PATTERNS (line 8)
- server/orchestrator.js cancelTask, callAi
- ~/.codex/models_cache.json lists Codex models and their effort levels
- docs/guild/PROJECT_AUDIT.md holds the full audit
