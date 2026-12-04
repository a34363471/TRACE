---
title: "A quest's owner (小白 or 小橘) does every step; old staff ids are only skill modules, and tests must create quests without starting them"
author: a34363471
date: 2026-11-18
branch: guild/stage-1-hall
cost: { minutes: 33, tokens: 455808 }
id: l-2270fe01
scope: repo
status: active
src: agent
touches:
  - public/guild/plaza/homes.js
  - server/orchestrator.js
  - server/store.js
---

## Decided
On 2026-11-19 the boss replaced the seven-staff office with two all-round AI agents: 小白 (xiaobai, always Codex) and 小橘 (xiaocheng, always Claude). Rewriting the 20+ workflows was too risky, so the old staff ids stay as "skill modules" that choose a workflow, and the orchestrator maps every agent()/setAgent()/callAi() call to the quest owner through an AsyncLocalStorage context (who(), performerOf()). Prompts and task logs get old staff names replaced by the owner's name, except video jobs (the film cast uses those names). A quest is pinned to its owner's own AI unless the boss ticks "allow handoff". The five retired staff keep their history in db.json with retired: true.
In the world, each agent has a different house (homes.js) and only appears indoors after really walking home; the old villager "owner copies" inside houses were removed because they faked presence.

## Tried and ruled out
Calling createTask() in a unit test: it calls runTask() immediately, which made three real Claude calls (and probably Codex calls) from a test on 2026-11-19 and wrote result folders into the real 成果 folder.

## Watch out
Tests must pass start: false to createTask and set WORKNEST_OUTPUT_DIR to a temp folder; the two-agent test also checks the ledger stays empty. The browser pane is throttled to ~1.5 fps when hidden, so check walking with GuildShell.world.simulate(seconds) instead of waiting.

In the code: server/orchestrator.js workCtx, who, performerOf, renameRoles, createTask(start, agent, reviewer, allowHandoff); server/store.js DEFAULT_AGENTS, SKILL_MODULES, RETIRED_AGENT_IDS; public/guild/plaza/homes.js, layout.js HOMES/WORK_DESKS/MEET, life.js goHome/homeOf; tests/guild-two-agents.test.mjs
