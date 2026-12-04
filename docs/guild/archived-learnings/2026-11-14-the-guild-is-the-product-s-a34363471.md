---
title: "The guild is the product's main screen now; the old office stays only as a fallback page, and members animate only from live AI calls"
author: a34363471
date: 2026-11-14
branch: guild/stage-1-hall
cost: { minutes: 60, tokens: 657956 }
id: l-61dd2efe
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
On 2026-11-15 the boss made AI RPG GUILD the product: the guild opens at the root address and the old 3D office moved to /office instead of being deleted, so nothing that already worked was lost. The guild is 2D/2.5D now (an isometric plaza drawn in code, no image files); 3D comes last. Claude and Codex are the guild members (mage and artificer); that look lives in a roster separate from the provider code, and the seven staff stay as job roles driven by those members. A member is shown working only while a live AI call is registered for it, never from task status alone, so the animation can't pretend.

## Watch out
The page shell keeps one #gView element across districts; a click handler set on it by one district carried over to the next until the router cleared it on every route change. Building signs are drawn in their own top layer because member figures walking past covered them. The account panel script is shared by the office pop-up and the guild Account Hall, so it must not assume either page's elements exist.

In the code:
- server/index.js routes / and /guild to public/guild/index.html, /office to public/index.html; memberState(), validEngine()
- server/guild/roster.js, activity.js, skills.js; providers.js callProviderEx beginCall/endCall and opts.taskModel
- public/guild/core.js (router, show() resets el.onclick), scene.js, figures.js, views/*.js
