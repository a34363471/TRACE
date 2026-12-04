---
title: "In-app chat is the house character talking freely, not a restricted help desk"
author: a34363471
date: 2026-12-01
branch: main
cost: { minutes: 4, tokens: 10779 }
id: l-da869cd0
scope: repo
status: active
src: agent
touches:
  - app/server/prompts.mjs
  - app/server/index.mjs
---

## Decided
- 2026-12-01: the user found chat useless and asked to talk freely with the character, with limits loosened. Chat has its own persona; the short-reply cap is gone and more history is sent.
- Still kept: no feature pitching or example lists, honesty about what was done, confirm cards before touching files.
## Tried and ruled out
- Answer-only-what-was-asked rules with a length cap: felt like a stiff help desk.
- Mocked-up start-task cards in chat: the user replied they wanted free talk instead.
## Watch out
- The analysis and document prompts keep the old persona on purpose; changing it would invalidate cached analyses.
In the code: CHAT_PERSONA and CHAT_LIMITS in app/server/prompts.mjs, the chat route in app/server/index.mjs.
