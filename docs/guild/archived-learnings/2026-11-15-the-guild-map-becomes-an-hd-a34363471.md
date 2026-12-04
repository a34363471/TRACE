---
title: The guild map becomes an HD-2D outdoor plaza built in the web page with Three.js; the top-down pixel map stays as the current page until it is ready
author: a34363471
date: 2026-11-15
branch: guild/stage-1-hall
cost: { minutes: 26, tokens: 249957 }
id: l-4d9bbb08
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - docs/guild/ACCOUNT_MANAGEMENT.md
  - docs/guild/ARCHITECTURE.md
  - docs/guild/CHANGELOG.md
  - docs/guild/KNOWN_ISSUES.md
  - docs/guild/PROJECT_AUDIT.md
  - docs/guild/PROVIDER_COMPATIBILITY.md
  - docs/guild/TEST_REPORT.md
  - package.json
  - public/app.js
---

## Decided
On 2026-11-16 the boss showed HD-2D reference pictures (3D scene with pixel textures, real lighting, depth of field, snow, seasons) and chose: an outdoor plaza with the guild building, built only as a web version (Three.js inside the guild site, files kept locally), with one review agent comparing renders against the reference. Planned layout: forest backdrop, quest board and tents on the left (to quests), a glowing AI crystal monument in the middle (account status, dims when quota runs out), the guild building on the right (lit windows when someone works; working staff walk inside), a skill book stall (to skills), a campfire where idle staff rest, a foreground pond. Staff are 2-head pixel sprites. Download of Three.js 0.170.0 (15 files, about 750 KB from jsDelivr) was still waiting for the boss's approval.

## Tried and ruled out
- Indoor HD-2D hall and "both outdoor and indoor": less like the references, or too slow for the first round.
- A Godot version in parallel with 4 agents (from a pasted brief someone else wrote): costs a lot of quota and would not live inside the website.
- Finishing WASD walking on the top-down LPC pixel map: stopped by the boss to focus on HD-2D. The map page was restored to the static version (staff sit at desks when working, stand in zones otherwise).

## Watch out
The walking and A* pathfinding code is written but not linked into index.html; reuse it for NPCs on the plaza rather than rewriting. Build it in rounds and show screenshots each round; the first round will not match the reference yet.

In the code:
- public/guild/pixel-path.js (16px grid, A*), public/guild/pixel-actors.js (NPC desk/wander, player WASD) — not loaded yet
- public/guild/pixel-world.js + views/map.js — current static map page
- scripts/guild/build_map.py, build_characters.py (boss sprite added)
