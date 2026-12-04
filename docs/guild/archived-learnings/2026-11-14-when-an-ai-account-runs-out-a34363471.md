---
title: "When an AI account runs out, the office reruns the step on the next account of the same engine before handing to the other engine"
author: a34363471
date: 2026-11-14
branch: master
cost: { minutes: 26, tokens: 399555 }
id: l-8774b264
scope: repo
status: active
replaces: l-9ea958a6
src: agent
touches:
  - docs/guild/PROJECT_AUDIT.md
  - server/guild/accounts.js
  - server/guild/ledger.js
  - server/guild/models.js
  - server/usage.js
  - server/guild/usage-gate.js
  - server/providers.js
  - server/orchestrator.js
  - server/index.js
  - server/store.js
---

## Decided
Claude and Codex accounts are separated only with each CLI's official folder variable (Claude: CLAUDE_CONFIG_DIR, Codex: CODEX_HOME), set on the one child process, so switching needs no logout and never touches tokens. On a limit or login error the same step reruns on the next account of that engine; only when every account of the engine is out does work pass to the other engine, and only when all are out does the task pause until the earliest reset. Claude accounts whose official 5-hour use is at 97% or more are skipped before they fail; Codex has no known official percentage, so it switches only when blocked. New account folders sit in LOCALAPPDATA, not the OneDrive project, so credentials are not synced.

## Tried and ruled out
Excluding all of Claude when the main account's battery was low (the old batteryOk): with several accounts that threw away accounts that still had quota, so the check moved to each account.

## Watch out
Claude CLI 2.1.318 says "You've hit your 5-hour limit" / "weekly limit"; the old pattern only matched "hit your limit", so limits were treated as ordinary errors. Now fixed and covered by tests. The old task board in app.js handles every [data-act] button by POSTing to /api/tasks/<id>/<act>, so new panels must use a different attribute (the account panel uses data-gact). Without -m, Codex does not report its model; the office reads `model = ` from that account's config.toml.

In the code:
- server/providers.js callProviderEx, QUOTA_PATTERNS, parseResetAt
- server/guild/accounts.js, usage-gate.js, ledger.js, models.js
- tests/guild-accounts.test.mjs with tests/fixtures/fake-claude.mjs and fake-codex.mjs (npm test, no quota)
- docs/guild/ARCHITECTURE.md, ACCOUNT_MANAGEMENT.md
