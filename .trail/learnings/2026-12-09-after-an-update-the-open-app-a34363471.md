---
title: "After an update, the open app shows the new screens on the old server until it is restarted, so new screens must not crash"
author: A34363471
date: 2026-12-09
branch: main
cost: { minutes: 5, tokens: 23445 }
id: l-188511bb
scope: repo
status: active
src: agent
touches:
  - app/src/pages.tsx
  - app/src/stickers.tsx
  - app/server/stickers.mjs
  - app/server/index.mjs
  - app/src/gallery.tsx
  - app/src/i18n/en.json
  - app/src/tools.tsx
  - app/src/workpage.css
---

## Decided
A screen that depends on new server data must survive an older server. The user's running TRACE serves the freshly built UI from disk, but its server code stays old until TRACE is restarted. When an API or a field is missing, show 「請把 TRACE 關掉再重新打開」 instead of crashing.

## Watch out
Running vite build while the user's TRACE (port 5320) is open swaps its UI immediately, while the server stays old. A new route returns 404 JSON, and a new field reads as undefined, so something like c.pics[0] blanks the whole page. Always tell the user to restart after an update.

In the code: app/src/stickers.tsx fixChara and RESTART; app/src/pages.tsx Array.isArray guard on /stickers/characters
