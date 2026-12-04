---
title: "Requests to change the guild website itself must go to the website-change job, never the new-program job"
author: a34363471
date: 2026-11-18
branch: guild/stage-1-hall
cost: { minutes: 13, tokens: 310813 }
id: l-690d0075
scope: repo
status: active
src: agent
touches:
  - ".agents/skills/claude-animation-base-native/SKILL.md"
  - AGENTS.md
  - README.md
  - docs/guild/ARCHITECTURE.md
  - docs/guild/CHANGELOG.md
  - docs/guild/GAME_AUDIT.md
  - docs/guild/KNOWN_ISSUES.md
  - install.bat
---

## Decided
A boss request about this website (改善網站, the hero, NPCs, quality, the quest form) is routed to the site job, because only that job copies the real site into a sandbox for Xiaohei to edit. The detector now covers those words, and if the planner still assigns a code subtask for such a request it is switched to site.

## Tried and ruled out
Relying on the planner prompt alone: on 2026-11-18 the planner sent "改善網站…" as a code job; Xiaohei got an empty folder with only the trail cache, wrote a README saying he could not reach the site, and the archive showed .ignore, app.json, wiring.json, INDEX.md as the "results".

## Watch out
The quest form and the talk dialog used to hide the 改網站 choice, so the boss could not pick it by hand; it is shown again. Villagers are ambient passers-by only (no name tag, not pickable), so they never fake work. The world is fixed to winter night, snow and low quality by the boss's decision; setPref ignores those keys.

In the code: server/orchestrator.js isSiteRequest (now exported) and normalizePlan; public/guild/views/quests.js memberPick; public/guild/shell.js FIXED and SKINS; public/guild/plaza/villagers.js
