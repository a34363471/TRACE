---
title: "Fixed per-session overhead: WorkNest skills archived, code repo indexed, AI-call isolation must be rebuilt in Phase 1"
author: a34363471
date: 2026-11-21
branch: master
cost: { minutes: 4, tokens: 40734 }
id: l-a3a35820
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - README.md
  - docs/guild/archived-skills/quota/SKILL.md
  - docs/guild/archived-skills/worknest-hyperframes/SKILL.md
  - docs/guild/archived-skills/worknest-workflow/SKILL.md
  - docs/guild/archived-skills/worknest-xiaobai/SKILL.md
  - docs/guild/archived-skills/worknest-xiaocheng/SKILL.md
  - docs/guild/archived-skills/worknest-xiaohei/SKILL.md
  - docs/guild/archived-skills/worknest-xiaohong/SKILL.md
---

## Decided
On 2026-11-22 the fixed per-session overhead was trimmed without reinstalling anything. The 10 WorkNest-era skills (staff roles, workflow, hyperframes, quota) moved to `docs/guild/archived-skills/`, so the project skill list fell from 33 to 23. The code repo C:\dev\TRACE got its own Trail index (103 nodes); before this, its code was invisible to trail.

## Watch out
The WorkNest AI-call isolation (not loading personal hooks, plugins, MCP, rulebook or memory in server-started CLI calls) died with the deleted server. TRACE Phase 1's provider adapter must rebuild it and prove it with a one-word test call; the WorkNest baseline was 22,935 input tokens for Codex "OK". Each newly installed skill adds its description to every session, so check the skill list before installing more.

In the code:
- AGENTS.md (archived-skills note), docs/TRACE_決定紀錄.md #10-13
