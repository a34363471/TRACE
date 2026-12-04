---
title: "Guild staff and buildings come from one roster file, and guild music is composed in sections instead of looped"
author: a34363471
date: 2026-11-18
branch: guild/stage-1-hall
cost: { minutes: 16, tokens: 239576 }
id: l-5270a43c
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
- Staff and buildings are data, not code. The roster file is the source of truth; the 7 built-in staff and 7 buildings are only first-run defaults. Built-ins can be edited but not deleted, because the Word/PPT/Excel/code/video pipelines are tied to them. New staff get general work from the manager's plan, plus their own role, personality and preferred AI in the prompt.
- Guild background music is several full tracks with sections (intro, A, B, bridge…), picked by situation (day, night, someone working), not one short loop. The boss got tired of hearing the same loop.

## Tried and ruled out
- Making the guild music with the music workbench's own synthesize(): it always plays the same 4 chords and the same 8-note motif every bar, so any length still sounds like one repeating clip. The new composer reuses the workbench's instruments but writes its own arrangement.

## Watch out
- The store used to overwrite the agents list with the built-in 7 on every restart, which silently deleted any added staff. Custom agents now carry custom: true and are kept.
- To test while the boss's own guild is running on 3939, start the second server with WORKNEST_PORT and an empty WORKNEST_DATA_DIR. Never point a second server at the real data folder: both would resume and run the same queued tasks.

In the code: server/guild/world.js (data/guild/world.json, /api/guild/world/...), server/store.js keep custom agents, server/orchestrator.js isWorker(), scripts/guild/compose_bgm.py → public/guild/music/<day|night|work|event>/ + playlist.json, public/guild/music.js, .claude/launch.json "worknest-test".
