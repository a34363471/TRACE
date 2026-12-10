---
title: "Hand-made HTML decks must survive the app's sandbox and answer the 下一頁 button, and a deck's .html belongs in the 簡報 tab"
author: A34363471
date: 2026-12-10
branch: main
cost: { minutes: 5, tokens: 120060 }
id: l-bd2d14ce
scope: repo
status: active
src: agent
touches:
  - app/src/pages.tsx
  - app/src/archive.tsx
  - app/server/archive.mjs
---

## Decided
Finished files open in the app inside a sandbox with no storage, so any hand-made deck HTML must wrap localStorage in try/catch, and must listen for the 'trace-next' / 'trace-prev' messages the viewer's 上一頁／下一頁 buttons send. In 成果展示, an .html with a same-named .pptx is the web version of a deck and is listed under 簡報, not 報告與文字.

## Tried and ruled out
Blaming the key handler: the whole script died at its first line (localStorage throws in a sandbox), so nothing worked.

## Watch out
In the code: app/src/archive.tsx (turn), app/src/pages.tsx (isDeckHtml), app/server/archive.mjs (CSP sandbox allow-scripts). While scripts/translate-ui.mjs writes src/i18n/en.json, a running Vite page reloads on every batch, which looks like a bug but is not.
