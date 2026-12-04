---
title: "Chat is a right-side drawer, and it finds files itself but deletes only from a confirm button"
author: a34363471
date: 2026-11-30
branch: master
cost: { minutes: 1, tokens: 1342 }
id: l-3237bddc
scope: repo
status: active
src: agent
---

## Decided
- 2026-11-30: the user found chat hard to use (small text, history hidden behind the sofa, it only pretended it could find and delete files). They picked a right-side chat drawer over a full-page chat.
- Finding files is parsed on this PC with no AI call. Chat never deletes by itself: each listed item has its own button plus a second confirm.
- The AI is told it cannot touch files, because it had offered to do so when it could not.
## Tried and ruled out
- Full-page chat layout: shown as a mockup, not chosen.
## Watch out
- Do not let a typed yes or an AI reply trigger a delete.
In the code: app/server/chat.mjs and app/src/chat.tsx in the dev app folder (outside this repo).
