---
title: The guild is the only interface; the old 3D office and old guild map versions were removed
author: a34363471
date: 2026-11-16
branch: guild/stage-1-hall
cost: { minutes: 64, tokens: 769945 }
id: l-33b131f5
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - docs/guild/ARCHITECTURE.md
  - docs/guild/CHANGELOG.md
  - docs/guild/KNOWN_ISSUES.md
  - docs/guild/TEST_REPORT.md
  - public/guild/accounts.js
  - public/guild/art/README.md
  - public/guild/art/avatar.webp
  - public/guild/art/hero.webp
  - public/guild/art/logo.webp
---

## Decided
On 2026-11-16 the boss asked to delete redundant files and keep one version. Removed the old 3D office (/office), the isometric guild hall, the top-down pixel map with its A* pathfinding and walking code, the LPC character sheets and the scripts that built them. The HD-2D plaza with code-drawn chibi staff is the only map. The boss chose to remove the office even after being told some features had no guild screen yet.

## Watch out
These server features still work but have no button anywhere now: chat with staff, Xiaobai's upgrade suggestions, portfolio, format conversion, Discord and Word-template settings. Move them into the guild rather than bringing the office back. Plaza pathfinding has to be rewritten; the old code is only in Git history before this date.
Keep public/studio.html, studio.js and chars.js: the server renders videos with them, they are not part of the office.

In the code:
- server/index.js (only / and /guild routes), public/guild/views/settings.js
- docs/guild/KNOWN_ISSUES.md lists the features without a screen
