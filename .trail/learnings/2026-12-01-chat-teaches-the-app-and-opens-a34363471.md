---
title: "Chat teaches the app and opens the screen it talks about, but never presses buttons for the user"
author: a34363471
date: 2026-12-01
branch: main
cost: { minutes: 5, tokens: 40081 }
id: l-1f057776
scope: repo
status: active
src: agent
touches:
  - app/server/prompts.mjs
  - app/src/App.tsx
---

## Decided
- 2026-12-01: the user wants the character to answer every app question and open whatever screen the need calls for. The reply may carry one known screen code; the app opens it beside the chat and hides the code.
- Opening screens and switching day or night only. Starting jobs, sending, deleting and launching programs stay as the user's own click.
## Watch out
- Adding or renaming a screen or tab needs both the key list the assistant is given and the app's table, or she will describe a place she cannot open.
In the code: APP_GUIDE and GO_KEYS in app/server/prompts.mjs, GO and goTo in app/src/App.tsx.
